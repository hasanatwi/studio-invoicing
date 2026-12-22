# Haddad Studio Invoicing Tool

A private, mobile-friendly web app for Haddad Studio. It keeps one accurate record of clients, invoices and payments, sends retainer invoices automatically, and chases late payments with reminders.

> Correctness and data safety come before speed and feature count. A wrong or duplicate invoice is worse than a missing feature.

## Tech stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Prisma 7 + PostgreSQL
- ESLint

## Getting started

Requirements: Node 22 (see `.nvmrc`) and npm.

```bash
git clone https://github.com/hasanatwi/studio-invoicing.git
cd studio-invoicing
npm install
cp .env.example .env     # then fill in the values
npm run dev              # http://localhost:3000
```

`npm install` also generates the Prisma client. To set up the database, see [Database](#database-prisma--postgresql).

| Command         | What it does                 |
| --------------- | ---------------------------- |
| `npm run dev`   | Start the dev server         |
| `npm run build` | Production build             |
| `npm start`     | Run the production build     |
| `npm run lint`  | Run ESLint                   |
| `npm run db:seed` | Erase the local database and load sample data |
| `npm run db:check` | Verify queries against the seeded data |

## Database (Prisma + PostgreSQL)

The schema in `prisma/schema.prisma` is a direct translation of the approved ERD: 15 tables and 6 enums. Table and column names match the ERD (snake_case) through `@@map` / `@map`. Money is stored as integer cents (`BigInt`). Invoice status is not stored; it is derived (US-9).

### First-time setup

1. Start PostgreSQL. With Docker:
   ```bash
   docker run --name haddad-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=haddad_invoicing -p 5432:5432 -d postgres:16
   ```
2. Copy `.env.example` to `.env` (the default `DATABASE_URL` matches the command above).
3. Apply the migrations:
   ```bash
   npx prisma migrate dev
   ```
4. Load the sample data. **This erases every table first**, so it refuses non-local databases by default:
   ```bash
   npm run db:seed
   ```
5. Verify the queries against the seeded data. Every line should say `PASS`:
   ```bash
   npm run db:check
   ```

The CHECK constraints in `prisma/manual/check_constraints.sql` are already part of the first migration. Prisma cannot express them in the schema, so any new ones must be added to a migration by hand (create it with `--create-only`, edit it, then apply it).

### Day-to-day

| Command                                   | What it does                            |
| ----------------------------------------- | --------------------------------------- |
| `npx prisma migrate dev --name <change>`  | Create and apply a migration            |
| `npx prisma generate`                     | Regenerate the client in `src/generated/prisma` |
| `npx prisma studio`                       | Browse the data                         |

Never edit a migration that has already been applied or merged. Create a new one instead.

## Project documents

- Backlog: [`docs/BACKLOG.md`](docs/BACKLOG.md) (also `docs/backlog.csv`)
- Requirements: Functional and Non-Functional Requirements (FR/NFR), Problem Statement and User Stories
- API contract: OpenAPI spec; database design: approved ERD

## Repo conventions

### Branches

`main` is always working and is never committed to directly. All work happens on a short-lived branch created from the latest `main`.

Format: `<type>/<issue-number>-<short-kebab-description>`

| Type        | Use for                              | Example                              |
| ----------- | ------------------------------------ | ------------------------------------ |
| `feature/`  | New functionality (a user story)     | `feature/12-record-payment`          |
| `fix/`      | Bug fixes                            | `fix/31-vat-rounding`                |
| `chore/`    | Setup, tooling, dependencies         | `chore/4-prisma-setup`               |
| `docs/`     | Documentation only                   | `docs/7-readme-conventions`          |
| `test/`     | Tests only                           | `test/15-retainer-date-tests`        |
| `refactor/` | Code change with no behavior change  | `refactor/22-extract-money-utils`    |

Rules: lowercase, hyphens only, no spaces, include the issue number, keep it under about 50 characters.

### Commits

Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, in the present tense, under 72 characters.

```
feat(payments): reject amounts above remaining balance
fix(invoices): round VAT half-up to the cent
chore(db): add first Prisma migration
```

Make small commits that each do one thing.

### Pull requests

1. One PR = one issue. Keep it small enough to review in about 15 minutes.
2. Open the PR against `main`. Title follows the commit format. The description links the issue (`Closes #12`), says what changed and why, and says how you tested it. Include screenshots for UI changes.
3. Open it as a **Draft** until it is ready.
4. Before requesting review, make sure `npm run lint` and `npm run build` pass and that you have read your own diff.
5. At least one approval is required before merging (a mentor or teammate). Address every comment, either by changing the code or by replying with a reason.
6. Merge with **Squash and merge**, then delete the branch.
7. Never merge a PR with failing checks, and never force-push to `main`.

### Definition of Done

A task or user story is **done** only when every item below is true.

**Behavior**
- [ ] Every acceptance criterion in the issue is met, and each referenced FR/NFR is satisfied.
- [ ] Edge cases from the requirements are handled (empty states, invalid input, errors shown to the user as friendly messages, not crashes).

**Correctness and data safety** (this project's top priority)
- [ ] Money is stored and calculated as integer cents. VAT (11%) and line totals round half-up using the single shared rule.
- [ ] Rules that must never break (unique invoice numbers, no duplicate retainer invoices or reminders, payments never exceeding the balance, sent invoices read-only) are enforced in the database as well as in application code.
- [ ] Anything that changes an invoice writes to the append-only history.

**Quality**
- [ ] Tests are written and passing for the new logic. Critical rules (money/VAT, invoice numbering, retainer dates, reminder schedule, duplicate prevention) have full coverage.
- [ ] `npm run lint` and `npm run build` pass with no errors.
- [ ] No `console.log`, commented-out code or unused files left behind.
- [ ] All input is validated on the server.

**Security**
- [ ] The endpoint or page requires authentication (except login and password reset).
- [ ] No secrets in the code or the repo. New environment variables are added to `.env.example`.

**UI** (if applicable)
- [ ] Works at 375 px width and up, on Chrome, Firefox and Safari.
- [ ] Usable with the keyboard, with sufficient color contrast. Status is shown as text, not only color.

**Process**
- [ ] PR reviewed, approved and squash-merged to `main`.
- [ ] The issue is closed and its card is in **Done** on the board.
- [ ] README or docs updated if setup or behavior changed.

### Project board

Columns: **Backlog → Ready → In Progress → In Review → Done**.

- Every piece of work is an issue on the board, labeled with its epic, priority (`must` / `should`) and type (`story` / `chore`).
- Move a card to **In Progress** when you create its branch, and to **In Review** when the PR is open. Merging the PR moves it to **Done**.
- Limit yourself to one or two cards in progress at a time.
- The backlog is loaded from [`docs/BACKLOG.md`](docs/BACKLOG.md). To create the issues, run `./scripts/seed-issues.sh` (needs `gh` and `jq`).

## Environment variables and secrets

Secrets live in `.env`, which is git-ignored. Only `.env.example` (with placeholder values) is committed. Never paste real credentials into code, issues, PRs or chat.
