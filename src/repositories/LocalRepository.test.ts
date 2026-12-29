import { describe, expect, it } from 'vitest';
import { emptyContact } from '../domain/contact';
import { LocalRepository, localActor } from './LocalRepository';
import { emptyLocalData, localDataSchema, type LocalData, type LocalDataStore } from './localData';

class MemoryStore implements LocalDataStore {
  data = emptyLocalData();
  async read() { return structuredClone(this.data); }
  async write(data: LocalData) {
    if (data.revision !== this.data.revision) throw new Error('conflict');
    this.data = localDataSchema.parse({ ...structuredClone(data), revision: data.revision + 1 });
  }
}

describe('local repository', () => {
  it('persists contacts with required name and address, calculates card totals, and preserves soft deletion', async () => {
    const store = new MemoryStore();
    const repository = new LocalRepository(store);
    const contact = await repository.createContact({ ...emptyContact(), name: 'Test Contact', addressLine1: '123 Main St', type: 'Visitor', cardsWeek1: '2', cardsWeek2: '3' });
    expect(contact.name).toBe('Test Contact');
    expect(contact.addressLine1).toBe('123 Main St');
    expect(contact.totalCardCount).toBe('5');
    const reopened = new LocalRepository(store);
    expect(await reopened.getContact(contact.id)).toEqual(contact);
    const updated = await reopened.updateContact(contact.id, { cardsWeek3: '1' }, contact);
    expect(updated.totalCardCount).toBe('6');
    await expect(repository.updateContact(contact.id, { phone: '123' }, contact)).rejects.toThrow('changed');
    await reopened.softDeleteContact(contact.id);
    expect(await reopened.getContact(contact.id)).toBeNull();
    expect(store.data.contacts[0].deletedAt).toBeTruthy();
  });

  it('persists card and follow-up transitions, including activity and a next task', async () => {
    const store = new MemoryStore();
    const repository = new LocalRepository(store);
    const contact = await repository.createContact({ ...emptyContact(), name: 'Test Prospect', addressLine1: '456 Oak Ave', type: 'Visitor', sendCompassionCards: 'Yes' });
    await repository.addUser('Visitor', '', '', localActor);
    const volunteer = (await repository.list()).users[0];
    await repository.assignCardVisit(contact.id, volunteer.userId, localActor, false);
    let workflow = await repository.list();
    expect(workflow.tasks[0].status).toBe('Waiting');
    await expect(repository.saveTask(workflow.tasks[0], { status: 'Completed' }, localActor)).rejects.toThrow('wait');
    await repository.completeCards(contact.id, localActor);
    workflow = await new LocalRepository(store).list();
    expect(workflow.tasks[0].status).toBe('Open');
    await repository.saveTask(workflow.tasks[0], { status: 'Completed' }, localActor, 'Visited', 'Call again');
    workflow = await repository.list();
    expect(workflow.activities[0].summary).toBe('Visited');
    expect(workflow.tasks.find((task) => task.title === 'Call again')?.status).toBe('Open');
    expect(store.data.audit.some((entry) => entry.entityType === 'tasks' && entry.changedFields.includes('status'))).toBe(true);
    await repository.startNewCardCycle(contact.id, localActor);
    expect((await repository.list()).cards[0].visitTaskId).toBe('');
  });
});
