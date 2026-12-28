# Bible Study Contact Manager — Implementation Design Specification v4.0 — Static GitHub Pages / Direct Google Sheets API

## 1. Purpose and source of truth
Build a small, responsive React + TypeScript + Vite application for 2–3 authorized church outreach coordinators to manage prospect records using the existing shared Google Sheets workbook. The uploaded workbook `Prospect List Spreadsheet(2).xlsx` is the authoritative reference for column names, validation values, 2026 dropdowns, and formulas. The live Google Sheet remains the data store. No migration or destructive restructuring is required for MVP.

## 2. Worksheet scope — 2026 only
- **Only worksheet used by the application:** `Prospect List 2026`, columns A–AF (32 named columns). This is the sole source for contact reads, creates, updates, deletes, filters, and dashboard metrics. Formula column R calculates total card count. Blank columns AG–AK are outside scope.
- **Explicitly exclude** `Prospect List 2025`, `Summary Data`, and `Filtered Print View` from all application features. Do not read, search, compare, report on, or write these worksheets.
- Preserve all excluded worksheets untouched. App-owned workflow and metadata tabs are now approved; they are not additional contact sources.

## 3. Technology and architecture — REQUIRED STATIC-ONLY
- **Hosting:** GitHub Pages static assets built with Vite. No Node server at runtime, no Apps Script, Cloud Run, Firebase backend, proxy, service account, or server-side credentials.
- **Stack:** React 19, TypeScript, Vite, React Router (GitHub Pages compatible base path and routing fallback/hash routing), TanStack Query, React Hook Form, Zod, accessible UI components, date-fns, Vitest and React Testing Library.
- **Direct data access:** Browser calls Google Sheets API v4 over HTTPS using `fetch` and an OAuth 2.0 access token. Use `spreadsheets.values.batchGet`, `values.batchUpdate`, `values.append`, `values.clear` and (only when needed) `spreadsheets.batchUpdate` for sheet/tab/schema operations. Batch reads/writes where practical.
- **Google authentication:** Google Identity Services OAuth 2.0 **token client** for a browser-based application; obtain short-lived access tokens through explicit user interaction. Request `https://www.googleapis.com/auth/spreadsheets` scope. Do not use an ID token as an API access token. Google account sign-in/consent is handled by Google; authorization to the sheet is enforced by Google Drive/Sheets sharing ACLs. A frontend client ID and spreadsheet ID are public configuration, **not secrets**. Never ship OAuth client secrets, API keys with privileged access, refresh tokens, service-account JSON or user tokens in the repository.
- **Token handling:** keep access tokens in memory only; do not persist in localStorage/sessionStorage, URLs, logs or analytics. Handle expiration by prompting the user to reauthorize; revoke/disconnect on sign-out where feasible. Never claim the browser app can silently renew tokens forever.
- **Access control caveat:** all authorized users must be trusted **Google Sheet editors**. Client-side admin/coordinator/volunteer/viewer UI roles are organizational conveniences only and cannot restrict underlying sheet edits. `_AppUsers` is not a security boundary; an editor can change app-owned sheets outside the app. Do not claim tamper-proof audit logs, enforceable role restrictions, or private per-user data within the same shared spreadsheet.
- **Google Cloud setup:** enable Sheets API; create an OAuth client of type Web application; configure authorized JavaScript origins for local dev (`http://localhost:5173`) and GitHub Pages (`https://<owner>.github.io`), and configure OAuth consent/test users or publishing/verification as required by Google's current policy. GitHub Pages repo paths are not OAuth origins. Confirm requested scope verification/testing restrictions before rollout.
- **Deployment:** configure `base: '/<repo>/'` for project Pages (or `/` for a custom domain/user site), use hash-based routing or a documented Pages SPA fallback, and deploy `dist/` with GitHub Actions. GitHub repository and published static assets must contain no contact records.
- **Local development:** `npm install`, `npm run dev`. `.env.example` uses only `VITE_GOOGLE_CLIENT_ID`, `VITE_GOOGLE_SPREADSHEET_ID`, `VITE_BASE_PATH` (public values).
- **Initial integration spike:** authenticate two approved accounts and one unshared account; read a test sheet; edit one cell; verify GitHub Pages origin, consent behavior, and permission errors before building the full UI.

