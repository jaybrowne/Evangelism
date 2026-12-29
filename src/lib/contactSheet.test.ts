import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONTACT_COLUMNS } from '../domain/sheetAdapters';
import { inspectContactIds, migrateContactIds, getLocatedContacts, updateSheetContact } from './contactSheet';
import { readRange, sheetsRequest } from './googleSpike';

vi.mock('./googleSpike', () => ({
  readRange: vi.fn(),
  sheetsRequest: vi.fn(),
}));

const id = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
let rows: string[][];

function row(): string[] {
  const result = Array.from({ length: 42 }, () => '');
  result[1] = 'Visitor';
  result[4] = 'Synthetic Contact';
  result[10] = '123 Main St';
  result[15] = '555-0100';
  result[21] = '2';
  return result;
}

function metadata(extra: object = {}) {
  return {
    sheets: [{
      properties: { sheetId: 7, title: 'Prospect List 2026', gridProperties: { columnCount: 52 } },
      data: [{ startColumn: 41, startRow: 0, rowData: [] }],
      ...extra,
    }],
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  rows = [Array.from({ length: 42 }, (_, index) => CONTACT_COLUMNS[index]?.header ?? ''), row()];
  vi.mocked(readRange).mockImplementation(async () => rows.map((item) => [item[41]]));
});

function setupRequests(other: (path: string, init?: RequestInit) => unknown | Promise<unknown>) {
  vi.mocked(sheetsRequest).mockImplementation(async (_token, path, init) => {
    if (path.includes('/values:batchGet?')) return {
      valueRanges: [
        { values: rows.map((item) => item.slice(0, 36)) },
        { values: rows.map((item) => [item[41]]) },
      ],
    };
    if (path.includes('?ranges=') && !path.includes('includeGridData')) return metadata();
    return other(path, init);
  });
}

