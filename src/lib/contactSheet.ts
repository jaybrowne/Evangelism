import { z } from 'zod';
import { CONTACT_COLUMNS, contactHeadersMatch, sheetRowToContact } from '../domain/sheetAdapters';
import type { Contact, ContactPatch, ContactRecord } from '../domain/contact';
import { readRange, sheetsRequest } from './googleSpike';

const SHEET = "'Prospect List 2026'";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const cellSchema = z.object({
  userEnteredValue: z.unknown().optional(),
  note: z.string().optional(),
  dataValidation: z.unknown().optional(),
  userEnteredFormat: z.unknown().optional(),
});
const rangeSchema = z.object({
  startColumnIndex: z.number().optional(),
  endColumnIndex: z.number().optional(),
});
const metadataSchema = z.object({
  sheets: z.array(z.object({
    properties: z.object({ sheetId: z.number(), title: z.literal('Prospect List 2026'), gridProperties: z.object({ columnCount: z.number() }) }),
    merges: z.array(rangeSchema).optional(),
    protectedRanges: z.array(z.object({ range: rangeSchema.optional(), warningOnly: z.boolean().optional() })).optional(),
    data: z.array(z.object({
      startColumn: z.number().optional(),
      startRow: z.number().optional(),
      rowData: z.array(z.object({ values: z.array(cellSchema).optional() })).optional(),
    })).optional(),
  })).length(1),
});

export type LocatedContact = { rowNumber: number; record: ContactRecord; snapshot: string[] };
type SheetState = { rows: string[][]; contacts: LocatedContact[]; header: string; sheetId: number; columnCount: number };

function isContactRow(row: readonly string[]): boolean {
  // Name and address are now required. Type also required.
  const hasName = Boolean(row[4]?.trim());
  const hasType = Boolean(row[1]?.trim());
  const hasAddress = Boolean(row[10]?.trim());
  return hasName && hasType && hasAddress;
}

function populatedWithoutName(row: readonly string[]): boolean {
  return !isContactRow(row) && row.slice(0, 32).some((value, index) => index !== 17 && value.trim() !== '');
}

function normalizeRow(row: readonly string[]): string[] {
  return Array.from({ length: 38 }, (_, index) => row[index] ?? '');
}

async function loadSheet(token: string, spreadsheetId: string): Promise<SheetState> {
  const layoutParams = new URLSearchParams({
    ranges: SHEET,
    fields: 'sheets(properties(sheetId,title,gridProperties(columnCount)),merges,protectedRanges(range,warningOnly))',
  });
  const layoutResult = await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}?${layoutParams}`);
  const layout = metadataSchema.safeParse(layoutResult);
  if (!layout.success) throw new Error('Could not inspect the 2026 sheet layout safely.');
  const sheet = layout.data.sheets[0];
  const { sheetId, gridProperties: { columnCount } } = sheet.properties;
  if (columnCount < 37) throw new Error('The 2026 sheet has fewer than 37 columns. Coordinator review is required.');
  if (sheet.merges?.some(overlapsAL)) throw new Error('Column AL intersects a merged cell. No changes were made.');
  if (sheet.protectedRanges?.some((item) => !item.range || overlapsAL(item.range))) {
    throw new Error('Column AL intersects a protected range. No changes were made.');
  }
  let contactValues: Array<Array<string | number | boolean>>;
  let idValues: Array<Array<string | number | boolean>> = [];
  let idFormulas: string[][] = [];
  if (columnCount === 37) {
    contactValues = await readRange(token, spreadsheetId, `${SHEET}!A:AF`);
  } else {
    const params = new URLSearchParams();
    params.append('ranges', `${SHEET}!A:AF`);
    params.append('ranges', `${SHEET}!AL:AL`);
    const [valuesResult, formulas] = await Promise.all([
      sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}/values:batchGet?${params}`),
      readRange(token, spreadsheetId, `${SHEET}!AL:AL`, 'FORMULA'),
    ]);
    const parsed = z.object({
      valueRanges: z.array(z.object({
        values: z.array(z.array(z.union([z.string(), z.number(), z.boolean()]))).optional(),
      })).length(2),
    }).safeParse(valuesResult);
    if (!parsed.success) throw new Error('Could not read the 2026 sheet data safely.');
    contactValues = parsed.data.valueRanges[0].values ?? [];
    idValues = parsed.data.valueRanges[1].values ?? [];
    idFormulas = formulas;
  }
  const rows = Array.from({ length: Math.max(contactValues.length, idValues.length, idFormulas.length) }, (_, index) => {
    const row = normalizeRow((contactValues[index] ?? []).map(String));
    row[37] = idValues[index]?.[0] === undefined ? '' : String(idValues[index][0]);
    if ((idFormulas[index]?.[0] ?? '') !== row[37]) {
      throw new Error('Column AL contains a formula or changed while being read. No changes were made.');
    }
    return row;
  });
  if (!rows.length || !contactHeadersMatch(rows[0])) {
    throw new Error('The 2026 sheet headers do not match the expected schema. No changes were made.');
  }
  const header = rows[0][37];
  if (header !== '' && header !== 'Contact ID') {
    throw new Error('Column AL is already in use. No changes were made; coordinator review is required.');
  }
  const seen = new Set<string>();
  const contacts: LocatedContact[] = [];
  for (const [index, row] of rows.entries()) {
    if (index === 0) continue;
    if (populatedWithoutName(row)) {
      throw new Error(`Row ${index + 1} has data but cannot be identified as a contact. Review its Type and contact details before using the app.`);
    }
    const id = row[37];
    if (!isContactRow(row)) {
      if (id) throw new Error(`Row ${index + 1} has a Contact ID but no identifiable contact. Coordinator repair is required.`);
      continue;
    }
    if (id && (!UUID.test(id) || seen.has(id.toLowerCase()))) {
      throw new Error('Invalid or duplicate Contact IDs were found. Coordinator repair is required.');
    }
    if (id) seen.add(id.toLowerCase());
    contacts.push({
      rowNumber: index + 1,
      record: { ...sheetRowToContact(row), id, deletedAt: null },
      snapshot: row,
    });
  }
  if (!header && contacts.some(({ record }) => record.id)) {
    throw new Error('Column AL contains values but has no Contact ID header. No changes were made.');
  }
  return { rows, contacts, header, sheetId, columnCount };
}

