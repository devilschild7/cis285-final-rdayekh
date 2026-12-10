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
