import "dotenv/config";
import { isDeepStrictEqual } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut" }).format(new Date());

function check(name: string, actual: unknown, expected: unknown) {
  const ok = isDeepStrictEqual(actual, expected);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) {
    console.log("      expected", expected, "\n      got     ", actual);
    process.exitCode = 1;
  }
}

// Runs inside a transaction that always rolls back, so nothing is left behind.
async function rejectsDuplicate(write: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<unknown>) {
  try {
    await prisma.$transaction(async (tx) => {
      await write(tx);
      throw new Error("accepted");
    });
  } catch (e) {
    return (e as { code?: string }).code === "P2002";
  }
  return false;
}

async function main() {
  const invoices = await prisma.invoice.findMany({
    include: { payments: { include: { reversal: true } } },
  });

  const rows = invoices.map((i) => {
    const paid = i.payments.reduce((s, p) => s + Number(p.amountCents) - Number(p.reversal?.amountCents ?? 0), 0);
    const balance = Number(i.totalCents) - paid;
    const due = i.dueDate.toISOString().slice(0, 10);
    const status = i.voidedAt ? "void"
      : !i.sentAt ? "draft"
      : balance === 0 ? "paid"
      : due < today ? "overdue"
      : paid > 0 ? "partially_paid"
      : "sent";
    return { label: i.notes ?? "", clientId: i.clientId, due, balance, status };
  });

  check("status of each invoice", Object.fromEntries(rows.map((r) => [r.label, r.status])), {
    paid: "paid", "overdue-partly-paid": "overdue", void: "void", overdue: "overdue",
    "partly-paid": "partially_paid", "retainer-email-failed": "sent", draft: "draft",
  });

  const owed = rows.filter((r) => !["draft", "void", "paid"].includes(r.status));
  const sum = (list: typeof rows) => list.reduce((s, r) => s + r.balance, 0);
  const late = rows.filter((r) => r.status === "overdue").sort((x, y) => x.due.localeCompare(y.due));
  check("total outstanding (cents)", sum(owed), 145800);
  check("total overdue (cents)", sum(late), 58300);
  check("overdue list, most days late first", late.map((r) => r.label), ["overdue-partly-paid", "overdue"]);

  const cedar = await prisma.client.findFirstOrThrow({ where: { email: "cedar@example.com" } });
  check("Cedar Cafe unpaid balance", sum(owed.filter((r) => r.clientId === cedar.id)), 99900);

  // Payment dates are plain dates, so the month starts at the 1st (UTC midnight).
  const monthStart = new Date(today.slice(0, 7) + "-01");
  const collected = await prisma.payment.findMany({
    where: { paymentDate: { gte: monthStart } },
    include: { reversal: true },
  });
  check("collected this month, minus reversals",
    collected.reduce((s, p) => s + Number(p.amountCents) - Number(p.reversal?.amountCents ?? 0), 0), 5000);

  check("active retainers", await prisma.retainer.count({ where: { isPaused: false } }), 2);
  check("failed emails", await prisma.emailLog.count({ where: { status: "failed" } }), 1);

  const r = await prisma.invoice.findFirstOrThrow({ where: { retainerId: { not: null } } });
  check("same retainer + month is rejected", await rejectsDuplicate((tx) =>
    tx.invoice.create({
      data: {
        clientId: r.clientId, retainerId: r.retainerId, billingMonth: r.billingMonth,
        issueDate: r.issueDate, dueDate: r.dueDate, vatEnabled: false,
        subtotalCents: r.subtotalCents, vatCents: BigInt(0), totalCents: r.subtotalCents,
      },
    })), true);

  const m = await prisma.reminder.findFirstOrThrow();
  check("same reminder twice is rejected", await rejectsDuplicate((tx) =>
    tx.reminder.create({
      data: { invoiceId: m.invoiceId, stage: m.stage, scheduledFor: m.scheduledFor, recipientEmail: m.recipientEmail },
    })), true);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
