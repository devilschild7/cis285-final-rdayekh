# Feature plan: Close a group

## 1. Existing system

`design/final/architecture.puml` shows the current top-to-bottom application flow: the browser uses the Next.js App Router pages and React components; the tRPC React client sends batched requests to the `/api/trpc` route; the fetch adapter dispatches to the registered routers; procedures call shared operations in `src/lib/`; and the Prisma client accesses PostgreSQL. Server-rendered pages and route handlers can also call shared logic directly, and the CSV/JSON export handlers query Prisma directly. The diagram describes the current implementation, not this proposed feature.

`design/final/data-model.puml` represents the existing eight Prisma models: `Group`, `Participant`, `Category`, `Expense`, `ExpensePaidFor`, `ExpenseDocument`, `RecurringExpenseLink`, and `Activity`. It includes their scalar and relation fields, the `SplitMode`, `RecurrenceRule`, and `ActivityType` enums, and the declared relation multiplicities. `Group` currently has no closed-state field; the diagram intentionally remains a model of the existing schema.

**Add an expense request:** `CreateExpenseForm` in `src/app/groups/[groupId]/expenses/create-expense-form.tsx` supplies submitted values to `ExpenseForm` in `src/app/groups/[groupId]/expenses/expense-form.tsx`. The form validates locally with `zodResolver(expenseFormSchema)` from `src/lib/schemas.ts`, then calls `trpc.groups.expenses.create`. The tRPC client in `src/trpc/client.tsx` sends the request to `/api/trpc`; `src/app/api/trpc/[trpc]/route.ts` uses `fetchRequestHandler` with `appRouter`. The router is assembled in `src/trpc/routers/_app.ts`, `src/trpc/routers/groups/index.ts`, and `src/trpc/routers/groups/expenses/index.ts`. `src/trpc/routers/groups/expenses/create.procedure.ts` validates the request again with Zod, including `expenseFormSchema`, and calls `createExpense` in `src/lib/api.ts`. That operation loads the group, checks participant IDs, logs an activity, and creates the expense and related records through Prisma. `src/lib/prisma.ts` configures Prisma Client with the PostgreSQL driver adapter; the resulting database operations persist in PostgreSQL.

## 2. Existing code I will change

The following existing files are the likely implementation touchpoints. They are listed for planning only; none are changed in this phase.

- `prisma/schema.prisma` defines the current `Group` model and has no closed-state property. Add `isClosed Boolean @default(false)` here in a later implementation phase.
- `src/lib/api.ts` contains `getGroup`, the `createExpense`, `updateExpense`, and `deleteExpense` operations, and `createRecurringExpenses`, which materializes due recurring expenses during expense and statistics reads. Add the status update and shared closed-state guard here, before activity logging or expense writes, and prevent recurrence generation from bypassing closure. Also fix `getExpense(groupId, expenseId)` to scope its lookup by both IDs: it currently ignores `groupId`; `deleteExpense` must fail if no expense belongs to the supplied group rather than proceeding to delete by ID alone.
- `src/trpc/routers/groups/index.ts` registers group-level procedures. It will register a new `setClosed` mutation.
- `src/trpc/routers/groups/expenses/create.procedure.ts`, `update.procedure.ts`, and `delete.procedure.ts` currently validate inputs with Zod and call the shared write operations. Map the shared `GroupClosedError` to a clear `TRPCError` with `PRECONDITION_FAILED`, while allowing unrelated errors to propagate normally.
- `src/app/groups/[groupId]/layout.client.tsx` loads the group through `groups.get`, places it in the current-group context, and renders group-wide notices. It is the natural location for a persistent closed-state banner.
- `src/app/groups/[groupId]/group-header.tsx` renders the group name, tabs, and share button. It can host the Close group/Reopen group action.
- `src/app/groups/[groupId]/expenses/page.client.tsx` renders the expense list and create/receipt-extraction controls; `src/app/groups/[groupId]/expenses/expense-list.tsx` also renders a create link when the list is empty. These entry points should not invite expense creation while closed.
- `src/app/groups/[groupId]/reimbursement-list.tsx` links reimbursement actions to the expense-creation form. Gate that entry point too, while keeping reimbursement and balance information readable.
- `src/app/groups/[groupId]/expenses/create-expense-form.tsx` loads the group and mounts the shared form. It can prevent direct navigation from presenting an active create form for a closed group.
- `src/app/groups/[groupId]/expenses/edit-expense-form.tsx` wires the shared form to update and delete mutations; `src/app/groups/[groupId]/expenses/expense-form.tsx` renders the fields and submit/delete actions. They can present existing expenses read-only while closed. These UI measures complement, but do not replace, server enforcement.
- `messages/*.json` provide the localized interface text. Add translated labels and banner/error copy for the status and its actions.
- `src/lib/api.test.ts` already tests shared API behavior, including expense updates and recurring-expense behavior. Extend it for closed-group rejection and recurrence handling. `e2e/group-management.spec.ts` and `e2e/expense-edit-delete.spec.ts` cover the corresponding user flows and are candidates for end-to-end acceptance tests.

**New files in a later implementation phase:** add `src/trpc/routers/groups/set-closed.procedure.ts` for the status mutation, `prisma/migrations/<timestamp>_add_group_closed_status/migration.sql` using the proposed migration name, and `design/final/sequence.puml` (created in this planning phase).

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

Add `isClosed Boolean @default(false)` to `Group` in `prisma/schema.prisma`. Existing groups therefore remain open by default. The proposed migration name is `add_group_closed_status`; generate and review that migration only during implementation. Do not change `deleteAt`, `ActivityType`, or other models for this feature.

### API

Add `groups.setClosed` as a group-level tRPC mutation. Validate `groupId` as a non-empty bounded string and `isClosed` as a boolean in the procedure's Zod input. It calls a shared status-update operation in `src/lib/api.ts`; invalid group IDs must return a not-found error.

Enforce closure in the shared `createExpense`, `updateExpense`, and `deleteExpense` operations before activity logging or database writes. Have those operations raise a typed `GroupClosedError`; the existing create/update/delete procedures must translate that error to `TRPCError(PRECONDITION_FAILED)` so clients receive a meaningful rejection and unrelated failures are not mislabeled. The guard checks the persisted group state, not a client-supplied flag. Scope `getExpense` to both `groupId` and `expenseId`, and require a matching expense before update or delete; otherwise an open group's ID could be paired with another group's expense ID. Exclude closed groups from `createRecurringExpenses()` by filtering due links through the current expense's actual group. Existing reads, including expense listing and export, remain available. The only other direct `expense.createMany` found is the offline import described above; scheduled group purge is a whole-group cascade, not an individual expense-delete API. No close/reopen activity type is added in this scope.

### UI

Use the group object already fetched by `GroupLayoutClient` (`groups.get`) to display state. Add a **Close group** button in the group header when open and **Reopen group** when closed. Show a prominent **Closed — expense changes are disabled** banner in the shared group layout. Hide/disable expense creation entry points and present edit pages read-only while closed; the server guard remains authoritative. Invalidate/refetch `groups.get` after the status mutation so the button, banner, and controls update together.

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
