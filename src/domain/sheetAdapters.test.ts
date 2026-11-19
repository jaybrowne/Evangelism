import { describe, expect, it } from 'vitest';
import { emptyContact } from './contact';
import {
  CONTACT_COLUMNS,
  CONTACT_COLUMN_COUNT,
  contactHeadersMatch,
  contactToSheetRow,
  sheetRowToContact,
} from './sheetAdapters';

describe('2026 contact sheet adapter', () => {
  it('maps all 32 source columns and preserves historical strings', () => {
    const row = CONTACT_COLUMNS.map((column, index) => `${column.key}-${index}`);
    row[3] = 'Visitor, Sick';
    row[11] = '+1 (555) 010-1234';
    row[17] = '=SUM(N2:Q2)';

    const contact = sheetRowToContact(row);

    expect(CONTACT_COLUMNS).toHaveLength(CONTACT_COLUMN_COUNT);
    for (const [index, column] of CONTACT_COLUMNS.entries()) {
      expect(contact[column.key]).toBe(row[index]);
    }
    expect(contact.cardTypes).toBe('Visitor, Sick');
    expect(contact.phone).toBe('+1 (555) 010-1234');
  });

  it('fills missing cells with blanks without shifting column mappings', () => {
    const contact = sheetRowToContact(['2026-03-01', 'Visitor']);
    expect(contact.dateAdded).toBe('2026-03-01');
    expect(contact.type).toBe('Visitor');
    expect(contact.sendCompassionCards).toBe('');
    expect(contact.whyFew).toBe('');
  });

  it('keeps the formula column formula-derived when creating a row', () => {
    const contact = { ...emptyContact(), totalCardCount: 'should not be written' };
    const row = contactToSheetRow(contact, 8);

    expect(row).toHaveLength(CONTACT_COLUMN_COUNT);
    expect(row[17]).toBe('=SUM(N8:Q8)');
    expect(() => contactToSheetRow(contact, 1)).toThrow(RangeError);
  });

  it('fails a strict header match when a required header is changed', () => {
    const headers: string[] = CONTACT_COLUMNS.map(({ header }) => header);
    expect(headers[9]).toBe('Description (reason for sending cards or why they are a prospect)\\');
    expect(contactHeadersMatch(headers)).toBe(true);
    headers[4] = 'Name';
    expect(contactHeadersMatch(headers)).toBe(false);
  });
});
