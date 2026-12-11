# Feature plan: Close a group

## 1. Existing system

`design/final/architecture.puml` shows the current top-to-bottom application flow: the browser uses the Next.js App Router pages and React components; the tRPC React client sends batched requests to the `/api/trpc` route; the fetch adapter dispatches to the registered routers; procedures call shared operations in `src/lib/`; and the Prisma client accesses PostgreSQL. Server-rendered pages and route handlers can also call shared logic directly, and the CSV/JSON export handlers query Prisma directly. The diagram describes the current implementation, not this proposed feature.

`design/final/data-model.puml` represents the planning-phase baseline of the eight Prisma models: `Group`, `Participant`, `Category`, `Expense`, `ExpensePaidFor`, `ExpenseDocument`, `RecurringExpenseLink`, and `Activity`. It includes their scalar and relation fields, the `SplitMode`, `RecurrenceRule`, and `ActivityType` enums, and the declared relation multiplicities. It intentionally preserves the original 68-field schema diagram from before F1 was implemented; the current Prisma schema additionally has `Group.isClosed`.

**Add an expense request:** `CreateExpenseForm` in `src/app/groups/[groupId]/expenses/create-expense-form.tsx` supplies submitted values to `ExpenseForm` in `src/app/groups/[groupId]/expenses/expense-form.tsx`. The form validates locally with `zodResolver(expenseFormSchema)` from `src/lib/schemas.ts`, then calls `trpc.groups.expenses.create`. The tRPC client in `src/trpc/client.tsx` sends the request to `/api/trpc`; `src/app/api/trpc/[trpc]/route.ts` uses `fetchRequestHandler` with `appRouter`. The router is assembled in `src/trpc/routers/_app.ts`, `src/trpc/routers/groups/index.ts`, and `src/trpc/routers/groups/expenses/index.ts`. `src/trpc/routers/groups/expenses/create.procedure.ts` validates the request again with Zod, including `expenseFormSchema`, and calls `createExpense` in `src/lib/api.ts`. That operation loads the group, checks participant IDs, logs an activity, and creates the expense and related records through Prisma. `src/lib/prisma.ts` configures Prisma Client with the PostgreSQL driver adapter; the resulting database operations persist in PostgreSQL.

## 2. Existing code I will change

The following existing files were the implementation touchpoints; the changes are complete in this phase.

- `prisma/schema.prisma` now gives `Group` an `isClosed Boolean @default(false)` field.
- `src/lib/api.ts` now updates group status, guards create/update/delete before activity or expense writes, scopes expense reads and writes to both IDs, and excludes closed groups from due recurring-expense generation. Reopening retains the generator's existing catch-up loop.
- `src/trpc/routers/groups/index.ts` registers `groups.setClosed`. The create/update/delete procedures map `GroupClosedError` to `PRECONDITION_FAILED`.
- `src/app/groups/[groupId]/layout.client.tsx` displays the shared Closed banner, and `group-header.tsx` provides the Close group/Reopen group control.
- `src/app/groups/[groupId]/expenses/page.client.tsx`, `expenses/expense-list.tsx`, and `reimbursement-list.tsx` hide expense-creation entry points while closed. `expenses/create-expense-form.tsx` blocks direct create navigation, while `expenses/edit-expense-form.tsx` and `expenses/expense-form.tsx` render existing expenses read-only.
- `messages/en-US.json` contains the button, banner, and error text.
- `src/lib/api.test.ts` retains the existing shared API coverage. New focused closure tests are in `src/lib/group-closure.test.ts`. No browser-based UI tests were run; those checks are listed as pending below.

**New files added:** `src/trpc/routers/groups/set-closed.procedure.ts` defines the status mutation; `src/trpc/routers/groups/expenses/group-closed-error.ts` maps the typed server error; `prisma/migrations/20261210234217_add_group_closed_status/migration.sql` adds the column; and `src/scripts/seedDemo.ts` seeds the demo group. `design/final/sequence.puml` was created during planning.

## 3. Requirements

### FR-01: Users can close a group.

- **Given** a group is open, **When** a visitor with the group link chooses **Close group**, **Then** the server saves `isClosed = true` and the UI reflects the closed state.

### FR-02: Closed groups display a Closed banner.

- **Given** a group is closed, **When** a visitor opens or refreshes any page in that group, **Then** a visible **Closed** banner is displayed and offers **Reopen group**.

### FR-03: The server rejects adding, editing, and deleting expenses in closed groups.

- **Given** a group is closed, **When** a request attempts to create, update, or delete an expense, **Then** the server returns a clear rejection and does not change the expense or write a success activity.
- **Given** an expense belongs to a closed group, **When** a request supplies a different open `groupId` with that expense ID, **Then** the server rejects the request without changing the expense or writing an activity.
- **Given** a recurring expense is due in a closed group, **When** the server materializes due recurring expenses, **Then** it does not create a new expense for that group while closed.

### FR-04: Users can reopen a group and resume managing expenses.

- **Given** a group is closed, **When** a visitor with the group link chooses **Reopen group**, **Then** the server saves `isClosed = false`, removes the Closed banner, and allows expense create, update, and delete requests again.

