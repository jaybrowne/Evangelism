import type { Contact, ContactPatch, ContactRecord } from '../domain/contact';
import { emptyContact } from '../domain/contact';
import type { ContactFilters, ContactRepository, DashboardMetrics } from './ContactRepository';
import { dashboardMetrics, filterContacts } from './contactQueries';

const demoContacts: ContactRecord[] = [
  {
    ...emptyContact(),
    dateAdded: '2026-01-08',
    type: 'Visitor',
    sendCompassionCards: 'Yes',
    cardTypes: 'Visitor',
    name: 'Sample Contact A',
    needVisit: 'Yes',
    bibleStudyStatus: 'Not Yet',
    id: 'demo-contact-a',
    deletedAt: null,
  },
  {
    ...emptyContact(),
    dateAdded: '2026-02-14',
    type: 'Community Outreach',
    few: 'TRUE',
    name: 'Sample Contact B',
    bibleStudyStatus: 'Yes',
    id: 'demo-contact-b',
    deletedAt: null,
  },
];

export class MockGoogleSheetsRepository implements ContactRepository {
  private contacts = demoContacts.map((contact) => ({ ...contact }));

  async listContacts(filters: ContactFilters = {}): Promise<ContactRecord[]> {
    return filterContacts(this.contacts, filters);
  }

  async getContact(id: string): Promise<ContactRecord | null> {
    const contact = this.contacts.find((item) => item.id === id && item.deletedAt === null);
    return contact ? { ...contact } : null;
  }

  async createContact(input: Contact): Promise<ContactRecord> {
    const record: ContactRecord = {
      ...input,
      id: crypto.randomUUID(),
      deletedAt: null,
    };
    this.contacts.push(record);
    return { ...record };
  }

  async updateContact(id: string, patch: ContactPatch): Promise<ContactRecord> {
    const index = this.contacts.findIndex((contact) => contact.id === id && contact.deletedAt === null);
    if (index < 0) {
      throw new Error('Contact not found. Refresh the list and try again.');
    }

    this.contacts[index] = { ...this.contacts[index], ...patch };
    return { ...this.contacts[index] };
  }

  async softDeleteContact(id: string): Promise<void> {
    const contact = this.contacts.find((item) => item.id === id && item.deletedAt === null);
    if (!contact) {
      throw new Error('Contact not found. Refresh the list and try again.');
    }
    contact.deletedAt = new Date().toISOString();
  }

  async getDashboardMetrics(today: string): Promise<DashboardMetrics> {
    return dashboardMetrics(this.contacts, today);
  }
}
