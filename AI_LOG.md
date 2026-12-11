# AI Log

## Prompt

> Read the existing Spliit source code in my repository. Do not modify the application code, create branches, commit, or push anything.
>
> Create the following two PlantUML diagrams:
>
> 1. `design/final/architecture.puml`
>
> - Browser
> - Next.js pages and React components
> - tRPC API routers
> - Shared logic in src/lib/
> - Prisma
> - PostgreSQL
> - Arrows showing how the layers communicate.
> 2. `design/final/data-model.puml`
>
> - Read prisma/schema.prisma.
> - Include every existing model, its fields and types, all enums, relationships, and multiplicities.
> Both diagrams must accurately represent the existing application, not the proposed new feature.
>
> Also create `AI_LOG.md` and record this prompt and a summary of what you generated.
>
> Do not implement any new features yet.

## Generated

- `design/final/architecture.puml` documents the current browser, Next.js, tRPC, shared logic, Prisma, and PostgreSQL communication paths found in the repository.
- `design/final/data-model.puml` documents every model, schema field and type, enum value, declared relation, and relation multiplicity from `prisma/schema.prisma`. It notes scalar ID fields that do not have Prisma relations.
- No application code or Prisma schema was modified. No branch was created, and no commit or push was made.

## Architecture diagram revision

### Prompt

> The architecture PlantUML diagram renders successfully, but it is extremely wide and difficult to read. Please reorganize it into a compact, top-to-bottom layout with clearly separated layers for Browser, Next.js UI, tRPC API, shared logic, Prisma, and PostgreSQL. Preserve the actual architecture and relationships. Do not modify application code. Record this revision in AI_LOG.md.

### Generated

- Reorganized `design/final/architecture.puml` as a compact top-to-bottom stack of the six requested layers.
- Preserved the browser/UI interaction, tRPC request path, server-side shared-logic calls, direct export queries through Prisma, and PostgreSQL access.
- No application code was modified.

## Data-model diagram revision

### Prompt

> Reorganize design/final/data-model.puml into a compact, readable layout. Use a top-to-bottom layout where possible. Preserve all eight Prisma models, their fields and types, all three enums, relationships, and multiplicities. Verify everything against prisma/schema.prisma. Do not modify application code. Record the revision in AI_LOG.md.

### Generated

- Reorganized `design/final/data-model.puml` into a top-to-bottom layout, tightened spacing, and grouped the entity relationships for readability.
- Compared the diagram with `prisma/schema.prisma`: all 8 models and 68 model fields, all 3 enums and their values, and all declared relations and multiplicities are retained.
- No application code or Prisma schema was modified.

## Feature plan: Close a group

### Prompt

> We have selected F1 – Close a group for the CIS 285 final project.
>
> Inspect the existing Spliit source code and the two PlantUML diagrams already created.
>
> Create docs/final/feature-plan.md, approximately 2–3 pages, following this exact outline:
>
> # Feature plan: Close a group
>
> ## 1. Existing system
>
> - Explain architecture.puml in one paragraph.
> - Explain data-model.puml in one paragraph.
> - Trace an "add an expense" request from the React form through tRPC, validation, Prisma, and PostgreSQL. Name the actual source files.
>
> ## 2. Existing code I will change
>
> - Identify the actual files that need modification.
> - Explain what each file currently does.
>
> ## 3. Requirements
>
> - FR-01: Users can close a group.
> - FR-02: Closed groups display a Closed banner.
> - FR-03: The server rejects adding, editing, and deleting expenses in closed groups.
> - FR-04: Users can reopen a group and resume managing expenses.
> - Include Given/When/Then acceptance criteria for every requirement.
> - NFR-01: Existing functionality must continue working.
> - Identify what is out of scope.
>
> ## 4. Design
>
> - Database: Add an isClosed Boolean field to Group with a default of false. Proposed migration name: add_group_closed_status.
> - API: Identify the new or modified tRPC procedures and server-side input validation.
> - UI: Describe the Close group/Reopen group button and Closed banner. Include a simple UI sketch.
> - Create design/final/sequence.puml showing the UI, tRPC, Prisma, and database interactions.
> Update AI_LOG.md with this prompt and a summary of your output.
>
> Do not implement the feature, modify application code, create a migration, commit, or push yet. This is the planning phase only.

### Generated

