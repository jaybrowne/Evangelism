# Bible Study Contact Manager

A static React + TypeScript application foundation for GitHub Pages. Sign in to connect the dashboard and existing-contact editor to a backed-up synthetic Google Sheets test copy in local development. Sample contacts are available only by explicitly choosing demo mode; demo changes are discarded on reload. Production integration is not ready.

## Run locally

1. Install Node.js 24 and npm.
2. Copy `.env.example` to `.env.local`.
3. Run `npm install`.
4. Run `npm run dev`.

The app is currently configured with the GitHub project Pages base path `/Evangelism/`. Set `VITE_BASE_PATH=/` for a local root deployment or a user/custom-domain Pages site.

## Google integration prerequisites

Do not use the live workbook for initial testing. Before enabling direct Sheets access:

1. Make a separate test copy of the workbook with synthetic contact data. Keep the original workbook unchanged.
2. In Google Cloud Console, create/select a project and enable **Google Sheets API**.
3. Configure Google Auth Platform consent/branding and test users as needed.
4. Create an OAuth client with application type **Web application**. Add `http://localhost`, `http://localhost:5173`, and `https://jaybrowne.github.io` as authorized JavaScript origins. Origins contain no path: GitHub Pages repository paths are not part of an origin. This token-client flow does not need an authorized redirect URI.
5. Share the test copy with two authorized editor accounts. Keep an unshared account available for permission-denial testing.
6. Put only the OAuth client ID and test spreadsheet ID in `.env.local` as `VITE_GOOGLE_CLIENT_ID` and `VITE_GOOGLE_SPREADSHEET_ID`. These are public identifiers, not credentials. Never add a client secret, API key, user token, or service-account file to the app.
7. Verify sign-in, short-lived token behavior, read/write access, and the unshared-account failure against the copy before connecting any production data. The test file must be a native Google Sheet, not an Excel file.

### Run the local integration spike

Start Vite, open `http://localhost:5173/Evangelism/#/admin`, and sign in using a test editor account. Click **Test read** to read only the first row of `Prospect List 2026`. Then click **Create test tab and write one cell** to create a uniquely named `_IntegrationSpike_...` tab, write a synthetic marker to A1, and verify it by reading it back. The test does not write to existing tabs; remove the new tab manually when finished. If a write reports an error, inspect the test workbook for the named tab before retrying because the result may be ambiguous.

If port 5173 is occupied, start Vite with a free port, for example `npm run dev -- --host localhost --port 5174 --strictPort`, and add `http://localhost:5174` to the OAuth client's authorized JavaScript origins before signing in. Different ports are different origins; do not stop another application's server to free a port.

The spike works only on localhost in development mode, not on GitHub Pages. The token exists only in page memory; sign-out clears it and attempts to revoke it. Closing or reloading the page loses the token. Complete the separate two-editor, unshared-account, expiry, and GitHub Pages origin checks before enabling live integration.

### Connect the test dashboard and editor

After signing in, choose **View contacts**. If the sheet has not yet been set up with Contact IDs, use **Inspect Contact IDs** in Administration. If inspection succeeds, confirm that a separate backup exists and nobody else is changing or sorting the test sheet, then choose **Set up missing Contact IDs**. This checks column AL for existing data, formulas, merged cells, protections, notes, and validation; if the sheet ends at AK it adds column AL, then adds the header and UUIDs only if the checks pass. Empty formatted cells are allowed because the values-only write preserves formatting. Blank rows are not assigned IDs. Unnamed contacts are supported when a type and identifying contact details are present; other ambiguous rows, duplicate IDs, and ambiguous column contents block setup for manual review. If setup is interrupted, inspect the test sheet and use the inspector again before retrying.

Once IDs are verified, the dashboard and contact list read `Prospect List 2026`, and existing contacts can be edited. The app re-reads the ID and contact before saving, changes only modified cells, protects formula cells, and checks the result afterward. These checks are best effort: Sheets does not provide an atomic compare-and-swap, so concurrent sorting or edits can still cause lost updates. Stop other editors while setting up IDs and avoid simultaneous edits. Creation and soft-delete of live contacts are not implemented; they remain available only in demo mode.

The sheet may use different date formats. Existing dates are preserved; to change a date, enter `YYYY-MM-DD`. The dashboard's “new this month” count recognizes ISO and `M/D/YYYY` dates; other existing date formats are excluded from that metric.

Google Sheet sharing is the actual access-control boundary. Every person authorized to use the app must be trusted as a sheet editor. UI roles and app-owned logs cannot restrict a spreadsheet editor from accessing or changing the workbook directly.

## Data and safety notes

- The only contact worksheet in scope is `Prospect List 2026`; the app must not access the 2025, summary, or print-view tabs.
- The contacts table shows `Date Added` as Date entered and the recorded `Date of Visit Made` as Visit date. The sheet does not establish whether that visit is the most recent.
- The source contains 32 mapped fields. `Total Card Count` is formula-derived and must not be written as user data.
- Contact identity must use a stable Contact ID, not a row number or the legacy `Card_number` field.
- Contact removal is soft-delete by default. The source row is not physically deleted.
- The `Card_number`, `Few`, `why Contact`, and `Why Few` fields remain in Advanced / Legacy. `Few` is treated as a hot-contact boolean in the UI; unrecognized source values remain untouched unless changed. The `HTH` label remains unexpanded until its meaning is confirmed.
- The mock repository is in-memory and contains only synthetic examples. Google OAuth and existing-contact reads/edits are available only against the locally configured test sheet. Live contact creation and soft-delete, follow-ups, activity history, reports, and workflow-tab migration are not implemented yet.
- Direct Sheets API writes cannot provide an atomic transaction or guaranteed compare-and-swap. Conflict detection can only be best-effort.

## Validate and build

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

GitHub Actions deploys the `dist/` folder to GitHub Pages when changes are pushed to `main`.