## 4. Data schema — 2026 (exact source headers)
Preserve exact column positions and values. Map to camelCase TypeScript properties using an explicit, versioned adapter. A=Date Added (`dateAdded`), B=Type (`type`), C=Send Compassion Cards? (`sendCompassionCards`), D=Type of Card Needed (`cardTypes`), E=Name (child) (`name`), F=Card_number (`cardNumber`), G=Few (`few`), H=Member Contact (`memberContact`), I=AMC Contact (if applicable) (`amcContact`), J=Description (reason for sending cards or why they are a prospect)\\ (`description`), K=Address (`address`), L=Phone (`phone`), M=Family Status (`familyStatus`), N=Number of Cards Sent Week 1 (`cardsWeek1`), O=Number of Cards Sent Week 2 (`cardsWeek2`), P=Number of Cards Sent Week 3 (`cardsWeek3`), Q=Additional Cards Sent (`additionalCards`), R=Total Card Count (`totalCardCount`, formula-derived, read-only), S=Other Prospecting Actions (`otherActions`), T=Need A Visit? (`needVisit`), U=Date of Visit Made (if applicable) (`visitDate`), V=Members Who Visited + Notes (`visitNotes`), W=Currently In A Bible Study? (`bibleStudyStatus`), X=Start Date of Bible Study (if applicable) (`studyStartDate`), Y=Bible study notes (`studyNotes`), Z=Bible Study Used & Progress (`studyProgress`), AA=HTH (`hth`), AB=Date signed up (`hthSignupDate`), AC=End Result of Efforts (`outcome`), AD=End results date: (`outcomeDate`), AE=why Contact (`whyContact`), AF=Why Few (`whyFew`).

`Card_number`, `Few`, `why Contact`, and `Why Few` have unclear business meanings; display in an Advanced/Legacy section without guessing semantics. The literal header `Name (child)` should appear as **Contact Name** in the UI, but retain its exact spreadsheet mapping. `HTH` should be labeled **House to House** after confirmation of meaning. Preserve unrecognized values rather than coercing them.

## 5. Exact dropdown values extracted from workbook
Use these options as the initial `src/config/fieldOptions.ts` source. Do not silently normalize misspellings in stored values; UI can show friendly labels with value mappings.

- **Type (2026 B)**: `Visitor`, `Member Contact Card`, `New Mover`, `Former Member`, `HTH/HTH`, `Family Member`, `Door Knocking`, `Community Outreach`, `Referral`, `Word on the street`, `Random Act of Kindness`, `Meal - Community`.
- **Send Compassion Cards? (C)**: `Yes`, `No`, `Not Yet`, `Try Again Later` (the workbook shares validation across C/T/W; individual fields may have distinct practical meanings).
- **Type of Card Needed (D)**: `Visitor`, `Erring brethren`, `Sick`, `Scheduled for surgery`, `Recovering from surgery`, `Cancer`, `Therapy`, `Loss of a loved one`, `Newly married`, `Birth of a child`, `Graduation`, `New job`, `Lost job`, `Depression`, `Separation/divorce`, `Religiously disgruntled`, `Life-changing event`, `Praying For You`, `Encourgement`, `Thinking Of You`, `New Movers`, `N/A`, `New Convert`, `Invitation to services`. The source validation formula contains Excel concatenation artifacts around `Praying For You`; check actual Google Sheets validation. Some cells contain comma-separated multiple values, so support multi-select + free-text legacy preservation.
- **Family Status (M)**: `Family/Couple`, `Individual Adult`, `Individual Youth`.
- **Other Prospecting Actions (S)**: `Offerred Benevolence`, `Visit Made`, `Bible Study`, `Transportation`, `Chores`, `Meals`. Existing records may contain multiple comma-separated actions; support multi-select and preserve spelling in stored values.
- **Need A Visit? (T)**: `Yes`, `No`, `Not Yet`, `Try Again Later`.
- **Currently In A Bible Study? (W)**: `Yes`, `No`, `Not Yet`, `Try Again Later`.
- **Bible Study Used & Progress (Z)**: `Back to the Bible Book 1`, `Back to the Bible Book 2`, `Back to the Bible Book 3`, `Does It Matter`, `Believe the Bible Book 1`, `Believe the Bible Book 2`, `Believe the Bible Book 3`, `Jule Miller #1`, `Jule Miller #2`, `Jule Miller #3`, `Jule Miller #4`, `Jule Miller #5`, `Other (specified in notes)`. Existing data can contain multiple values; use multi-select.
- **HTH (AA)**: `Yes`, `No`, `Sign Up`.
- **End Result of Efforts (AC)**: `Baptized`, `Try Later`, `Member Restored`, `Moved Membership`, `Connect w/Another Church`.