- Added `docs/final/feature-plan.md` with the requested outline, source-file trace, proposed file touchpoints, requirements and acceptance criteria, scope boundaries, database/API/UI design, and the recurring-expense policy assumption.
- Added `design/final/sequence.puml` for the close action and server rejection of expense writes after closure.
- Confirmed the source and existing diagrams before planning. No application code or Prisma schema was modified; no migration, branch, commit, or push was created.

## Feature plan review

### Prompt

> Act as a software engineering reviewer grading my CIS 285 final project.
>
> Review docs/final/feature-plan.md, design/final/architecture.puml, design/final/data-model.puml, and design/final/sequence.puml against the actual Spliit source code.
>
> Verify:
>
> - All eight Prisma models, three enums, fields, and relationship multiplicities are accurate.
> - The architecture and add-expense request trace match the actual source code.
> - All four functional requirements have testable Given/When/Then acceptance criteria.
> - The proposed database, API, and UI changes are sufficient.
> - All server-side paths for creating, editing, and deleting expenses are protected when a group is closed.
> - Reopening a group restores normal expense operations.
> - Existing functionality is preserved.
> Correct any issues in the planning documents and record the review findings and corrections in AI_LOG.md.
>
> Do not implement the feature, modify application code, commit, or push.

### Review findings and corrections

- Confirmed `data-model.puml` against `prisma/schema.prisma`: all 8 models, 68 model fields, 3 enums and their values, and the declared relation multiplicities are represented. Confirmed the architecture and add-expense request trace against the current tRPC, shared logic, Prisma, and route files.
- Found that `getExpense(groupId, expenseId)` currently looks up by expense ID only, and `deleteExpense` can proceed to delete by ID without a group-scoped match. Updated the plan to require `(groupId, expenseId)` scoping and reject mismatched IDs before side effects.
- Made the closed-state error path explicit: shared operations raise `GroupClosedError`, and create/update/delete tRPC procedures map it to `PRECONDITION_FAILED`.
- Audited direct Prisma writes. The runtime individual-expense paths are create, update, delete, and automatic recurring-expense materialization; the plan now requires guarding all four. It distinguishes the offline legacy import and scheduled whole-group cascade purge from runtime individual-expense mutations.
- Updated the sequence diagram to show closed-state enforcement, group-scoped expense lookup, no-write rejection, and the successful open-group path. No application code, schema, or migration was modified; no commit or push was made.

## Recurring-expense policy decision

### Prompt

> Finalize the recurring-expense assumption in feature-plan.md. Recurring expenses must not be generated while a group is closed. When the group is reopened, preserve the existing catch-up behavior. Remove the unresolved confirmation question and record this design decision in AI_LOG.md. Do not modify application code, commit, or push.

### Generated

- Replaced the unresolved recurring-expense question in `docs/final/feature-plan.md` with the decision to pause generation while closed and resume the existing catch-up behavior after reopening.
- No application code was modified; no commit or push was made.

## Implementation: F1 – Close a group

### Prompt

> You are working in a GitHub Codespace on my copy of Spliit (Next.js, TypeScript, tRPC, Prisma, PostgreSQL), on the current branch feature/rdayekh-final.
>
> Do not create branches. Do not commit or push.
>
> Read docs/final/feature-plan.md, then inspect the files it lists.
>
> Implement F1 – Close a group exactly as planned:
>
> - Add the Close group and Reopen group buttons.
> - Display a Closed banner when a group is closed.
> - Reject expense creation, editing, and deletion on the server while the group is closed.
> - Prevent recurring-expense generation while closed and preserve existing catch-up behavior after reopening.
> - Enforce group-scoped expense lookups to prevent bypassing the closed-group restriction.
> - Restore normal expense operations when a group is reopened.
> - Follow existing patterns: tRPC procedures in src/trpc/routers, Zod validation, shadcn/ui components, and UI text in messages/en-US.json.
> - Update prisma/schema.prisma with the planned isClosed Boolean field and create the migration using npx prisma migrate dev --name add_group_closed_status.
> - Never edit existing migrations.
> - Validate input on the server.
> - Do not modify .devcontainer/.
> - Write at least 3 new Jest unit tests for the feature. Cover closed-group creation, editing, deletion, reopening, mismatched group IDs, and recurring-expense behavior where appropriate.
> - Add an idempotent script named seed:demo in package.json that creates a demo group with ID final-demo, three participants, and several expenses that demonstrate the feature.
> - Inspect the existing Codespace startup process and ensure the demo group will be available in a fresh Codespace without modifying .devcontainer/.
> Then run:
>
> - npm test
> - npm run check-types
> - npm run seed:demo
>
> Fix any problems caused by the implementation. Verify that running the seed script twice does not create duplicate records.
>
> Our baseline before implementation was 42 test suites and 510 passing tests.
>
> Do not claim that any test passed unless you actually ran it.
>
> Add a Test results table to docs/final/feature-plan.md listing each requirement, how it was tested, and its actual pass/fail status. Mark any unperformed manual tests as pending.
>
> Update AI_LOG.md with this prompt, implementation summary, troubleshooting, and actual test results.
>
> Finally, report all changes, test results, any remaining issues, and the files I need to commit.
>
> Do not commit or push anything.

