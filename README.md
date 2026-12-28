# Bible Study Contact Manager

A local React and TypeScript app for contacts, follow-ups, card visits, and reports. The app starts with an empty dataset and does not connect to Google Sheets.

## Run locally

1. Install Node.js 24 and npm.
2. Run `npm install`.
3. Run `npm run dev` and open the local address displayed in the terminal.

Keep the local server running while using the app. It listens on the loopback interface by default. Do not expose it to a network or use a public deployment: it has no authentication and the data can contain private information. The JSON API is supplied by the local Vite server, so opening the built files directly or hosting them as a static site will not provide persistence. `npm run build` followed by `npm run preview` also runs the local API.

## Data and backups

The first successful change creates `data/outreach.json` in the project directory. It contains a version, revision, and arrays for contacts, tasks, activities, volunteers, card workflows, and audit entries. Audit entries record changed field names, not prior field values, and are not tamper-proof. Contact and workflow IDs are stable UUIDs. The file is ignored by Git; do not commit or publish it. No sample contacts or Google Sheets data are imported.

Back up this file regularly to a secure location. To restore a backup, stop all app servers, replace the file with the backup, and restart the app. The app reports invalid or unsupported files rather than replacing them with empty data. Changes are saved using a temporary file and revision checks; a conflicting save must be refreshed and retried. A lock file may remain after an interrupted save. If saves report a persistent lock, first stop **all** app servers and verify no save is in progress, then remove `data/outreach.json.lock` and restart. Do not edit the file while the app is running.

Data is not encrypted by the app. Protect the computer and backups, and remember that printed or exported card lists contain private contact information.

## Using the app

Contacts can be created, edited, and hidden. Hiding is a soft delete; it does not physically remove the record. Names may be blank, and a separate UUID identifies each contact. The legacy `Card_number`, `Few`, `why Contact`, and `Why Few` fields remain available; `HTH` remains unexpanded. The total card count is calculated from the weekly and additional counts on save; if all counts are blank or any is invalid, the total is blank.

Use the volunteer directory to add people who can be assigned tasks and visits. Email is optional. There is no sign-in: workflow actions are recorded as the local device, not as an individual, and the directory is not an access-control mechanism.

Follow-ups can be assigned and completed with an optional note and next task. A card visit waits until cards are marked complete; a prior visit can instead be explicitly confirmed. Once the cards and visit are complete, start a new card cycle to retain the previous activity. A recorded visit date alone does not establish that the visit is complete.

Reports are a snapshot of visible contacts and linked tasks. Card totals exclude blank or invalid values; visit-date counts are contacts with a recorded date, not total visit events. Completed visit tasks may include confirmations of earlier visits. No automatic messages or reminders are sent.

## Validate and build

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

The storage interface is separate from the contact and workflow operations so another persistence implementation can be added later. The local file is the only active data source.
