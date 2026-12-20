# Product Backlog

Source: Problem Statement and User Stories, FR/NFR document. Priority is MoSCoW (Must / Should). Sprint Zero items are technical setup tasks.

Total: 28 user stories + 6 Sprint Zero tasks.

## Sprint Zero

### T-1: Initialize Next.js project  `Must`

Scaffold Next.js (TypeScript, App Router, Tailwind, ESLint).

- [ ] App builds and lints cleanly

*Traces to:* Sprint Zero (Mon)

### T-2: Repo conventions in README  `Must`

Branch naming, PR rules, definition of done.

- [ ] README documents all three

*Traces to:* Sprint Zero (Tue)

### T-3: Project board and backlog  `Must`

Create the board and load the backlog from Discovery.

- [ ] All user stories present with epic and priority

*Traces to:* Sprint Zero (Tue)

### T-4: Prisma setup and schema from approved ERD  `Must`

Initialize Prisma, translate ERD to schema.prisma, run first migration.

- [ ] Migration applies on a clean database

*Traces to:* Sprint Zero (Wed)

### T-5: Seed data and query verification  `Must`

Write seed data and verify queries.

- [ ] Seed runs repeatably; sample queries return expected rows

*Traces to:* Sprint Zero (Thu)

### T-6: Environment variables and secrets hygiene  `Must`

Document env vars, keep secrets out of the repo.

- [ ] No secrets committed; .env.example is up to date

*Traces to:* Sprint Zero (Fri), NFR-036

## Access & Security

### US-1: Secure login  `Must`

As Nour, I want to log in with a single private account, so that nobody else can see my clients' information.

- [ ] Only authenticated users can reach any page, API, or PDF
- [ ] Sessions expire after inactivity; login is protected against brute force

*Traces to:* FR-001 to FR-005, NFR-030 to NFR-033

### US-2: Use on mobile  `Must`

As Nour, I want every screen to work well on my phone, so that I can check things on the go.

- [ ] Dashboard, client, invoice, and payment screens are fully usable at phone width

*Traces to:* NFR-050, NFR-051, NFR-070, NFR-071

## Clients

### US-3: Manage clients and their accounts  `Must`

As Nour, I want to save client details and see each client's invoices and unpaid balance, so that I don't retype details and always know where each client stands.

- [ ] Save contact name, company, email, phone, billing address, default payment terms
- [ ] Email is required and validated
- [ ] Client page lists all invoices and total unpaid balance

*Traces to:* FR-020 to FR-024

## Invoices

### US-4: Create and edit draft invoices  `Must`

As Nour, I want to create an invoice with one or more line items and edit it freely while it's a draft, so that I can bill for any work and fix mistakes before the client sees anything.

- [ ] Each line item has description, quantity, unit price
- [ ] Subtotal and total calculate automatically, exact to the cent, in USD
- [ ] Drafts can be edited until sent

*Traces to:* FR-030, FR-036

### US-5: Invoice options (VAT, due date, notes)  `Must`

As Nour, I want to set VAT, the due date, and notes on each invoice, so that every invoice fits the client.

- [ ] 11% VAT on/off per invoice, on the subtotal, one rounding rule everywhere
- [ ] Due date defaults from client terms and can be changed
- [ ] Notes optional

*Traces to:* FR-031 to FR-035, NFR-020

### US-6: Unique sequential numbers  `Must`

As Nour, I want every invoice numbered sequentially in the format INV-2026-0001, with no repeats ever, so that my records are clean.

- [ ] Number assigned at send, so deleted drafts leave no gaps
- [ ] Uniqueness enforced at database level; simultaneous sends cannot collide

*Traces to:* FR-038, FR-039, NFR-012

### US-7: Lock sent invoices  `Must`

As Nour, I want sent invoices to be impossible to edit, so that the client and I always hold the same version.

- [ ] Sent invoice is read-only at API and DB level
- [ ] Client details are snapshotted at send

*Traces to:* FR-041, FR-042, NFR-021

### US-8: Void an invoice  `Must`

As Nour, I want to void a sent invoice with a reason, so that mistakes are corrected without breaking numbering.

- [ ] Voided invoice keeps its number and stays visible in history
- [ ] Voiding stops all reminders for that invoice

*Traces to:* FR-043, FR-097

### US-9: Clear status  `Must`

As Nour, I want each invoice to show its status (draft, sent, partially paid, paid, overdue, or void), so that I know its state at a glance.

- [ ] Status is derived from payments, due date, and void state, never set by hand
- [ ] Overdue at 00:00 Beirut time the day after the due date

*Traces to:* FR-044, NFR-083

## PDF

### US-10: Professional PDF  `Must`

As Nour, I want each invoice to have a clean PDF built from my saved business details, so that clients receive a professional document without extra work.

- [ ] Logo, business details, payment instructions entered once in settings
- [ ] PDF shows logo, details, client, number, dates, line items, subtotal, VAT if any, total, payment instructions
- [ ] Stored PDF is identical on every download

*Traces to:* FR-010 to FR-012, FR-050, FR-051, NFR-022

## Sending

### US-11: Email an invoice  `Must`

As Nour, I want to email an invoice with its PDF attached directly from the tool, so that I don't have to switch apps.

- [ ] Client replies go to Nour's own inbox
- [ ] Failed email keeps invoice sent with a not-delivered flag; resend uses the same PDF

*Traces to:* FR-060 to FR-063

## Recurring Retainers

