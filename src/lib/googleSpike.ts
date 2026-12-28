import { z } from 'zod';

export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
export const OPENID_SCOPE = 'openid';
export const EMAIL_SCOPE = 'https://www.googleapis.com/auth/userinfo.email';
const requestedScopes = [SHEETS_SCOPE, OPENID_SCOPE, EMAIL_SCOPE] as const;

type TokenResponse = {
  access_token: string;
  expires_in: number;
  scope: string;
  error?: string;
};

type GoogleOAuth = {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback: (error: { type: string }) => void;
  }) => { requestAccessToken: (options: { prompt: string }) => void };
  hasGrantedAllScopes: (response: TokenResponse, ...scopes: string[]) => boolean;
  revoke: (token: string, callback: (response: { successful: boolean }) => void) => void;
};

declare global {
  interface Window {
    google?: { accounts: { oauth2: GoogleOAuth } };
  }
}

let loadingIdentity: Promise<GoogleOAuth> | undefined;

export function loadGoogleIdentity(): Promise<GoogleOAuth> {
  if (window.google?.accounts.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  if (loadingIdentity) return loadingIdentity;

  loadingIdentity = new Promise<GoogleOAuth>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      if (window.google?.accounts.oauth2) {
        resolve(window.google.accounts.oauth2);
      } else {
        script.remove();
        reject(new Error('Google Identity Services did not initialize. Reload and try again.'));
      }
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load Google Identity Services. Check your connection and try again.'));
    };
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loadingIdentity = undefined;
    throw error;
  });
  return loadingIdentity;
}

export function requestGoogleToken(oauth: GoogleOAuth, clientId: string): Promise<TokenResponse> {
  return new Promise((resolve, reject) => {
    const client = oauth.initTokenClient({
      client_id: clientId,
      scope: requestedScopes.join(' '),
      callback: (response) => {
        if (response.error || !response.access_token || !oauth.hasGrantedAllScopes(response, ...requestedScopes)) {
          reject(new Error('Google Sheets and email authorization are required. Please try again.'));
        } else if (!Number.isFinite(response.expires_in) || response.expires_in <= 0) {
          reject(new Error('Google returned an invalid token expiry. Please try again.'));
        } else {
          resolve(response);
        }
      },
      error_callback: ({ type }) => {
        reject(new Error(type === 'popup_closed'
          ? 'Google sign-in was closed before authorization.'
          : 'Google sign-in could not be completed. Check pop-up settings and try again.'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

export type GoogleIdentity = { subject: string; email: string };

export async function readGoogleIdentity(token: string): Promise<GoogleIdentity> {
  let response: Response;
  try {
    response = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error('Could not reach Google to identify the signed-in account. Check your connection.');
  }
  if (!response.ok) {
    if (response.status === 401) throw new Error('Google authorization expired. Sign in again.');
    throw new Error(`Google could not identify the signed-in account (HTTP ${response.status}). Sign in again.`);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error('Google returned an invalid account response. Sign in again.');
  }
  const parsed = z.object({
    sub: z.string().min(1),
    email: z.email(),
    email_verified: z.literal(true),
  }).safeParse(body);
  if (!parsed.success) throw new Error('Google did not provide a verified email address. Sign in with a verified account.');
  return { subject: parsed.data.sub, email: parsed.data.email.trim().toLowerCase() };
}

export function revokeGoogleToken(oauth: GoogleOAuth, token: string): Promise<void> {
  return new Promise((resolve, reject) => {
    oauth.revoke(token, ({ successful }) => {
      if (successful) resolve();
      else reject(new Error('Local sign-out succeeded, but Google could not revoke access. Revoke it from your Google Account permissions.'));
    });
  });
}

const valueResponseSchema = z.object({
  values: z.array(z.array(z.union([z.string(), z.number(), z.boolean()]))).optional(),
});

export class SheetsSpikeError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'SheetsSpikeError';
  }
}

export async function sheetsRequest(token: string, path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new SheetsSpikeError('Could not reach Google Sheets. Check your connection.');
  }
  if (!response.ok) {
    if (response.status === 401) throw new SheetsSpikeError('Google authorization expired. Sign in again.', 401);
    if (response.status === 403) throw new SheetsSpikeError('Google denied access. Check the Sheets API, consent, and sharing permissions.', 403);
    if (response.status === 404) throw new SheetsSpikeError('The test spreadsheet was not found. Check the spreadsheet ID.', 404);
    if (response.status === 429 || response.status >= 500) throw new SheetsSpikeError(`Google Sheets is temporarily unavailable (HTTP ${response.status}). Try again later.`, response.status);
    if (response.status === 400) {
      const body: unknown = await response.json().catch(() => undefined);
      const error = z.object({
        error: z.object({ status: z.string().optional(), message: z.string().optional() }),
      }).safeParse(body);
      if (error.success && error.data.error.status === 'FAILED_PRECONDITION'
        && error.data.error.message?.includes('Office file')) {
        throw new SheetsSpikeError('This is an Excel/Office file. Open the test copy in Google Sheets and choose File → Save as Google Sheets, then configure the new spreadsheet ID.', 400);
      }
    }
    throw new SheetsSpikeError(`Google Sheets rejected the request (HTTP ${response.status}). Check the test spreadsheet and try again.`, response.status);
  }
  try {
    return await response.json() as unknown;
  } catch {
    throw new SheetsSpikeError('Google Sheets returned an invalid response.');
  }
}

export async function readRange(token: string, spreadsheetId: string, range: string, renderOption?: 'FORMULA'): Promise<string[][]> {
  const result = await sheetsRequest(
    token,
    `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}${renderOption ? `?valueRenderOption=${renderOption}` : ''}`,
  );
  const parsed = valueResponseSchema.safeParse(result);
  if (!parsed.success) throw new SheetsSpikeError('Google Sheets returned an unexpected values response.');
  return (parsed.data.values ?? []).map((row) => row.map(String));
}

export async function read2026Header(token: string, spreadsheetId: string): Promise<string[]> {
  const rows = await readRange(token, spreadsheetId, "'Prospect List 2026'!A1:AF1");
  return rows[0] ?? [];
}

export async function createAndVerifyTestCell(token: string, spreadsheetId: string): Promise<string> {
  const title = `_IntegrationSpike_${crypto.randomUUID().replaceAll('-', '')}`;
  const sheetId = crypto.getRandomValues(new Uint32Array(1))[0] % 2_147_483_647 + 1;
  const marker = `Integration test ${crypto.randomUUID()}`;
  try {
    await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          { addSheet: { properties: { sheetId, title } } },
          {
            updateCells: {
              start: { sheetId, rowIndex: 0, columnIndex: 0 },
              rows: [{ values: [{ userEnteredValue: { stringValue: marker } }] }],
              fields: 'userEnteredValue',
            },
          },
        ],
      }),
    });
    const values = await readRange(token, spreadsheetId, `'${title}'!A1`);
    if (values[0]?.[0] !== marker) throw new SheetsSpikeError('The test cell did not match when read back.');
    return title;
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unexpected error.';
    throw new SheetsSpikeError(
      `${reason} The test tab "${title}" may have been created; inspect the test workbook before retrying.`,
      error instanceof SheetsSpikeError ? error.status : undefined,
    );
  }
}
