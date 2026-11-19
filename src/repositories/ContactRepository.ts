import type { Contact, ContactPatch, ContactRecord } from '../domain/contact';

export type ContactFilters = {
  query?: string;
  type?: string;
  needVisit?: string;
  bibleStudyStatus?: string;
  outcome?: string;
  cardsRequested?: string;
  memberContact?: string;
};

export type DashboardMetrics = {
  totalContacts: number;
  newContacts: number;
  cardsRequested: number;
  visitsNeeded: number;
  activeStudies: number;
};

export interface ContactRepository {
  listContacts(filters?: ContactFilters): Promise<ContactRecord[]>;
  getContact(id: string): Promise<ContactRecord | null>;
  createContact(input: Contact): Promise<ContactRecord>;
  updateContact(id: string, patch: ContactPatch, expectedSnapshot?: ContactRecord): Promise<ContactRecord>;
  softDeleteContact(id: string): Promise<void>;
  getDashboardMetrics(today: string): Promise<DashboardMetrics>;
}