The workbook validation rules apply to specific ranges rather than entire columns; use the complete source option sets in the app and preserve historical values outside validation lists. Some legacy fields have no dropdown. Never invent choices for them.

## 6. User experience
### Main navigation
1. **Dashboard** — total prospects, new prospects, requested cards, visits needed, study statuses, and outcomes. Metrics must explicitly state definitions and whether derived from 2026 only; avoid presenting inferred "overdue" dates where no follow-up due-date column exists.
2. **Contacts** — searchable/filterable table with name, type, member contact, cards, visit need, Bible study status, outcome; no year selector; pagination, sortable columns, export filtered CSV. Always use 2026.
3. **Contact detail** — grouped sections: Contact Information; Source/Background; Compassion Cards; Visits/Outreach; Bible Study; House to House; Outcome; Advanced/Legacy. View/edit with save/cancel and validation errors.
4. **Add Contact** — form with minimum required Contact Name and Type, dateAdded defaults to today; do not overwrite unrelated blank columns.
5. **Card Queue** — filter `Send Compassion Cards? = Yes`, display type(s), mailing address, current weekly card counts; printable view and CSV export. No invented schedule logic.
6. **Reports** — application-computed metrics from `Prospect List 2026` only; do not read `Summary Data`.

### Workflow details
- Global name/address/phone/member search; filter by Type, Need Visit, Study Status, Outcome, Cards Requested, Member Contact.
- Clear status chips; mobile-friendly list and desktop table.
- Explicit confirmation for delete. Prefer **soft-delete** via an app-owned metadata tab (`_AppRecords`) and hide from default lists; never physically delete source rows without admin approval. If true deletion is required, implement a separately authorized hard-delete action and document it.
- Provide refresh and stale-data indicators. Optimistic editing optional, but only after reliable conflict handling.
- Because the source has **no follow-up due date, assigned owner, or interaction history**, do not claim those capabilities exist. Implement app-owned `_FollowUps` and `_ActivityLog` tabs in MVP, per approved Option B. These tabs are workflow data, not alternative contact sources. See Section 14.

## 7. Record identity, concurrency, and integrity — browser-only constraints
- **Stable identity:** back up the workbook; inspect column AL of `Prospect List 2026` and add `Contact ID` there only if free. Backfill UUIDs on populated contact rows. Never rely on row index as identity; before each mutation, re-fetch the ID column and locate the current row. If missing/duplicate IDs are found, block writes and offer coordinator repair.
- **Concurrency limitation:** Sheets API has no atomic compare-and-swap across an arbitrary set of cells. Client `updatedAt`/revision checks and immediate re-read reduce collisions but **cannot guarantee** prevention of simultaneous lost updates. Never claim 409-style atomic conflict enforcement or transactional task completion. Display a conflict warning when a changed revision/hash is detected, and refresh after every write. For 2–3 low-concurrency editors, document residual race risk; if strict guarantees become necessary, a backend will be required.
- **Contact updates:** re-read target row by ID, compare expected snapshot/hash, patch only modified columns with `values.batchUpdate`; do not overwrite unrelated cells. Re-fetch and verify results, show partial failures honestly. Google Sheets cannot make a multi-range update plus activity creation fully transactional.
- **Formula R:** never write user-provided values to R. On new rows, explicitly create `=SUM(N{row}:Q{row})` after confirming the intended row. Protect all existing formulas and formatting. Avoid appending values blindly across columns if formula placement is ambiguous.
- **Soft delete:** add app-owned `Deleted At` column after the stable ID (only if verified free), or a keyed `_AppRecords` metadata tab. Hide deleted contacts in app views; no physical row deletion by default. Because a spreadsheet editor can bypass the app, this is not secure deletion.
- **Task IDs:** immutable UUIDs in app-owned tabs; never use row position as identity. Detect duplicate IDs, missing foreign keys, and inconsistent task/activity states.
- **Dates:** use date-only `YYYY-MM-DD` for due dates, avoid timezone shifts; keep phone numbers as strings. Preserve blanks, existing dropdown strings, comma-separated multi-values, and all source formatting.
- **Recovery:** require backup and manual recovery instructions before schema migration; implement idempotent best-effort operations with unique operation IDs and reconciliation for partial writes. Do not promise all-or-nothing commits or reliable immutable audit trails.

