import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MockGoogleSheetsRepository } from './MockGoogleSheetsRepository';

describe('MockGoogleSheetsRepository', () => {
  let repository: MockGoogleSheetsRepository;

  beforeEach(() => {
    repository = new MockGoogleSheetsRepository();
    vi.stubGlobal('crypto', { randomUUID: () => 'generated-id' });
  });

  it('updates only supplied fields and keeps other values intact', async () => {
    const updated = await repository.updateContact('demo-contact-a', { phone: '555-0100' });
    expect(updated.phone).toBe('555-0100');
    expect(updated.name).toBe('Sample Contact A');
    expect(updated.cardTypes).toBe('Visitor');
  });

  it('soft-deletes a contact and hides it from normal reads', async () => {
    await repository.softDeleteContact('demo-contact-a');
    expect(await repository.getContact('demo-contact-a')).toBeNull();
    expect((await repository.listContacts()).map((contact) => contact.id)).not.toContain('demo-contact-a');
  });

  it('searches contacts across supported global-search fields', async () => {
    const contacts = await repository.listContacts({ query: 'sample contact b' });
    expect(contacts.map((contact) => contact.id)).toEqual(['demo-contact-b']);
  });
});
