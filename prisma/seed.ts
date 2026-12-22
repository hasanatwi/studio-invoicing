import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const url = process.env.DATABASE_URL ?? "";
// The seed ERASES every table, so it refuses non-local databases by default.
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname) && process.env.SEED_ALLOW_REMOTE !== "true") {
  throw new Error("Not a local database. If it is a throwaway dev database, set SEED_ALLOW_REMOTE=true.");
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

// Dates are relative to today in Beirut, so "overdue" stays overdue whenever you seed.
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut" }).format(new Date());
const day = (n: number) => new Date(Date.parse(today) + n * 86_400_000); // for @db.Date
const at = (n: number) => new Date(day(n).getTime() + 7 * 3_600_000); // about 9:00 Beirut
const cents = (n: number) => BigInt(n);

// quantity x unit price, rounded half-up
type Line = [description: string, quantity: number, unitPriceCents: number];
const lineTotal = (q: number, price: number) => Math.round((Math.round(q * 100) * price) / 100);

async function reset() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"${t.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

type Spec = {
  label: string;
  client: { id: number; contactName: string; companyName: string | null; email: string; billingAddress: string | null };
  issue: number;
  due: number;
  vat: boolean;
  lines: Line[];
  draft?: boolean;
  voided?: boolean;
  retainerId?: number;
  emailFailed?: boolean;
};

const sequences = new Map<number, number>();

// Call in issue-date order so invoice numbers stay sequential.
async function invoice(s: Spec) {
  const sent = !s.draft;
  const subtotal = s.lines.reduce((sum, [, q, p]) => sum + lineTotal(q, p), 0);
  const vat = s.vat ? Math.round((subtotal * 11) / 100) : 0;
  let invoiceNumber: string | null = null;
  if (sent) {
    const year = day(s.issue).getUTCFullYear();
    const n = (sequences.get(year) ?? 0) + 1;
    sequences.set(year, n);
    invoiceNumber = `INV-${year}-${String(n).padStart(4, "0")}`;
  }
  const inv = await prisma.invoice.create({
    data: {
      clientId: s.client.id,
      retainerId: s.retainerId,
      billingMonth: s.retainerId ? new Date(day(s.issue).toISOString().slice(0, 7) + "-01") : null,
      invoiceNumber,
      issueDate: day(s.issue),
      dueDate: day(s.due),
      vatEnabled: s.vat,
      subtotalCents: cents(subtotal),
      vatCents: cents(vat),
      totalCents: cents(subtotal + vat),
      notes: s.label,
      billToName: sent ? (s.client.companyName ?? s.client.contactName) : null,
      billToEmail: sent ? s.client.email : null,
      billToAddress: sent ? s.client.billingAddress : null,
      sentAt: sent ? at(s.issue) : null,
      emailFailed: s.emailFailed ?? false,
      voidedAt: s.voided ? at(s.issue + 1) : null,
      voidReason: s.voided ? "Wrong amount" : null,
      lineItems: {
        create: s.lines.map(([description, q, p]) => ({
          description, quantity: q, unitPriceCents: cents(p), lineTotalCents: cents(lineTotal(q, p)),
        })),
      },
    },
  });
  await event(inv.id, "created", s.issue);
  if (sent) {
    await event(inv.id, "sent", s.issue);
    await prisma.emailLog.create({
      data: {
        invoiceId: inv.id, type: "invoice", recipientEmail: s.client.email, attemptedAt: at(s.issue),
        status: s.emailFailed ? "failed" : "sent",
        errorMessage: s.emailFailed ? "SMTP timeout (seed)" : null,
      },
    });
    if (s.emailFailed) await event(inv.id, "email_failed", s.issue);
  }
  if (s.voided) await event(inv.id, "voided", s.issue + 1);
  return inv;
}

function event(
  invoiceId: number,
  eventType: "created" | "sent" | "reminder_sent" | "payment_recorded" | "payment_reversed" | "voided" | "email_failed",
  offset: number,
  extra: { paymentId?: number; reminderId?: number } = {},
) {
  return prisma.invoiceEvent.create({ data: { invoiceId, eventType, occurredAt: at(offset), ...extra } });
}

async function payment(invoiceId: number, amount: number, offset: number) {
  const p = await prisma.payment.create({
    data: { invoiceId, amountCents: cents(amount), paymentDate: day(offset), method: "bank_transfer" },
  });
  await event(invoiceId, "payment_recorded", offset, { paymentId: p.id });
  return p;
}

const stages = [["before_due_3", -3], ["on_due", 0], ["after_7", 7], ["after_14", 14]] as const;

async function reminders(invoiceId: number, email: string, due: number, count: number) {
  for (const [stage, shift] of stages.slice(0, count)) {
    const offset = due + shift;
    const done = offset < 0;
    const r = await prisma.reminder.create({
      data: {
        invoiceId, stage, recipientEmail: email, scheduledFor: at(offset),
        status: done ? "sent" : "pending", sentAt: done ? at(offset) : null,
      },
    });
    if (!done) continue;
    await prisma.emailLog.create({
      data: { invoiceId, reminderId: r.id, type: "reminder", recipientEmail: email, status: "sent", attemptedAt: at(offset) },
    });
    await event(invoiceId, "reminder_sent", offset, { reminderId: r.id });
  }
}

async function main() {
  await reset();

  const salt = randomBytes(16).toString("hex");
  const password = process.env.SEED_OWNER_PASSWORD ?? "dev-password-only";
  await prisma.user.create({
    data: {
      email: "owner@example.com",
      passwordHash: `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`,
      businessSettings: {
        create: {
          businessName: "Haddad Studio", email: "owner@example.com", address: "Beirut, Lebanon",
          paymentInstructions: "Bank transfer to the account on file (seed data).",
        },
      },
    },
  });

  await prisma.reminderTemplate.createMany({
    data: stages.map(([stage]) => ({
      stage,
      subject: "Reminder: invoice {invoice_number}",
      body: "Hello {client_name}, {amount_due} is due on {due_date}.",
    })),
  });

  const a = await prisma.client.create({
    data: { contactName: "Rami Test", companyName: "Cedar Cafe", email: "cedar@example.com", billingAddress: "Hamra, Beirut", paymentTermsDays: 15 },
  });
  const b = await prisma.client.create({
    data: { contactName: "Lina Test", email: "lina@example.com", paymentTermsDays: 30 },
  });
  const c = await prisma.client.create({
    data: { contactName: "Karim Test", companyName: "Byblos Books", email: "byblos@example.com", paymentTermsDays: 30, remindersPaused: true },
  });

  const retainer = (clientId: number, description: string, price: number, extra: { billingDay?: number; billOnLastDay?: boolean; isPaused?: boolean; pausedAt?: Date }) =>
    prisma.retainer.create({
      data: {
        clientId, vatEnabled: true, startDate: day(-90), ...extra,
        lineItems: { create: [{ description, quantity: 1, unitPriceCents: cents(price) }] },
      },
    });
  const monthly = await retainer(a.id, "Social media, {month}", 60000, { billingDay: 1 });
  await retainer(b.id, "Website care, {month}", 15000, { billOnLastDay: true });
  await retainer(c.id, "Newsletter, {month}", 20000, { billingDay: 15, isPaused: true, pausedAt: at(-10) });

  const paid = await invoice({ label: "paid", client: a, issue: -60, due: -45, vat: true, lines: [["Logo design", 1, 50000]] });
  await reminders(paid.id, a.email, -45, 2);
  await payment(paid.id, 55500, -40);

  const partial = await invoice({ label: "overdue-partly-paid", client: b, issue: -50, due: -20, vat: false, lines: [["Design hours", 10, 4000]] });
  await reminders(partial.id, b.email, -20, 4);
  await payment(partial.id, 15000, -35);

  await invoice({ label: "void", client: c, issue: -30, due: 0, vat: false, voided: true, lines: [["Flyer", 1, 10000]] });

  const overdue = await invoice({ label: "overdue", client: a, issue: -23, due: -8, vat: true, lines: [["Menu design", 1, 30000]] });
  await reminders(overdue.id, a.email, -8, 4);

  const open = await invoice({ label: "partly-paid", client: c, issue: -5, due: 25, vat: true, lines: [["Illustration", 2.5, 8000], ["Stock photo", 1, 3333]] });
  const mistake = await payment(open.id, 10000, 0);
  await prisma.paymentReversal.create({ data: { paymentId: mistake.id, amountCents: mistake.amountCents, reversedAt: at(0) } });
  await event(open.id, "payment_reversed", 0, { paymentId: mistake.id });
  await payment(open.id, 5000, 0);

  await invoice({ label: "retainer-email-failed", client: a, issue: -3, due: 12, vat: true, retainerId: monthly.id, emailFailed: true, lines: [["Social media retainer", 1, 60000]] });

  await invoice({ label: "draft", client: b, issue: 0, due: 30, vat: false, draft: true, lines: [["Brochure", 1, 25000]] });

  await prisma.invoiceSequence.createMany({
    data: [...sequences].map(([year, lastNumber]) => ({ year, lastNumber })),
  });
}

main()
  .then(() => console.log("Seed complete"))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());