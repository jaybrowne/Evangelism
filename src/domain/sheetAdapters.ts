import type { Contact } from './contact';

export const CONTACT_SHEET_NAME = 'Prospect List 2026';
export const CONTACT_COLUMN_COUNT = 36;

export const CONTACT_COLUMNS = [
  { header: 'Date Added', key: 'dateAdded' },
  { header: 'Type', key: 'type' },
  { header: 'Send Compassion Cards?', key: 'sendCompassionCards' },
  { header: 'Type of Card Needed', key: 'cardTypes' },
  { header: 'Name (child)', key: 'name' },
  { header: 'Card_number', key: 'cardNumber' },
  { header: 'Few', key: 'few' },
  { header: 'Member Contact', key: 'memberContact' },
  { header: 'AMC Contact (if applicable)', key: 'amcContact' },
  {
    header: 'Description (reason for sending cards or why they are a prospect)\\',
    key: 'description',
  },
  { header: 'Address Line 1', key: 'addressLine1' },
  { header: 'Address Line 2', key: 'addressLine2' },
  { header: 'City', key: 'city' },
  { header: 'State', key: 'state' },
  { header: 'ZIP', key: 'zip' },
  { header: 'Phone', key: 'phone' },
  { header: 'Family Status', key: 'familyStatus' },
  { header: 'Number of Cards Sent Week 1', key: 'cardsWeek1' },
  { header: 'Number of Cards Sent Week 2', key: 'cardsWeek2' },
  { header: 'Number of Cards Sent Week 3', key: 'cardsWeek3' },
  { header: 'Additional Cards Sent', key: 'additionalCards' },
  { header: 'Total Card Count', key: 'totalCardCount' },
  { header: 'Other Prospecting Actions', key: 'otherActions' },
  { header: 'Need A Visit?', key: 'needVisit' },
  { header: 'Date of Visit Made (if applicable)', key: 'visitDate' },
  { header: 'Members Who Visited + Notes', key: 'visitNotes' },
  { header: 'Currently In A Bible Study?', key: 'bibleStudyStatus' },
  { header: 'Start Date of Bible Study (if applicable)', key: 'studyStartDate' },
  { header: 'Bible study notes', key: 'studyNotes' },
  { header: 'Bible Study Used & Progress', key: 'studyProgress' },
  { header: 'HTH', key: 'hth' },
  { header: 'Date signed up', key: 'hthSignupDate' },
  { header: 'End Result of Efforts', key: 'outcome' },
  { header: 'End results date:', key: 'outcomeDate' },
  { header: 'why Contact', key: 'whyContact' },
  { header: 'Why Few', key: 'whyFew' },
] as const satisfies ReadonlyArray<{ header: string; key: keyof Contact }>;

export function sheetRowToContact(row: readonly string[]): Contact {
  const contact = {} as Contact;
  for (const [index, column] of CONTACT_COLUMNS.entries()) {
    contact[column.key] = row[index] ?? '';
  }
  return contact;
}

export function contactToSheetRow(contact: Contact, rowNumber: number): string[] {
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    throw new RangeError('A contact row number must be an integer greater than the header row.');
  }

  return CONTACT_COLUMNS.map(({ key }) =>
    key === 'totalCardCount' ? `=SUM(S${rowNumber}:V${rowNumber})` : contact[key],
  );
}

export function contactHeadersMatch(headers: readonly string[]): boolean {
  return CONTACT_COLUMNS.every(({ header }, index) => headers[index] === header);
}
