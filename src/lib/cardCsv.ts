import type { ContactRecord } from '../domain/contact';
import { contactDisplayName, formatFullAddress } from '../domain/contact';

function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function cardQueueCsv(contacts: ContactRecord[]): string {
  const rows = [
    ['Contact', 'Card types', 'Address', 'Week 1', 'Week 2', 'Week 3', 'Additional', 'Total'],
    ...contacts.map((contact) => [
      contactDisplayName(contact), contact.cardTypes, formatFullAddress(contact), contact.cardsWeek1,
      contact.cardsWeek2, contact.cardsWeek3, contact.additionalCards, contact.totalCardCount,
    ]),
  ];
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
