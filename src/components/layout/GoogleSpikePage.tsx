import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CONTACT_COLUMN_COUNT, contactHeadersMatch } from '../../domain/sheetAdapters';
import { inspectContactIds, migrateContactIds, type IdentityInspection } from '../../lib/contactSheet';
import { useSheetSession } from '../../hooks/sheetSession';
import {
  createAndVerifyTestCell,
  loadGoogleIdentity,
  read2026Header,
  readGoogleIdentity,
  requestGoogleToken,
  revokeGoogleToken,
} from '../../lib/googleSpike';

type GoogleOAuth = Awaited<ReturnType<typeof loadGoogleIdentity>>;
const clientId: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const spreadsheetId: string | undefined = import.meta.env.VITE_GOOGLE_SPREADSHEET_ID;
const localOnly = import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(window.location.hostname);

export function GoogleSpikePage() {
  const { session, mode, connect, disconnect } = useSheetSession();
  const queryClient = useQueryClient();
  const [oauth, setOauth] = useState<GoogleOAuth>();
  const [busy, setBusy] = useState(false);
  const [readPassed, setReadPassed] = useState(false);
  const [inspection, setInspection] = useState<IdentityInspection>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!localOnly || !clientId || !spreadsheetId) return;
    let active = true;
    loadGoogleIdentity().then((identity) => {
      if (active) setOauth(identity);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Could not load Google sign-in.');
    });
    return () => { active = false; };
  }, []);

  async function signIn() {
    if (!oauth || !clientId) return;
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const response = await requestGoogleToken(oauth, clientId);
      const expiresAt = Date.now() + response.expires_in * 1000;
      const identity = await readGoogleIdentity(response.access_token);
      if (expiresAt <= Date.now()) throw new Error('Google authorization expired. Sign in again.');
      connect({ token: response.access_token, expiresAt, identity });
      setReadPassed(false);
      setInspection(undefined);
      setMessage('Google authorization granted. Open Contacts to view the test sheet. If Contact IDs are missing, use Inspect Contact IDs.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  async function readHeader() {
    if (!session || !spreadsheetId) return;
    setBusy(true);
    setError('');
    setMessage('');
    setReadPassed(false);
    try {
      const headers = await read2026Header(session.token, spreadsheetId);
      setReadPassed(true);
      setMessage(contactHeadersMatch(headers)
        ? `Read succeeded. All ${CONTACT_COLUMN_COUNT} header positions match the draft adapter.`
        : `Read succeeded, but the header row does not match the draft adapter (${headers.length} populated cells). No schema changes were made.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not read the test spreadsheet.');
    } finally {
      setBusy(false);
    }
  }

  async function writeTest() {
    if (!session || !spreadsheetId) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const title = await createAndVerifyTestCell(session.token, spreadsheetId);
      setMessage(`Write and read-back succeeded. Test tab "${title}" remains in the copied workbook; you can remove it manually.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Test write failed. Inspect the workbook before retrying.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const token = session?.token;
    disconnect();
    setReadPassed(false);
    setInspection(undefined);
    setError('');
    setMessage('Signed out locally.');
    if (!oauth || !token) return;
    setBusy(true);
    try {
      await revokeGoogleToken(oauth, token);
      setMessage('Signed out and Google access revoked.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not revoke Google access.');
    } finally {
      setBusy(false);
    }
  }

  async function inspect() {
    if (!session || !spreadsheetId) return;
    setBusy(true);
    setError('');
    setMessage('');
    setInspection(undefined);
    try {
      const result = await inspectContactIds(session.token, spreadsheetId);
      setInspection(result);
      setMessage(`Inspection complete: ${result.contacts} contacts, ${result.missing} missing IDs. ${result.headerExists ? 'The Contact ID header exists.' : result.needsColumn ? 'Column AL must be added to the test sheet.' : 'Column AL is available for Contact IDs.'}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not inspect Contact IDs.');
    } finally {
      setBusy(false);
    }
  }

  async function migrate() {
    if (!session || !spreadsheetId || !inspection) return;
    if (!window.confirm(`Confirm you backed up the synthetic test workbook and other editors are not changing or sorting it. ${inspection.needsColumn ? 'A new column AL will be added. ' : ''}Add Contact IDs to the test copy?`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await migrateContactIds(session.token, spreadsheetId);
      setInspection(result);
      await queryClient.invalidateQueries();
      setMessage(`Contact IDs verified for ${result.contacts} contacts. The test dashboard and contact editor can now be used.`);
    } catch (reason) {
      setInspection(undefined);
      setError(reason instanceof Error ? reason.message : 'Contact ID setup failed. Inspect the workbook before retrying.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION / LOCAL TEST</p>
          <h1>Google Sheets test connection</h1>
          <p className="page-subtitle">Connect only the backed-up synthetic workbook during this phase.</p>
        </div>
      </div>
      <div className="form-section">
        <h2>Test the copied workbook</h2>
        <p>Sign in with your test editor account, then read the first row of the 2026 sheet. The write test creates a new, uniquely named <code>_IntegrationSpike_</code> tab and writes one synthetic cell. It does not modify existing tabs; the new tab remains until manually removed.</p>
        <p>Sign-in requests permission to read your verified Google email as well as access Sheets. Tokens stay in memory and are lost on reload. After signing in and setting up Contact IDs, the dashboard and contact screens use the test sheet.</p>
        <p>Before ID setup, back up the test workbook and stop other editors from changing or sorting it. Sheets has no atomic concurrency protection; a small race risk remains even after checks.</p>
        {!localOnly && <p className="form-error" role="alert">This spike is available only in the local development server; it is disabled in published builds.</p>}
        {localOnly && (!clientId || !spreadsheetId) && <p className="form-error" role="alert">Set the public client ID and test spreadsheet ID in .env.local, then restart Vite.</p>}
        {message && <p role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {mode === 'expired' && <p className="form-error" role="alert">Google authorization expired. Sign in again.</p>}
        <div className="spike-actions">
          {!session ? (
            <button type="button" className="button button-primary" disabled={!localOnly || !oauth || !clientId || !spreadsheetId || busy} onClick={() => void signIn()}>Sign in with Google</button>
          ) : (
            <>
              <Link className="button button-primary" to="/contacts">View contacts</Link>
              <button type="button" className="button button-primary" disabled={busy} onClick={() => void readHeader()}>Test read</button>
              <button type="button" className="button button-secondary" disabled={busy || !readPassed} onClick={() => void writeTest()}>Create test tab and write one cell</button>
              <button type="button" className="button button-secondary" disabled={busy} onClick={() => void inspect()}>Inspect Contact IDs</button>
              <button type="button" className="button button-secondary" disabled={busy || !inspection || (inspection.headerExists && inspection.missing === 0)} onClick={() => void migrate()}>Set up missing Contact IDs</button>
              <button type="button" className="button button-secondary" disabled={busy} onClick={() => void signOut()}>Sign out</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