### Implementation summary

- Added `Group.isClosed Boolean @default(false)` and generated/applied migration `20261210234217_add_group_closed_status`.
- Added the validated `groups.setClosed` tRPC mutation and shared `setGroupClosed` operation. Create, update, and delete expense operations now check the persisted group state before activity logging or expense writes; procedures map `GroupClosedError` to `PRECONDITION_FAILED`.
- Scoped `getExpense`, update, and delete to both group and expense IDs. Recurring generation filters due links through the related group's open state; the existing catch-up loop remains unchanged.
- Added Close/Reopen controls, a group-wide Closed banner, hidden expense-creation and reimbursement entry points, a direct-create closed-state notice, and read-only expense details when closed. Added the text to `messages/en-US.json`.
- Updated `design/final/data-model.puml` with `Group.isClosed` so it continues to match the current Prisma schema.
- Added nine focused Jest cases in `src/lib/group-closure.test.ts` (parameterized cases cover all three write operations and both mismatched-ID operations), with a positive reopen path. Updated the existing API test mock for the group-scoped lookup.
- Added `seed:demo` and `src/scripts/seedDemo.ts`, which upserts group `final-demo`, three participants, four expenses, and their split rows. It avoids modifying seed records when that group is already closed.
- Inspected `.devcontainer/post-create.sh`: it already runs `npm ci` and then conditionally runs `npm run seed:demo`; adding the script makes the group available in a fresh Codespace. No `.devcontainer/` files were changed.

### Troubleshooting

- After migration, the first type-check showed the generated Prisma Client did not yet expose the new field. Ran `npx prisma generate`; the subsequent type-check passed.
- The first `seed:demo` attempt failed with Prisma `P1010`. The seed script runs through `tsx`, outside Prisma CLI's dotenv loading, so it now imports the existing `dotenv/config` package. Both subsequent seed runs succeeded and reported identical participant/expense counts.
- `npm run lint` exits successfully but reports warnings in form-hook dependencies and existing shared selector components; these were not broadened into unrelated cleanup.

### Actual validation results

- Migration: created and applied `20261210234217_add_group_closed_status`; Prisma reported the database in sync.
- `npm test`: **Pass** — 44 suites, 528 tests passed.
- `npm run check-types`: **Pass**.
- `npm run seed:demo` twice: **Pass** — each run reported 3 participants and 4 expenses.
- `npm run check-formatting`: **Pass**.
- `npm run lint`: **Pass with warnings** (see above).
- Manual browser checks for the close/reopen buttons, banner visibility, and read-only form behavior were not run and remain **Pending**.
- No branch was created, no commit or push was made, and no existing migration was edited.

## Final review before commit

### Prompt

> Perform a final review of the F1 Close a group implementation before committing.
>
> I manually tested the following, and all worked:
>
> - Closing a group.
> - Displaying the Closed banner.
> - Hiding the Add expense button.
> - Preventing editing, saving, and deleting existing expenses while closed.
> - Reopening the group.
> - Editing an existing expense after reopening.
> - Creating and deleting a new expense after reopening.
> The terminal also confirmed 44 passing test suites, 528 passing tests, a successful TypeScript check, and a demo group with 3 participants and 4 expenses.
>
> Complete the following:
>
> 1. Update the Test results table in feature-plan.md with these actual manual test results.
> 2. Verify server-side rejection of expense mutations in closed groups. Explain how I can demonstrate a rejected invalid input in my video.
> 3. Run seed:demo twice and verify no duplicate records are created.
> 4. Inspect the changes to migration_lock.toml and ensure no existing migrations were modified.
> 5. Preserve the original data-model diagram required by the planning phase.
> 6. Fix the navigation layout issue where the Close/Reopen group button partially covers the Settings tab.
> 7. Verify that the demo group will be available in a fresh Codespace without modifying .devcontainer/.
> 8. Run npm test and npm run check-types again.
> 9. Update AI_LOG.md with this prompt and the actual results.
> Do not commit, push, or merge anything yet. Report any remaining issues.