## 8. Browser data service contract (NOT HTTP endpoints hosted by us)
Build a typed `GoogleSheetsRepository` abstraction that directly invokes Google Sheets API v4. All methods return typed results/errors and require a valid Google OAuth access token. Do not implement `/contacts`, `/followups`, `/users`, or any backend REST endpoints.

- `listContacts(filters)`, `getContact(id)`, `createContact(input)`, `updateContact(id, patch, expectedSnapshot)`, `softDeleteContact(id)`
- `listFollowUps(filters)`, `createFollowUp(input)`, `updateFollowUp(id, patch, expectedSnapshot)`, `completeFollowUp(id, activity, optionalNextTask)`
- `listActivities(contactId)`, `appendActivity(input)`, `listAssignableUsers()`, `getDashboardMetrics()`
- `inspectSchema()`, `migrateSchemaWithConfirmation()`, `refreshAll()`, `exportFilteredCsv()`

Implementation requirements: shared OAuth-aware fetch wrapper; 401/token-expired -> reauthorize; 403 -> no permission; 404 -> missing sheet; 429/5xx -> bounded exponential backoff with jitter for idempotent reads; for writes, verify state before retry to avoid duplicate append. Prefer batched reads and TanStack Query invalidation after mutations. Map sheet values via exact header names and schema version; fail closed on missing/duplicate required headers. Avoid putting personal contact information in URLs, browser logs, error telemetry, or the repository. Browser network traffic to Google is expected.

## 9. Component structure
`src/app/App.tsx`, `src/routes/`, `src/components/layout/`, `src/components/contacts/`, `src/components/followups/`, `src/components/dashboard/`, `src/components/cards/`, `src/config/fieldOptions.ts`, `src/domain/contact.ts`, `src/domain/sheetAdapters.ts`, `src/domain/followup.ts`, `src/lib/googleAuth.ts`, `src/lib/googleSheetsClient.ts`, `src/repositories/GoogleSheetsRepository.ts`, `src/lib/validation.ts`, `src/hooks/`, `src/test/`, `.github/workflows/deploy.yml`, `vite.config.ts`, `.env.example`, `README.md`. **No `apps-script/` or backend directory.**

## 10. Delivery phases
**Phase 0:** configure Google OAuth/Sheets API and GitHub Pages; verify browser read/write on a copy, including an unauthorized account and token expiry.
**Phase 1:** schema inspector, safe Contact ID migration, 2026-only read/search/filter, contact CRUD, source dropdowns, formula safety.
**Phase 2 (MVP):** `_FollowUps` and `_ActivityLog` tabs, assignment/due dates, queues, completion and history.
**Phase 3 (MVP):** card/visit/study workflows, dashboard, reports, print/export.
**Phase 4:** responsive UX, tests, retry/partial-failure reconciliation, documentation, deployment and recovery exercises.