### US-12: Set up a retainer  `Must`

As Nour, I want to set up a monthly retainer for a client, so that recurring work is billed consistently.

- [ ] Retainers are monthly only
- [ ] "Last day of month" works in every month, including February

*Traces to:* FR-070, FR-072

### US-13: Automatic monthly invoicing  `Must`

As Nour, I want retainer invoices created and emailed automatically on their billing day, so that I get my two days back.

- [ ] Invoice created and emailed with no action from Nour
- [ ] Sent at 9:00 AM Beirut time

*Traces to:* FR-071, FR-076 to FR-078

### US-14: Never bill twice  `Must`

As Nour, I want a guarantee that a retainer is never invoiced twice for the same month, so that I never embarrass myself with a client.

- [ ] Unique constraint on (retainer, billing month)
- [ ] Retries and restarts cannot produce a second invoice or email

*Traces to:* FR-077, NFR-010

### US-15: Catch up after downtime  `Must`

As Nour, I want missed billing days to be processed when the system comes back up, so that no month is silently skipped.

- [ ] Missed retainer invoices are created and sent on recovery

*Traces to:* FR-073, NFR-013

### US-16: Pause and resume a retainer  `Should`

As Nour, I want to pause a retainer and resume it later, so that I can handle clients who are away.

- [ ] No invoices while paused; missed months not billed later
- [ ] Resume continues from the next scheduled date

*Traces to:* FR-074, FR-075

## Payments

### US-17: Record payments  `Must`

As Nour, I want to record full or partial payments against an invoice and see the remaining balance, so that I can track exactly what each client still owes.

- [ ] Payment has amount, date, method (bank transfer, cash, other)
- [ ] Multiple partial payments supported
- [ ] Amount rejected if <= 0 or above remaining balance

*Traces to:* FR-085 to FR-087, NFR-024

### US-18: Automatic status update  `Must`

As Nour, I want an invoice's status to switch to partially paid or paid on its own, so that I never update it by hand.

- [ ] Balance > 0 gives partially paid; balance 0 gives paid

*Traces to:* FR-088

### US-19: Correct a payment (reversal)  `Should`

As Nour, I want to reverse a payment I recorded by mistake, so that my balances are correct and the history stays complete.

- [ ] Original payment is never edited or deleted; a reversal is recorded
- [ ] A payment can be reversed once; balance and status recalculated
- [ ] Reversal is logged in invoice history

*Traces to:* FR-089

## Automatic Reminders

### US-20: Reminder schedule  `Must`

As Nour, I want reminders sent automatically on a fixed schedule in the morning, Beirut time, so that I don't have to chase clients myself.

- [ ] 3 days before due, on due date, 7 and 14 days after (firmer tone)
- [ ] Sent at 9:00 AM Beirut time, never overnight

*Traces to:* FR-095, FR-098

### US-21: Never a duplicate reminder  `Must`

As a Client, I want to receive each reminder at most once, so that I'm not spammed.

- [ ] Unique constraint on (invoice, reminder stage)

*Traces to:* NFR-011

### US-22: Reminders reflect what's actually owed  `Must`

As Nour, I want reminders to stop the moment an invoice is paid or voided, and to state the remaining balance when it's partly paid.

- [ ] No reminders once paid or voided, even if scheduled that day
- [ ] Reminders state remaining balance, not original total

*Traces to:* FR-096, FR-097, FR-101, NFR-014

### US-23: Editable reminder wording  `Should`

As Nour, I want to edit the text of each of the four reminders, using placeholders for client name, invoice number, amount due, due date, and days late.

- [ ] Unknown placeholder rejected and named
- [ ] Live preview with placeholders filled in

*Traces to:* FR-099 to FR-103, NFR-053

### US-24: Pause reminders per client  `Should`

As Nour, I want to pause reminders for a specific client, because sometimes I accept that a client will delay payment.

- [ ] On resume, only stages with future dates are sent

*Traces to:* FR-104

## Dashboard

### US-25: See who owes me what  `Must`

As Nour, I want one screen showing total outstanding, total overdue, and the overdue invoices sorted by days late, so that I can answer "who owes me what?" in seconds.

- [ ] Total outstanding and total overdue shown
- [ ] Overdue list sorted by days late, descending
- [ ] Recording a payment takes 2 taps or fewer from this screen

*Traces to:* FR-110, FR-111, FR-114, NFR-004, NFR-051

### US-26: Collections and upcoming retainers  `Should`

As Nour, I want the dashboard to show the amount collected this month and the retainer invoices going out in the next 7 days, so that I can track cash flow and avoid surprises.

- [ ] Collected this month = payments minus reversals (Beirut calendar month)
- [ ] Upcoming list excludes paused and ended retainers

*Traces to:* FR-112, FR-113

## History & Data Safety

### US-27: Invoice timeline  `Must`

As Nour, I want each invoice to show a timeline of events (created, sent, each reminder, each payment, voided), so that I know exactly what happened and when.

- [ ] Append-only; entries cannot be edited or deleted

*Traces to:* FR-120, FR-121, NFR-023

### US-28: Failed email alerts and catch-up  `Should`

As Nour, I want failed emails to be visible and missed bills to be sent as soon as the system is back, so that no month is skipped without anyone noticing.

- [ ] Failed emails appear on the dashboard and in invoice history
- [ ] Missed billing sent on recovery

*Traces to:* FR-122, NFR-013, NFR-015