### Review and changes

- Updated `docs/final/feature-plan.md` with the user's reported successful manual checks for FR-01 through FR-04. Added an explicitly pending manual check for the responsive navigation change, which was not retested in a browser.
- Rechecked `src/lib/api.ts` and the create/update/delete tRPC procedures: each operation reads the persisted group state and throws `GroupClosedError` before activity or expense writes; procedures map it to `PRECONDITION_FAILED`. Group-scoped lookups prevent an open `groupId` from operating on another group's expense. Added a unit test for the tRPC error mapper.
- For a video, show the focused server tests with `npx jest src/lib/group-closure.test.ts --runInBand`. The closed-group create/update/delete cases send otherwise valid expense values while the mocked persisted group is closed, assert rejection before writes, and the mapper test asserts `PRECONDITION_FAILED`. This demonstrates server enforcement without relying on the hidden/disabled UI; it is a unit-test demonstration, not a live HTTP capture.
- Ran `npm run seed:demo` twice. Both runs reported exactly 3 participants and 4 expenses for `final-demo`; the script uses stable-ID upserts.
- Inspected `prisma/migrations/migration_lock.toml`: its only diff is the final newline added by Prisma tooling. The only migration SQL added is `20261210234217_add_group_closed_status/migration.sql`; no existing migration files were modified.
- Restored `design/final/data-model.puml` to the original planning-phase diagram (68 fields, before F1). The current schema's new `isClosed` field remains documented in the feature plan and schema, not in that preserved baseline diagram.
- Fixed the header overlap by stacking the group tabs and action buttons below the `lg` breakpoint, while keeping the tabs flexible and actions non-shrinking at larger widths.
- Rechecked `.devcontainer/post-create.sh`: after `npm ci` (whose postinstall deploys migrations and generates Prisma Client), it conditionally runs `npm run seed:demo`. No `.devcontainer/` files were changed.

### Actual results

- `npm test`: **Pass** — 44 suites, 530 tests passed.
- `npm run check-types`: **Pass**.
- `npm run seed:demo` twice: **Pass** — both runs reported 3 participants and 4 expenses.
- `npm run check-formatting`: **Pass**.
- `npm run lint`: **Pass with warnings** in existing form hooks and shared components.
- Migration review: **Pass** — no existing migration SQL changed; only the new F1 migration was added.
- Manual feature results above are user-reported. Manual recheck of the navigation layout at narrow/wide viewport sizes remains **Pending**.
- No commit, push, or merge was performed.

## Final navigation verification and migration-lock restoration

### Prompt

> I manually verified the navigation layout at narrow and wide browser sizes. The Settings tab is visible, the buttons do not overlap, and closing and reopening the group work correctly.
>
> Update the test results in docs/final/feature-plan.md and AI_LOG.md to reflect these successful manual checks.
>
> Restore prisma/migrations/migration_lock.toml to its original version because the only reported change was an unnecessary newline. Preserve the new migration.
>
> Do not commit or push. Report any remaining issues.

### Results

- Updated the navigation row in `docs/final/feature-plan.md` to **Pass: manual (user-reported)** and recorded that Settings stays visible, the controls do not overlap at narrow/wide sizes, and closing/reopening still works. No manual checks remain pending.
- Restored `prisma/migrations/migration_lock.toml` from the committed version and verified it has no diff.
- Preserved `prisma/migrations/20261210234217_add_group_closed_status/migration.sql`; no existing migration SQL was changed.
- No source or schema changes were made in this turn, so tests were not rerun. Latest executed validation remains: `npm test` passed with 44 suites and 530 tests; `npm run check-types` passed.
- No commit or push was performed.