## 11. Acceptance criteria
- Existing Google Sheet remains readable and unchanged except authorized CRUD writes and explicitly approved metadata.
- Users can create, view, edit and soft-delete 2026 contacts; other worksheets are not accessed.
- All known dropdowns appear with source choices and legacy stored values are preserved.
- Multiple comma-separated values can be round-tripped without data loss.
- Totals in R remain formulas, not fixed values; no formula or summary sheet corruption.
- Unauthenticated users cannot access the Google Sheets API through the app; users without Google Sheet access receive a permission error. App UI roles do not enforce sheet-level permissions.
- Best-effort pre-write stale-snapshot detection warns of observed conflicts; tests and documentation explicitly acknowledge non-atomic race conditions.
- All 32 mapped 2026 columns have adapter unit tests.
- Browser works at common desktop and mobile widths; keyboard accessibility and validation feedback.
- Tests include empty rows, dates, phone number formats, blank values, multi-select strings, formula preservation, conflict and authorization failures.

## 12. Decisions to confirm before implementation
1. Worksheet scope is fixed: `Prospect List 2026` only (confirmed).
2. App-owned metadata tabs are approved. Adding an immutable Contact ID column to the 2026 tab is recommended; implement after backing up and validating that formulas/formatting remain intact.
3. Share the spreadsheet only with the 2–3 approved Google accounts; OAuth consent does not itself grant spreadsheet access.
4. Follow-up assignments, due dates and activity history are approved and required in MVP.
5. What do `Card_number`, `Few`, `why Contact`, and `Why Few` mean? (do not reinterpret)
6. Should deleting a contact hide it or remove its source row? (default soft-delete)

## 13. Architecture decision record
**Approved:** GitHub Pages static React app + browser Google Identity Services OAuth token client + direct Google Sheets API v4. **Rejected for MVP:** Google Apps Script, backend API, Cloud Run, Firebase functions, service accounts and server-side auth. This makes Google spreadsheet sharing permissions the actual security boundary. UI roles and audit records are advisory. This tradeoff is acceptable only for trusted editors and low concurrency.

## 14. Approved workflow extension — Option B (MVP required)

**Decision:** The application must improve the full evangelism follow-up process, not merely provide spreadsheet CRUD. The existing `Prospect List 2026` remains the **only contact master**. Add app-owned tabs in the same Google spreadsheet for assignments, follow-up tasks, interaction history, users and audit. Never repurpose or modify the other preexisting worksheets.

### 14.1 Core user journeys
1. **Capture a prospect:** create a contact, select source/type and reason, optionally mark a Bible request, prayer need, card need or visit need. Existing 2026 fields must be mapped faithfully; any new structured request must be recorded in an app-owned task or activity record, not inferred from an unrelated legacy field.
2. **Triage:** coordinator views newly added/unassigned contacts, chooses next action, assigns a volunteer and due date. Allow multiple independent tasks for one contact (e.g. mail prayer card, deliver Bible, arrange visit).
3. **Work the queue:** volunteer sees assigned open tasks, due today, overdue, upcoming, and tasks awaiting assignment; can filter by action and owner. Default sorting: overdue first, then due today, then future, then undated.
4. **Complete outreach:** record contact attempt or completed action with date, method, summary, outcome and optional next step. Completion should add an immutable activity entry and close the task; optionally create a new task for the next step.
5. **Track studies:** maintain legacy study status/start date/progress/notes on the contact, plus dated study-session activity records and optional next study task. Do not overwrite historical session notes with only the latest session.
6. **Coordinate compassion cards:** show contacts marked for cards, card type, address, and existing weekly counts; create individual card-preparation/sending tasks without silently incrementing the 2026 card counters. An explicit separate action updates counters when appropriate.
7. **Report:** counts of open/overdue/completed tasks, unassigned tasks, active studies, requested visits/cards, contacts by source, recent outreach and outcomes. Show the calculation definitions and date ranges.

### 14.2 App-owned worksheets and exact proposed headers
Create the following tabs **only after a backup and schema migration check**. Keep them separate from the 2026 contact columns.

