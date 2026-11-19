import type { ContactPatch, ContactRecord } from '../domain/contact';
import { getLocatedContacts, updateSheetContact } from '../lib/contactSheet';
import type { ContactFilters, ContactRepository, DashboardMetrics } from './ContactRepository';
import { dashboardMetrics, filterContacts } from './contactQueries';

export class GoogleSheetsRepository implements ContactRepository {
  constructor(private readonly token: string, private readonly spreadsheetId: string) {}

  async listContacts(filters: ContactFilters = {}): Promise<ContactRecord[]> {
    if (!this.token || !this.spreadsheetId) throw new Error('Google authorization expired. Sign in again in Administration.');
    const records = (await getLocatedContacts(this.token, this.spreadsheetId)).map(({ record }) => record);
    return filterContacts(records, filters);
  }

  async getContact(id: string): Promise<ContactRecord | null> {
    const contacts = await this.listContacts();
    return contacts.find((contact) => contact.id === id) ?? null;
  }

  async updateContact(id: string, patch: ContactPatch, expectedSnapshot?: ContactRecord): Promise<ContactRecord> {
    if (!expectedSnapshot) throw new Error('An edit snapshot is required. Refresh the contact and try again.');
    return updateSheetContact(this.token, this.spreadsheetId, id, patch, expectedSnapshot);
  }

  async createContact(): Promise<ContactRecord> {
    throw new Error('Creating live contacts is not available yet.');
  }

  async softDeleteContact(): Promise<void> {
    throw new Error('Deleting live contacts is not available yet.');
  }

  async getDashboardMetrics(today: string): Promise<DashboardMetrics> {
    return dashboardMetrics(await this.listContacts(), today);
  }
}