function overlapsAL(range: z.infer<typeof rangeSchema>): boolean {
  return (range.startColumnIndex ?? 0) <= 37 && (range.endColumnIndex ?? Number.POSITIVE_INFINITY) > 37;
}

async function verifyColumnSafety(token: string, spreadsheetId: string, state: SheetState): Promise<void> {
  if (state.columnCount === 37) return;
  const params = new URLSearchParams({
    ranges: `${SHEET}!AL:AL`,
    includeGridData: 'true',
    fields: 'sheets(properties(sheetId,title,gridProperties(columnCount)),merges,protectedRanges(range,warningOnly),data(startColumn,startRow,rowData(values(userEnteredValue,userEnteredFormat,note,dataValidation))))',
  });
  const result = await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}?${params}`);
  const parsed = metadataSchema.safeParse(result);
  if (!parsed.success) throw new Error('Could not inspect the 2026 sheet layout safely. No changes were made.');
  const sheet = parsed.data.sheets[0];
  if (sheet.properties.gridProperties.columnCount < 38) throw new Error('Column AL is outside the sheet grid. Coordinator review is required.');
  if (sheet.merges?.some(overlapsAL)) throw new Error('Column AL intersects a merged cell. No changes were made.');
  if (sheet.protectedRanges?.some((item) => !item.range || overlapsAL(item.range))) {
    throw new Error('Column AL intersects a protected range. No changes were made.');
  }
  const targets = new Set(state.contacts.filter(({ record }) => !record.id).map(({ rowNumber }) => rowNumber - 1));
  if (!state.header) targets.add(0);
  const used = sheet.data?.some((grid) => grid.rowData?.some((row, index) =>
    targets.has((grid.startRow ?? 0) + index) && row.values?.some((cell) =>
      cell.userEnteredValue !== undefined || cell.note !== undefined
      || cell.dataValidation !== undefined)));
  if (used) throw new Error('A target cell in column AL contains data, notes, or validation. ID values were not written.');
}

export type IdentityInspection = { contacts: number; missing: number; headerExists: boolean; needsColumn: boolean };

export async function inspectContactIds(token: string, spreadsheetId: string): Promise<IdentityInspection> {
  const state = await loadSheet(token, spreadsheetId);
  await verifyColumnSafety(token, spreadsheetId, state);
  return {
    contacts: state.contacts.length,
    missing: state.contacts.filter(({ record }) => !record.id).length,
    headerExists: state.header === 'Contact ID',
    needsColumn: state.columnCount === 37,
  };
}

export async function migrateContactIds(token: string, spreadsheetId: string): Promise<IdentityInspection> {
  const state = await loadSheet(token, spreadsheetId);
  await verifyColumnSafety(token, spreadsheetId, state);
  const data: Array<{ range: string; values: string[][] }> = [];
  const assigned = new Map<number, string>();
  if (!state.header) data.push({ range: `${SHEET}!AL1`, values: [['Contact ID']] });
  for (const contact of state.contacts) {
    if (!contact.record.id) {
      const id = crypto.randomUUID();
      assigned.set(contact.rowNumber, id);
      data.push({ range: `${SHEET}!AL${contact.rowNumber}`, values: [[id]] });
    }
  }
  if (!data.length) return inspectContactIds(token, spreadsheetId);
  const latest = await loadSheet(token, spreadsheetId);
  if (state.sheetId !== latest.sheetId || state.columnCount !== latest.columnCount
    || JSON.stringify(state.rows) !== JSON.stringify(latest.rows)) {
    throw new Error('The 2026 sheet changed during inspection. No IDs were written; refresh and inspect again.');
  }
  await verifyColumnSafety(token, spreadsheetId, latest);
  if (state.columnCount === 37) {
    try {
      await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
        method: 'POST',
        body: JSON.stringify({ requests: [{ appendDimension: { sheetId: state.sheetId, dimension: 'COLUMNS', length: 1 } }] }),
      });
    } catch (reason) {
      throw new Error(`${reason instanceof Error ? reason.message : 'Column setup failed.'} The new column may have been added; inspect the sheet before retrying.`);
    }
    try {
      const expanded = await loadSheet(token, spreadsheetId);
      if (expanded.sheetId !== state.sheetId || expanded.columnCount !== 38 || JSON.stringify(expanded.rows) !== JSON.stringify(state.rows)) {
        throw new Error('The sheet changed while adding column AL.');
      }
      await verifyColumnSafety(token, spreadsheetId, expanded);
    } catch (reason) {
      throw new Error(`${reason instanceof Error ? reason.message : 'Column verification failed.'} Column AL was added, but IDs were not written. Inspect the test sheet before retrying.`);
    }
  }
  try {
    await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({ valueInputOption: 'RAW', data }),
    });
  } catch (reason) {
    throw new Error(`${reason instanceof Error ? reason.message : 'ID setup failed.'} The write may have partially succeeded; inspect IDs before retrying.`);
  }
  try {
    const after = await loadSheet(token, spreadsheetId);
    const verified = await inspectContactIds(token, spreadsheetId);
    if (!verified.headerExists || verified.missing !== 0 || verified.contacts !== state.contacts.length
      || after.contacts.some((contact, index) =>
        contact.rowNumber !== state.contacts[index].rowNumber
        || contact.record.id !== (assigned.get(contact.rowNumber) ?? state.contacts[index].record.id)
        || JSON.stringify(contact.snapshot.slice(0, 37)) !== JSON.stringify(state.contacts[index].snapshot.slice(0, 37)))) {
      throw new Error('The saved IDs or source rows did not match.');
    }
    return verified;
  } catch (reason) {
    throw new Error(`${reason instanceof Error ? reason.message : 'ID verification failed.'} The ID write was sent; inspect the test sheet before retrying.`);
  }
}

export async function getLocatedContacts(token: string, spreadsheetId: string): Promise<LocatedContact[]> {
  const state = await loadSheet(token, spreadsheetId);
  if (state.header !== 'Contact ID' || state.contacts.some(({ record }) => !record.id)) {
    throw new Error('Contact IDs are missing. Inspect and set up IDs in Administration before using live contacts.');
  }
  return state.contacts;
}

const dateFields = new Set<keyof Contact>(['dateAdded', 'visitDate', 'studyStartDate', 'hthSignupDate', 'outcomeDate']);
const numberFields = new Set<keyof Contact>(['cardsWeek1', 'cardsWeek2', 'cardsWeek3', 'additionalCards']);

function writeValue(key: keyof Contact, value: string, dateFormat?: string): string | number | boolean {
  if (!value) return '';
  if (numberFields.has(key)) {
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error('Card counts must be non-negative whole numbers.');
    return Number(value);
  }
  if (dateFields.has(key)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Changed dates must use YYYY-MM-DD.');
    const date = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Enter a valid date in YYYY-MM-DD format.');
    return dateFormat === 'DATE' || dateFormat === 'DATE_TIME'
      ? (date.getTime() - Date.UTC(1899, 11, 30)) / 86_400_000
      : value;
  }
  if (key === 'few' && (value === 'TRUE' || value === 'FALSE')) return value === 'TRUE';
  return value;
}

export async function updateSheetContact(
  token: string,
  spreadsheetId: string,
  id: string,
  patch: ContactPatch,
  expected: ContactRecord,
): Promise<ContactRecord> {
  const contacts = await getLocatedContacts(token, spreadsheetId);
  const target = contacts.find(({ record }) => record.id === id);
  if (!target) throw new Error('Contact not found. Refresh and try again.');
  const current = target.record;
  if (patch.totalCardCount !== undefined && patch.totalCardCount !== current.totalCardCount) {
    throw new Error('Total Card Count is formula-derived and cannot be edited.');
  }
  if (CONTACT_COLUMNS.some(({ key }) => current[key] !== expected[key])) {
    throw new Error('This contact changed since you opened it. Refresh and review the current values before saving.');
  }
  const changes = CONTACT_COLUMNS
    .map(({ key }, index) => ({ key, index, value: patch[key] }))
    .filter((item): item is { key: (typeof CONTACT_COLUMNS)[number]['key']; index: number; value: string } =>
      item.value !== undefined && item.key !== 'totalCardCount' && item.value !== current[item.key]);
  if (!changes.length) return current;
  const projected = [...target.snapshot];
  for (const { index, value } of changes) projected[index] = value;
  if (!isContactRow(projected)) {
    throw new Error('An unnamed contact must have a Type and contact details so it can be identified.');
  }
  const formulaPath = `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${SHEET}!A${target.rowNumber}:AF${target.rowNumber}`)}?valueRenderOption=FORMULA`;
  const result = await sheetsRequest(token, formulaPath);
  const parsed = z.object({ values: z.array(z.array(z.union([z.string(), z.number(), z.boolean()]))).optional() }).safeParse(result);
  if (!parsed.success) throw new Error('Could not inspect existing formulas. No changes were made.');
  const formulaRow = parsed.data.values?.[0] ?? [];
  if (changes.some(({ index }) => typeof formulaRow[index] === 'string' && String(formulaRow[index]).startsWith('='))) {
    throw new Error('A changed field contains a spreadsheet formula. No changes were made.');
  }
  let dateFormats: Array<string | undefined> = [];
  if (changes.some(({ key, value }) => dateFields.has(key) && value !== '')) {
    const params = new URLSearchParams({
      ranges: `${SHEET}!A${target.rowNumber}:AF${target.rowNumber}`,
      includeGridData: 'true',
      fields: 'sheets(data(rowData(values(effectiveFormat(numberFormat(type))))))',
    });
    const formatResult = await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}?${params}`);
    const formats = z.object({
      sheets: z.array(z.object({
        data: z.array(z.object({
          rowData: z.array(z.object({
            values: z.array(z.object({
              effectiveFormat: z.object({ numberFormat: z.object({ type: z.string().optional() }).optional() }).optional(),
            })).optional(),
          })).optional(),
        })).optional(),
      })).length(1),
    }).safeParse(formatResult);
    const rowData = formats.success ? formats.data.sheets[0].data?.[0]?.rowData?.[0] : undefined;
    if (!rowData) throw new Error('Could not inspect date formatting. No changes were made.');
    dateFormats = (rowData.values ?? []).map((cell) => cell.effectiveFormat?.numberFormat?.type);
  }
  const data = changes.map(({ key, index, value }) => {
    const column = index < 26 ? String.fromCharCode(65 + index) : `A${String.fromCharCode(65 + index - 26)}`;
    return { range: `${SHEET}!${column}${target.rowNumber}`, values: [[writeValue(key, value, dateFormats[index])]] };
  });
  const latest = (await getLocatedContacts(token, spreadsheetId)).find(({ record }) => record.id === id);
  if (!latest || latest.rowNumber !== target.rowNumber || JSON.stringify(latest.snapshot) !== JSON.stringify(target.snapshot)) {
    throw new Error('This contact moved or changed before saving. No changes were made; refresh and try again.');
  }
  try {
    await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({ valueInputOption: 'RAW', data }),
    });
  } catch (reason) {
    throw new Error(`${reason instanceof Error ? reason.message : 'Save failed.'} The result may be partial; refresh and inspect the contact before retrying.`);
  }
  try {
    const updated = (await getLocatedContacts(token, spreadsheetId)).find(({ record }) => record.id === id);
    if (!updated) throw new Error('The contact could not be found after saving.');
    const verifyResult = await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${SHEET}!A${updated.rowNumber}:AF${updated.rowNumber}`)}?valueRenderOption=UNFORMATTED_VALUE`);
    const verifyParsed = z.object({ values: z.array(z.array(z.union([z.string(), z.number(), z.boolean()]))).optional() }).safeParse(verifyResult);
    if (!verifyParsed.success) throw new Error('Google returned an invalid verification response.');
    const saved = verifyParsed.data.values?.[0] ?? [];
    if (changes.some(({ index }, position) => (saved[index] ?? '') !== data[position].values[0][0])) {
      throw new Error('The saved values did not match.');
    }
    return updated.record;
  } catch (reason) {
    throw new Error(`${reason instanceof Error ? reason.message : 'Verification failed.'} The save was sent; refresh and inspect the contact before retrying.`);
  }
}
