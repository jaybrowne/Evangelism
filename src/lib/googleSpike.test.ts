import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAndVerifyTestCell, EMAIL_SCOPE, OPENID_SCOPE, read2026Header, readGoogleIdentity, requestGoogleToken, SHEETS_SCOPE, SheetsSpikeError } from './googleSpike';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('local Sheets integration spike', () => {
  it('requires Sheets, OpenID and email permission when requesting a token', async () => {
    let scopes = '';
    const oauth: Parameters<typeof requestGoogleToken>[0] = {
      initTokenClient: (config) => {
        scopes = config.scope;
        return { requestAccessToken: () => config.callback({ access_token: 'token', expires_in: 300, scope: scopes }) };
      },
      hasGrantedAllScopes: vi.fn().mockReturnValue(true),
      revoke: vi.fn(),
    };
    await requestGoogleToken(oauth, 'client');
    expect(scopes.split(' ')).toEqual([SHEETS_SCOPE, OPENID_SCOPE, EMAIL_SCOPE]);
    expect(oauth.hasGrantedAllScopes).toHaveBeenCalledWith(expect.anything(), SHEETS_SCOPE, OPENID_SCOPE, EMAIL_SCOPE);
  });

  it('uses only a verified Google email from the authorized account', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ sub: 'account-1', email: 'Person@Example.com', email_verified: true }),
      { status: 200 },
    ));
    vi.stubGlobal('fetch', fetchMock);
    expect(await readGoogleIdentity('token')).toEqual({ subject: 'account-1', email: 'person@example.com' });
    expect(fetchMock).toHaveBeenCalledWith('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer token' },
    });
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      sub: 'account-1', email: 'person@example.com', email_verified: false,
    }), { status: 200 }));
    await expect(readGoogleIdentity('token')).rejects.toThrow('verified email');
  });

  it('does not continue when Google rejects the account lookup or the email permission', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })));
    await expect(readGoogleIdentity('token')).rejects.toThrow('expired');
    const oauth: Parameters<typeof requestGoogleToken>[0] = {
      initTokenClient: (config) => ({
        requestAccessToken: () => config.callback({ access_token: 'token', expires_in: 300, scope: SHEETS_SCOPE }),
      }),
      hasGrantedAllScopes: vi.fn().mockReturnValue(false),
      revoke: vi.fn(),
    };
    await expect(requestGoogleToken(oauth, 'client')).rejects.toThrow('Sheets and email authorization are required');
  });

  it('reads only the 2026 header using the bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ values: [['Date Added', 'Type']] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);

    expect(await read2026Header('token', 'sheet-id')).toEqual(['Date Added', 'Type']);
    const [url, options] = fetchMock.mock.calls[0];
    expect(decodeURIComponent(url)).toContain("'Prospect List 2026'!A1:AF1");
    expect(options.headers.Authorization).toBe('Bearer token');
  });

  it('creates a new test tab, writes only its first cell and verifies the marker', async () => {
    let requestBody: {
      requests: Array<{
        addSheet?: { properties: { title: string; sheetId: number } };
        updateCells?: {
          start: { sheetId: number; rowIndex: number; columnIndex: number };
          rows: Array<{ values: Array<{ userEnteredValue: { stringValue: string } }> }>;
        };
      }>;
    };
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        requestBody = JSON.parse(String(init.body));
        return new Response('{}', { status: 200 });
      }
      const marker = requestBody.requests[1].updateCells!.rows[0].values[0].userEnteredValue.stringValue;
      return new Response(JSON.stringify({ values: [[marker]] }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const title = await createAndVerifyTestCell('token', 'sheet-id');
    expect(title).toMatch(/^_IntegrationSpike_[0-9a-f]{32}$/);
    expect(requestBody!.requests).toHaveLength(2);
    expect(requestBody!.requests[0].addSheet!.properties.title).toBe(title);
    expect(requestBody!.requests[1].updateCells!.start).toEqual({
      sheetId: requestBody!.requests[0].addSheet!.properties.sheetId,
      rowIndex: 0,
      columnIndex: 0,
    });
    expect(decodeURIComponent(fetchMock.mock.calls[1][0])).toContain(`'${title}'!A1`);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry ambiguous writes and tells the user to inspect the test tab', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network error'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(createAndVerifyTestCell('token', 'sheet-id')).rejects.toThrow(/may have been created/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports a permission failure without returning contact data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 403 })));

    await expect(read2026Header('token', 'sheet-id')).rejects.toMatchObject({
      name: 'SheetsSpikeError',
      status: 403,
      message: expect.stringContaining('denied access'),
    } satisfies Partial<SheetsSpikeError>);
  });

  it('explains when a workbook must be converted to a Google Sheet', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { status: 'FAILED_PRECONDITION', message: 'The document must not be an Office file.' },
    }), { status: 400 })));

    await expect(read2026Header('token', 'sheet-id')).rejects.toThrow('Save as Google Sheets');
  });
});