### NFR-01: Existing functionality must continue working.

- **Given** a group is open, **When** users perform existing expense, balance, statistics, export, settings, and group-deletion flows, **Then** those flows behave as before.
- **Given** a group is closed, **When** users view expenses, balances, statistics, or exports, **Then** those read-only features continue to work; only the specified expense writes are blocked.

**Out of scope:** hard deletion, the existing scheduled-deletion/restore workflow (`deleteAt`), local group-list archiving, authorization roles or ownership, notifications, and new activity types for close/reopen. The scheduled purge deletes whole groups and their expenses by cascade; it remains governed by `deleteAt`, not the individual-expense write guard. `src/scripts/migrate.ts` is an offline legacy import: it skips groups already present and creates new groups (open by the default), so it is not a runtime expense-write endpoint. This app has no user accounts: consistent with current group-link access, anyone who can access a group link can use its close/reopen action unless authentication is separately added.

**Recurring-expense decision:** due recurring instances are not generated while a group is closed. Recurring schedules are paused, not deleted; after reopening, the existing generator catches up missed occurrences using its current behavior.

## 4. Design

### Database

`Group` now has `isClosed Boolean @default(false)` in `prisma/schema.prisma`; existing groups remain open by default. Migration `prisma/migrations/20261210234217_add_group_closed_status/migration.sql` was generated and applied. `deleteAt`, `ActivityType`, and other models were not changed for this feature.

### API

`groups.setClosed` is a group-level tRPC mutation. Its Zod input validates `groupId` as a non-empty bounded string and `isClosed` as a boolean. It calls the shared status-update operation in `src/lib/api.ts`; invalid group IDs return a not-found error.

The shared `createExpense`, `updateExpense`, and `deleteExpense` operations check closure before activity logging or database writes and raise a typed `GroupClosedError`; the create/update/delete procedures translate it to `TRPCError(PRECONDITION_FAILED)` so clients receive a meaningful rejection and unrelated failures are not mislabeled. The guard checks the persisted group state, not a client-supplied flag. `getExpense` is scoped to both `groupId` and `expenseId`, and update/delete require a matching expense before proceeding, so an open group's ID cannot be paired with another group's expense ID. `createRecurringExpenses()` filters due links through the current expense's actual group. Existing reads, including expense listing and export, remain available. The only other direct `expense.createMany` found is the offline import described above; scheduled group purge is a whole-group cascade, not an individual expense-delete API. No close/reopen activity type was added in this scope.

### UI

The group object fetched by `GroupLayoutClient` (`groups.get`) drives the state display. The group header shows **Close group** when open and **Reopen group** when closed. The shared group layout shows a **Closed — expense changes are disabled** banner. Expense creation entry points are hidden and edit pages are read-only while closed; server guards remain authoritative. The status mutation invalidates `groups.get` so the button, banner, and controls update together.

```text
┌───────────────────────────────────────────────┐
│ Weekend trip                         [Reopen group] │
│ Expenses  Balances  Information  Stats  Activity     │
├───────────────────────────────────────────────┤
│ CLOSED — expense changes are disabled.              │
├───────────────────────────────────────────────┤
│ Existing expenses and read-only views remain visible │
└───────────────────────────────────────────────┘
```

### Sequence

`design/final/sequence.puml` traces closing a group through the UI, tRPC, shared logic, Prisma, and PostgreSQL, followed by a rejected expense mutation against the closed group.

## Test results

| Requirement | Test method | Actual status |
|---|---|---|
| FR-01: Close a group | `src/lib/group-closure.test.ts` verifies the shared status writer stores `isClosed: true`. User manually confirmed the Close group action. | Pass: automated and manual (user-reported) |
| FR-02: Show a Closed banner | User manually confirmed the Closed banner appears after closing the group. | Pass: manual (user-reported) |
| FR-03: Reject expense writes while closed | `src/lib/group-closure.test.ts` verifies closed-group create, update, and delete reject before activity/expense writes; mismatched group IDs reject; recurring queries filter for open groups; and the tRPC error mapper returns `PRECONDITION_FAILED`. User manually confirmed Add expense is hidden and existing expenses cannot be edited, saved, or deleted while closed. | Pass: automated and manual (user-reported) |
| FR-04: Reopen and resume managing expenses | `src/lib/group-closure.test.ts` verifies reopening stores `isClosed: false` and create, update, and delete succeed afterward. User manually confirmed reopening, editing, creating, and deleting expenses. | Pass: automated and manual (user-reported) |
| NFR-01: Preserve existing functionality | `npm test`: 44 suites and 530 tests passed. `npm run check-types` passed. | Pass |
| Navigation regression check | User manually verified narrow and wide browser sizes: Settings remains visible, buttons do not overlap, and close/reopen still work. | Pass: manual (user-reported) |

`npm run seed:demo` was also run twice; both runs reported `3 participants, 4 expenses`, confirming stable counts. `npm run check-formatting` passed. `npm run lint` exited successfully with warnings in existing form hooks and shared selector components. All requested manual UI checks are now reported as passed.