- `_FollowUps`: `taskId, contactId, taskType, title, description, assignedToUserId, dueDate, priority, status, completedAt, completedByUserId, completionNote, createdAt, createdByUserId, updatedAt, revision, deletedAt`.
- `_ActivityLog`: `activityId, contactId, taskId, activityType, occurredAt, performedByUserId, method, summary, outcome, nextStep, createdAt, createdByUserId`.
- `_AppUsers`: `userId, email, displayName, role, active, createdAt, updatedAt`. The actual access allowlist is the Google Sheet sharing list; `_AppUsers` is only a UI directory and cannot enforce security. Role options: `admin`, `coordinator`, `volunteer`, `viewer`.
- `_AuditLog`: `auditId, occurredAt, actorUserId, entityType, entityId, operation, changedFieldNames, previousRevision, newRevision, result`. Do not log full addresses, phone numbers, or private notes.
- `_AppSchema`: `key, value` for schema version, migration timestamp and spreadsheet identifier. An `_AppRecords` mapping tab may be used temporarily during migration but must not be the long-term source of identity if direct spreadsheet sorting is possible.

**Identity:** Add an immutable `Contact ID` header in column `AL` of `Prospect List 2026` (after the existing A–AK area), with a UUID for each real contact row. Before writing, inspect the live sheet to ensure AL is empty and safe; if not, choose a different new column and update the adapter. Do not overwrite formulas, merged cells or other data. Exclude blank/template rows. Never derive contact ID from row position. Preserve the source 32-column adapter unchanged.

### 14.3 Task types, statuses and defaults
These are **new app-specific options**, not values claimed to exist in the workbook.

- `taskType`: `Prayer Card`, `Compassion Card`, `Bible Delivery`, `Visit`, `Phone Call`, `Text Message`, `Email`, `Bible Study`, `House to House`, `General Follow-up`, `Other`.
- `status`: `Open`, `In Progress`, `Waiting`, `Completed`, `Cancelled`.
- `priority`: `Low`, `Normal`, `High` (default `Normal`).
- `dueDate`: optional; no fabricated due date. `overdue` means dueDate earlier than today's local date and status not Completed/Cancelled. `due today` means equal to today's local date.
- Task ownership: optional at creation; unassigned tasks appear in coordinator triage. A task may be reassigned, preserving audit history.
- `activityType`: `Call`, `Text`, `Email`, `Card Sent`, `Bible Delivered`, `Visit`, `Bible Study Session`, `Prayer`, `Other`.
- All task and activity notes are plain text. The UI treats activity entries as append-only and requests coordinator confirmation for corrections, but any Google Sheet editor can bypass this policy.

### 14.4 Business rules
- Creating a contact and its initial follow-up tasks is **not transactional** with direct Sheets API calls. Validate before writing, use UUID operation IDs, write in a deterministic sequence, re-read to verify and show partial-success recovery instructions if any step fails. Never claim all-or-nothing or a server-side lock.
- Completing a task requires `completedAt`, `completedByUserId`; add a corresponding activity entry in the same protected operation. Do not auto-change `Need A Visit?`, `Currently In A Bible Study?`, `HTH`, `End Result of Efforts`, or card totals; offer an explicit checkbox/action to update these fields with user confirmation.
- An activity may exist without a task (e.g. an unscheduled phone call). Every task and activity must refer to a valid non-deleted contact ID.
- Soft-deleting a contact hides its tasks and activities from normal views but retains them for authorized recovery. Prevent task creation against deleted contacts.
- Do not create automatic reminders or send messages in MVP. Contact phone/email fields are sensitive; never auto-send outreach messages.
- For confidentiality, show only the minimum contact data needed on queue screens. Google Sheets sharing is the only enforceable access control; app screens may minimize data displayed but cannot restrict an editor from opening the source spreadsheet.

## 15. Updated pages and UI behavior

1. **Dashboard**: actionable cards for overdue tasks, due today, unassigned, active studies, cards requested and visits needed; clicking a metric opens its filtered queue.
2. **Contacts**: search, filters, add/edit, detail; show next open follow-up and assigned volunteer in the table.
3. **Contact Detail**: header and 2026 fields; tabs for Overview, Follow-ups, Activity Timeline, Bible Study, Cards/Visits, Legacy. Add task and log activity without leaving the contact.
4. **Follow-up Queue**: `My Tasks`, `All Open`, `Unassigned`, `Overdue`, `Completed`; filters for task type, owner, status and due date; inline assign/reassign, reschedule, start, complete.
5. **Activity Timeline**: chronological history of calls, visits, cards and study sessions with author and date; append action.
6. **Card Queue**: preserve existing 2026 card data and provide explicit task creation for writing/sending cards.
7. **Reports**: 2026 contacts and app-owned tasks/activities only; filter by date, owner, task type, contact source and status.
8. **Administration**: coordinator/admin access for volunteer assignments, allowed users, audit inspection and schema status. Do not expose raw service credentials.