describe('contact sheet safety', () => {
  it('refuses to migrate when the ID column overlaps a merged region', async () => {
    setupRequests(() => metadata({ merges: [{ startColumnIndex: 41, endColumnIndex: 42 }] }));
    await expect(migrateContactIds('token', 'id')).rejects.toThrow('merged');
    expect(vi.mocked(sheetsRequest).mock.calls.every(([, , init]) => !init?.method)).toBe(true);
  });

  it('refuses to assign IDs to ambiguous unnamed rows without a type', async () => {
    rows[1][4] = '';
    rows[1][1] = '';
    setupRequests(() => { throw new Error('Unexpected request'); });
    await expect(inspectContactIds('token', 'id')).rejects.toThrow('cannot be identified as a contact');
    expect(vi.mocked(sheetsRequest).mock.calls.every(([, , init]) => !init?.method)).toBe(true);
  });

  it('requires name, type, and address to identify a contact', async () => {
    rows[1][4] = '';
    rows[1][1] = 'New Mover';
    setupRequests(() => metadata());
    await expect(inspectContactIds('token', 'id')).rejects.toThrow('cannot be identified as a contact');
  });

  it('refuses a formula in the Contact ID column even if the displayed cell is blank', async () => {
    setupRequests(() => metadata());
    vi.mocked(readRange).mockResolvedValue([[''], ['=""']]);
    await expect(inspectContactIds('token', 'id')).rejects.toThrow('contains a formula');
  });

  it('refuses to write into a target ID cell with validation', async () => {
    setupRequests(() => metadata({
      data: [{ startColumn: 41, startRow: 0, rowData: [{}, { values: [{ dataValidation: { strict: true } }] }] }],
    }));
    await expect(migrateContactIds('token', 'id')).rejects.toThrow('validation');
    expect(vi.mocked(sheetsRequest).mock.calls.every(([, , init]) => !init?.method)).toBe(true);
  });

  it('allows empty formatted target cells without modifying their formatting', async () => {
    setupRequests(() => metadata({
      data: [{ startColumn: 41, startRow: 0, rowData: [{}, { values: [{ userEnteredFormat: { backgroundColor: {} } }] }] }],
    }));
    await expect(inspectContactIds('token', 'id')).resolves.toMatchObject({ contacts: 1, missing: 1 });
  });

  it('adds UUIDs only after inspection and verifies the resulting identity', async () => {
    setupRequests((_path, init) => {
      if (init?.method === 'POST') {
        const request = JSON.parse(String(init.body)) as { data: Array<{ range: string; values: string[][] }> };
        expect(request.data.map((entry) => entry.range)).toEqual([
          "'Prospect List 2026'!AP1",
          "'Prospect List 2026'!AP2",
        ]);
        rows[0][41] = request.data[0].values[0][0];
        rows[1][41] = request.data[1].values[0][0];
        return {};
      }
      return metadata();
    });

    const result = await migrateContactIds('token', 'id');
    expect(result).toEqual({ contacts: 1, missing: 0, headerExists: true, needsColumn: false });
    expect(rows[1][41]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('appends a missing AP column before assigning and verifying IDs', async () => {
      let columns = 41;
      vi.mocked(readRange).mockImplementation(async (_token, _id, range) =>
        range.endsWith('!A:AJ') ? rows.map((item) => item.slice(0, 36)) : rows.map((item) => [item[41]]));
      vi.mocked(sheetsRequest).mockImplementation(async (_token, path, init) => {
        if (path.includes('/values:batchGet?')) return {
          valueRanges: [
            { values: rows.map((item) => item.slice(0, 36)) },
            { values: rows.map((item) => [item[41]]) },
          ],
        };
        if (init?.method === 'POST' && path.endsWith(':batchUpdate') && !path.includes('/values')) {
          const request = JSON.parse(String(init.body)) as { requests: unknown[] };
          expect(request.requests).toEqual([{ appendDimension: { sheetId: 7, dimension: 'COLUMNS', length: 1 } }]);
          columns = 42;
          return {};
        }
        if (init?.method === 'POST' && path.includes('/values:batchUpdate')) {
          const request = JSON.parse(String(init.body)) as { data: Array<{ values: string[][] }> };
          rows[0][41] = request.data[0].values[0][0];
          rows[1][41] = request.data[1].values[0][0];
          return {};
        }
        return metadata({ properties: { sheetId: 7, title: 'Prospect List 2026', gridProperties: { columnCount: columns } } });
      });

      expect(await inspectContactIds('token', 'id')).toMatchObject({ needsColumn: true, missing: 1 });
      expect(await migrateContactIds('token', 'id')).toEqual({ contacts: 1, missing: 0, headerExists: true, needsColumn: false });
  });

  it('rejects a stale edit without writing', async () => {
    rows[0][41] = 'Contact ID';
    rows[1][41] = id;
    setupRequests(() => { throw new Error('Unexpected request'); });
    const [existing] = await getLocatedContacts('token', 'id');
    rows[1][15] = 'changed elsewhere';
    await expect(updateSheetContact('token', 'id', id, { phone: 'new phone' }, existing.record))
      .rejects.toThrow('changed since you opened');
    expect(vi.mocked(sheetsRequest).mock.calls.every(([, , init]) => !init?.method)).toBe(true);
  });

  it('patches only the changed field and leaves the total formula untouched', async () => {
    rows[0][41] = 'Contact ID';
    rows[1][41] = id;
    setupRequests(() => { throw new Error('Unexpected request'); });
    const [existing] = await getLocatedContacts('token', 'id');
    setupRequests((path, init) => {
      if (path.includes('valueRenderOption=FORMULA')) return { values: [rows[1].slice(0, 36)] };
      if (path.includes('valueRenderOption=UNFORMATTED_VALUE')) return { values: [rows[1].slice(0, 36)] };
      if (init?.method === 'POST') {
        const request = JSON.parse(String(init.body)) as { valueInputOption: string; data: Array<{ range: string; values: string[][] }> };
        expect(request.valueInputOption).toBe('RAW');
        expect(request.data).toEqual([{ range: "'Prospect List 2026'!P2", values: [['555-0101']] }]);
        rows[1][15] = '555-0101';
        return {};
      }
      throw new Error('Unexpected request');
    });

    const updated = await updateSheetContact('token', 'id', id, { phone: '555-0101' }, existing.record);
    expect(updated.phone).toBe('555-0101');
    expect(updated.totalCardCount).toBe('2');
  });

  it('rejects attempts to replace the formula-derived total', async () => {
    rows[0][41] = 'Contact ID';
    rows[1][41] = id;
    setupRequests(() => { throw new Error('Unexpected request'); });
    const [existing] = await getLocatedContacts('token', 'id');
    await expect(updateSheetContact('token', 'id', id, { totalCardCount: '99' }, existing.record))
      .rejects.toThrow('formula-derived');
    expect(vi.mocked(sheetsRequest).mock.calls.every(([, , init]) => !init?.method)).toBe(true);
  });

  it('rejects removing the only identifying detail from a contact', async () => {
    rows[0][41] = 'Contact ID';
    rows[1][41] = id;
    rows[1][15] = '';
    setupRequests(() => { throw new Error('Unexpected request'); });
    const [existing] = await getLocatedContacts('token', 'id');
    await expect(updateSheetContact('token', 'id', id, { name: '' }, existing.record))
      .rejects.toThrow('must have a Type and contact details');
  });

  it.each([
    { format: 'DATE', expected: 46082 },
    { format: undefined, expected: '2026-03-01' },
  ])('writes a changed date safely for $format formatting', async ({ format, expected }) => {
    rows[0][41] = 'Contact ID';
    rows[1][41] = id;
    setupRequests(() => { throw new Error('Unexpected request'); });
    const [existing] = await getLocatedContacts('token', 'id');
    setupRequests((path, init) => {
      if (path.includes('valueRenderOption=FORMULA')) return { values: [rows[1].slice(0, 36)] };
      if (path.includes('valueRenderOption=UNFORMATTED_VALUE')) {
        const values: Array<string | number> = rows[1].slice(0, 36);
        values[0] = expected;
        return { values: [values] };
      }
      if (path.includes('includeGridData=true')) return {
        sheets: [{ data: [{ rowData: [{ values: [{ effectiveFormat: { numberFormat: { type: format } } }] }] }] }],
      };
      if (init?.method === 'POST') {
        const request = JSON.parse(String(init.body)) as { data: Array<{ values: Array<Array<string | number>> }> };
        expect(request.data[0].values[0][0]).toBe(expected);
        rows[1][0] = format ? '3/1/2026' : '2026-03-01';
        return {};
      }
      throw new Error('Unexpected request');
    });

    await expect(updateSheetContact('token', 'id', id, { dateAdded: '2026-03-01' }, existing.record))
      .resolves.toMatchObject({ dateAdded: format ? '3/1/2026' : '2026-03-01' });
  });
});
