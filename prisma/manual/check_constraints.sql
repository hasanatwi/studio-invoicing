-- CHECK constraints from the ERD. Prisma cannot express these in schema.prisma,
-- so they are added to a migration by hand (see README, "Database").

-- FR-034: due date must not be earlier than the issue date
ALTER TABLE "invoices"
  ADD CONSTRAINT "invoices_due_after_issue"
  CHECK ("due_date" >= "issue_date");

-- FR-086: a payment amount must be greater than zero
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_positive"
  CHECK ("amount_cents" > 0);

-- FR-070: billing day is 1 to 28 (NULL is allowed: that means last day of month)
ALTER TABLE "retainers"
  ADD CONSTRAINT "retainers_billing_day_range"
  CHECK ("billing_day" BETWEEN 1 AND 28);

-- Exactly one of: a fixed billing day, or "last day of month"
ALTER TABLE "retainers"
  ADD CONSTRAINT "retainers_billing_day_xor"
  CHECK (
    ("billing_day" IS NOT NULL AND "bill_on_last_day" = false)
    OR
    ("billing_day" IS NULL AND "bill_on_last_day" = true)
  );