Accessibility: keyboard operation, explicit field labels, visible validation, mobile layout, and clear save/failed/conflict indicators. Avoid dashboard mock numbers in production.

## 16. Extended repository methods
Implement the typed browser-side repository methods in Section 8 for tasks, activities, user directory and reporting. These are **not custom REST endpoints**. All operations directly call Google Sheets API v4 with the currently authorized user's token. For each write: locate record by immutable ID, validate Zod schema, re-read for best-effort stale snapshot detection, write narrow ranges, verify and invalidate TanStack Query caches. On partial failure, surface repair actions and do not retry ambiguous append blindly. Permissions are controlled by spreadsheet sharing, not application role labels.

## 17. Revised implementation and acceptance plan
**Phase 0 — direct browser integration:** Test Google Identity Services token client with a test spreadsheet on localhost and GitHub Pages; confirm scope, origins, consent, Sheets API calls, unauthorized account failure, and short-lived token reauthorization. Document configuration without secrets.

**Phase 1 — contact CRUD:** exact 2026 adapter, source validation options, stable Contact ID migration, search/filter/detail/add/edit/soft-delete, formula preservation, best-effort stale detection.

**Phase 2 — follow-up workflow (MVP required):** create workflow tabs, assignments, due dates, My Tasks, unassigned triage, completion and activity timeline; explicitly handle partial multi-tab writes.

**Phase 3 — outreach UI (MVP required):** card queue, visit follow-ups, Bible study sessions, outcome tracking, reports, print/export.

**Phase 4 — hardening:** accessibility, mobile, token expiration UX, Sheets API quota/retry, schema drift detection, backup/restore and tests.

**Acceptance:** two trusted editors can sign in and work; a user not shared on the sheet cannot read it; contacts and follow-ups are CRUD-capable; task completion is reflected in activity history; original non-2026 worksheets are untouched; column R formulas remain intact; deployed GitHub Pages works under repository base path; stale edit warnings appear when detected; documentation does not promise atomic concurrency, server-enforced roles or tamper-proof audit.

## 18. GitHub Copilot implementation prompt — authoritative

> Implement this **v4.0** Bible Study Contact Manager as a **static-only React 19 + TypeScript + Vite app hosted on GitHub Pages**. Authenticate via Google Identity Services OAuth 2.0 token client in the browser, obtain the Sheets scope, and call **Google Sheets API v4 directly from the browser**. Do **not** create Google Apps Script, a server, serverless functions, REST backend, service account or privileged client secret. The shared Google Sheet's ACL is the only enforceable authorization mechanism; app roles are UI-only. Use only `Prospect List 2026` as contact master, preserve exact 32-column mapping, source dropdown values and formula column R, and never access the preexisting 2025, Summary Data or Filtered Print View worksheets. Add a stable Contact ID column only after safety checks and create app-owned `_FollowUps`, `_ActivityLog`, `_AppUsers`, `_AuditLog`, `_AppSchema` tabs for approved Option B workflow. Implement contact CRUD, assigned follow-up tasks, due dates, My Tasks, overdue/unassigned queues, activity history, Bible study/card/visit workflows, reports and dashboards. Use typed repository/service layer, batched Google Sheets API calls, in-memory OAuth tokens, best-effort snapshot conflict detection, careful partial-failure recovery, schema validation, tests and responsive accessible UI. Do not claim atomic compare-and-swap, server-side role enforcement or tamper-proof audit. Start with a local + GitHub Pages OAuth/Sheets API integration spike against a copied workbook. Deliver GitHub Actions Pages deployment, Vite base-path/routing config, `.env.example` containing only public IDs, setup and backup instructions, tests and acceptance checklist. Implement phases incrementally, running lint, typecheck and tests after each.
