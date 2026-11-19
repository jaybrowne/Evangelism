import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAndVerifyTestCell, read2026Header, SheetsSpikeError } from './googleSpike';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('local Sheets integration spike', () => {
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
