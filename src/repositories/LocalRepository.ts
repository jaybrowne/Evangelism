import { z } from 'zod';
import { contactSchema, type Contact, type ContactPatch, type ContactRecord, formatFullAddress } from '../domain/contact';
import { followUpSchema, type Activity, type AppUser, type CardWorkflow, type FollowUp } from '../domain/followUp';
import { emailSettingsSchema, type EmailSettings } from '../domain/emailSettings';
import type { ContactFilters, ContactRepository } from './ContactRepository';
import { dashboardMetrics, filterContacts } from './contactQueries';
import type { LocalData, LocalDataStore } from './localData';
import { HttpLocalDataStore } from './HttpLocalDataStore';
import type { WorkflowRepository } from './WorkflowRepository';

export const localActor = 'local-device';
type TaskInput = Pick<FollowUp, 'contactId' | 'taskType' | 'title' | 'description' | 'assignedToUserId' | 'dueDate' | 'priority'>;
type TaskPatch = Partial<Pick<FollowUp, 'assignedToUserId' | 'dueDate' | 'status'>>;

function cardTotal(contact: Contact): string {
  const values = [contact.cardsWeek1, contact.cardsWeek2, contact.cardsWeek3, contact.additionalCards];
  if (values.every((value) => !value.trim())) return '';
  if (values.some((value) => value.trim() && !/^\d+$/.test(value.trim()))) return '';
  const total = values.reduce((sum, value) => sum + Number(value || 0), 0);
  return Number.isSafeInteger(total) ? String(total) : '';
}

export class LocalRepository implements ContactRepository, WorkflowRepository {
  constructor(private readonly store: LocalDataStore = new HttpLocalDataStore()) {}

  private async change(action: (data: LocalData) => void): Promise<void> {
    const data = await this.store.read();
    const before = structuredClone(data);
    action(data);
    for (const [collection, idField] of [
      ['contacts', 'id'], ['tasks', 'taskId'], ['activities', 'activityId'],
      ['users', 'userId'], ['cards', 'contactId'],
    ] as const) {
      const oldRecords: Record<string, string | null>[] = before[collection];
      const newRecords: Record<string, string | null>[] = data[collection];
      for (const record of newRecords) {
        const previous = oldRecords.find((item) => item[idField] === record[idField]);
        const changedFields = Object.keys(record).filter((key) => !previous || previous[key] !== record[key]);
        if (changedFields.length) {
          data.audit.push({
            auditId: crypto.randomUUID(), occurredAt: new Date().toISOString(), actor: localActor,
            entityType: collection, entityId: record[idField] ?? '',
            operation: previous ? 'update' : 'create', changedFields,
          });
        }
      }
    }
    await this.store.write(data);
  }

  async listContacts(filters: ContactFilters = {}) {
    return filterContacts((await this.store.read()).contacts, filters);
  }

  async getContact(id: string) {
    return (await this.listContacts()).find((contact) => contact.id === id) ?? null;
  }

  async createContact(input: Contact): Promise<ContactRecord> {
    const contact = contactSchema.parse(input);
    const record = { ...contact, totalCardCount: cardTotal(contact), id: crypto.randomUUID(), deletedAt: null };
    await this.change((data) => { data.contacts.push(record); });
    return record;
  }

  async updateContact(id: string, patch: ContactPatch, expected?: ContactRecord): Promise<ContactRecord> {
    let updated: ContactRecord | undefined;
    await this.change((data) => {
      const index = data.contacts.findIndex((contact) => contact.id === id && !contact.deletedAt);
      if (index < 0) throw new Error('Contact not found. Refresh and try again.');
      if (expected && JSON.stringify(data.contacts[index]) !== JSON.stringify(expected)) {
        throw new Error('This contact changed. Refresh and review it before saving.');
      }
      const contact = contactSchema.parse({ ...data.contacts[index], ...patch });
      updated = { ...contact, totalCardCount: cardTotal(contact), id, deletedAt: null };
      data.contacts[index] = updated;
    });
    if (!updated) throw new Error('Contact was not updated.');
    return updated;
  }

  async softDeleteContact(id: string): Promise<void> {
    await this.change((data) => {
      const contact = data.contacts.find((item) => item.id === id && !item.deletedAt);
      if (!contact) throw new Error('Contact not found. Refresh and try again.');
      contact.deletedAt = new Date().toISOString();
    });
  }

  async getDashboardMetrics(today: string) {
    return dashboardMetrics((await this.store.read()).contacts, today);
  }

  async list() {
    const { tasks, activities, users, cards } = await this.store.read();
    return { tasks, activities, users, cards };
  }

  private checkReferences(data: LocalData, contactId: string, actor: string, assignee = '') {
    if (actor !== localActor) throw new Error('Invalid local device identity.');
    if (!data.contacts.some((contact) => contact.id === contactId && !contact.deletedAt)) throw new Error('The contact no longer exists.');
    if (assignee && !data.users.some((user) => user.userId === assignee && user.active === 'true')) {
      throw new Error('Choose an active volunteer.');
    }
  }

  private checkCards(data: LocalData, contactId: string, actor: string, assignee = '') {
    this.checkReferences(data, contactId, actor, assignee);
    if (!data.contacts.some((contact) => contact.id === contactId && contact.sendCompassionCards === 'Yes')) {
      throw new Error('This contact is no longer marked for cards.');
    }
  }

  async addUser(name: string, email: string, phone: string, actor: string) {
    const displayName = name.trim();
    if (!displayName) throw new Error('Enter a volunteer name.');
    if (actor !== localActor) throw new Error('Invalid local device identity.');
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail && !z.email().safeParse(normalizedEmail).success) throw new Error('Enter a valid email address or leave it blank.');
    const normalizedPhone = phone.trim();
    await this.change((data) => {
      if (data.users.some((user) => user.displayName.toLocaleLowerCase() === displayName.toLocaleLowerCase())) throw new Error('A volunteer with that name already exists.');
      if (normalizedEmail && data.users.some((user) => user.email.toLowerCase() === normalizedEmail)) throw new Error('This email is already linked to another volunteer.');
      const now = new Date().toISOString();
      data.users.push({ userId: crypto.randomUUID(), email: normalizedEmail, phone: normalizedPhone, displayName, role: 'volunteer', active: 'true', createdAt: now, updatedAt: now });
    });
  }

  async updateUserEmail(expected: AppUser, email: string, actor: string) {
    if (actor !== localActor) throw new Error('Invalid local device identity.');
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail && !z.email().safeParse(normalizedEmail).success) throw new Error('Enter a valid email address or leave it blank.');
    await this.change((data) => {
      const index = data.users.findIndex((user) => user.userId === expected.userId);
      if (index < 0 || JSON.stringify(data.users[index]) !== JSON.stringify(expected)) throw new Error('This volunteer changed. Refresh before saving.');
      if (normalizedEmail && data.users.some((user) => user.userId !== expected.userId && user.email.toLowerCase() === normalizedEmail)) throw new Error('This email is already linked to another volunteer.');
      data.users[index] = { ...expected, email: normalizedEmail, updatedAt: new Date().toISOString() };
    });
  }

  async updateUserPhone(expected: AppUser, phone: string, actor: string) {
    if (actor !== localActor) throw new Error('Invalid local device identity.');
    const normalizedPhone = phone.trim();
    await this.change((data) => {
      const index = data.users.findIndex((user) => user.userId === expected.userId);
      if (index < 0 || JSON.stringify(data.users[index]) !== JSON.stringify(expected)) throw new Error('This volunteer changed. Refresh before saving.');
      data.users[index] = { ...expected, phone: normalizedPhone, updatedAt: new Date().toISOString() };
    });
  }

  async deleteUser(userId: string, reassignToUserId: string, actor: string) {
    if (actor !== localActor) throw new Error('Invalid local device identity.');
    await this.change((data) => {
      const userIndex = data.users.findIndex((user) => user.userId === userId);
      if (userIndex < 0) throw new Error('Volunteer not found.');
      const reassigneeIndex = data.users.findIndex((user) => user.userId === reassignToUserId);
      if (reassigneeIndex < 0) throw new Error('Reassignment volunteer not found.');
      if (data.users[reassigneeIndex].active !== 'true') throw new Error('Reassignment target must be an active volunteer.');
      
      data.users[userIndex] = { ...data.users[userIndex], active: 'false', updatedAt: new Date().toISOString() };
      
      for (const task of data.tasks) {
        if (task.assignedToUserId === userId) {
          task.assignedToUserId = reassignToUserId;
          task.updatedAt = new Date().toISOString();
        }
      }
    });
  }

  async createTask(input: TaskInput, actor: string) {
    let newTask: FollowUp | null = null;
    await this.change((data) => {
      this.checkReferences(data, input.contactId, actor, input.assignedToUserId);
      const now = new Date().toISOString();
      newTask = followUpSchema.parse({
        ...input, title: input.title.trim(), taskId: crypto.randomUUID(), status: 'Open',
        completedAt: '', completedByUserId: '', completionNote: '', createdAt: now,
        createdByUserId: actor, updatedAt: now, revision: '1', deletedAt: '',
      });
      data.tasks.push(newTask);
    });

    if (newTask && input.assignedToUserId) {
      const data = await this.store.read();
      const contact = data.contacts.find((c) => c.id === input.contactId && !c.deletedAt);
      const assignee = data.users.find((u) => u.userId === input.assignedToUserId);
      if (contact && assignee) {
        await this.sendTaskAssignmentEmail(data, newTask, contact, assignee);
      }
    }
  }

  async saveTask(expected: FollowUp, patch: TaskPatch, actor: string, note = '', nextTitle = '') {
    let updatedTask: FollowUp | null = null;
    await this.change((data) => {
      const index = data.tasks.findIndex((task) => task.taskId === expected.taskId);
      if (index < 0 || JSON.stringify(data.tasks[index]) !== JSON.stringify(expected)) throw new Error('This task changed. Refresh before saving.');
      this.checkReferences(data, expected.contactId, actor, patch.assignedToUserId ?? expected.assignedToUserId);
      if (expected.status === 'Completed' || expected.status === 'Cancelled') throw new Error('This task is already closed.');
      const card = data.cards.find((item) => item.visitTaskId === expected.taskId);
      if (card && !card.cardsCompletedAt && patch.status !== 'Waiting') throw new Error('This visit must wait until the cards are marked complete.');
      const now = new Date().toISOString();
      const completed = patch.status === 'Completed';
      const task = followUpSchema.parse({
        ...expected, ...patch, updatedAt: now, revision: String(Number(expected.revision) + 1),
        ...(completed ? { completedAt: now, completedByUserId: actor, completionNote: note } : {}),
      });
      updatedTask = task;
      data.tasks[index] = task;
      if (completed) {
        data.activities.push(this.activity(task, actor, now, note, nextTitle.trim()));
        if (nextTitle.trim()) data.tasks.push(followUpSchema.parse({
          ...task, taskId: crypto.randomUUID(), title: nextTitle.trim(), description: '', assignedToUserId: '',
          dueDate: '', status: 'Open', completedAt: '', completedByUserId: '', completionNote: '',
          createdAt: now, createdByUserId: actor, updatedAt: now, revision: '1',
        }));
      }
    });

    if (updatedTask && patch.assignedToUserId && patch.assignedToUserId !== expected.assignedToUserId) {
      const data = await this.store.read();
      const contact = data.contacts.find((c) => c.id === expected.contactId && !c.deletedAt);
      const assignee = data.users.find((u) => u.userId === patch.assignedToUserId);
      if (contact && assignee) {
        await this.sendTaskAssignmentEmail(data, updatedTask, contact, assignee);
      }
    }
  }

  private activity(task: FollowUp, actor: string, now: string, summary: string, nextStep = ''): Activity {
    return {
      activityId: crypto.randomUUID(), contactId: task.contactId, taskId: task.taskId,
      activityType: task.taskType, occurredAt: now, performedByUserId: actor, method: '',
      summary, outcome: '', nextStep, createdAt: now, createdByUserId: actor,
    };
  }

  async assignCardVisit(contactId: string, assignee: string, actor: string, alreadyVisited: boolean) {
    await this.change((data) => {
      this.checkCards(data, contactId, actor, alreadyVisited ? '' : assignee);
      if (!alreadyVisited && !assignee) throw new Error('Choose a visitor.');
      const old = data.cards.find((card) => card.contactId === contactId);
      if (old?.visitTaskId) throw new Error('A visit has already been recorded. Refresh the queue.');
      const now = new Date().toISOString();
      const task = followUpSchema.parse({
        taskId: crypto.randomUUID(), contactId, taskType: 'Visit', title: 'Visit after cards',
        description: '', assignedToUserId: assignee, dueDate: '', priority: 'Normal',
        status: alreadyVisited ? 'Completed' : old?.cardsCompletedAt ? 'Open' : 'Waiting',
        completedAt: alreadyVisited ? now : '', completedByUserId: alreadyVisited ? actor : '',
        completionNote: alreadyVisited ? 'A previous visit was confirmed; this timestamp records the confirmation, not the visit date.' : '',
        createdAt: now, createdByUserId: actor, updatedAt: now, revision: '1', deletedAt: '',
      });
      const card: CardWorkflow = {
        contactId, visitTaskId: task.taskId, cardsCompletedAt: old?.cardsCompletedAt ?? '',
        cardsCompletedByUserId: old?.cardsCompletedByUserId ?? '', revision: old ? String(Number(old.revision) + 1) : '1',
      };
      if (old) Object.assign(old, card); else data.cards.push(card);
      data.tasks.push(task);
      if (alreadyVisited) data.activities.push(this.activity(task, actor, now, task.completionNote));
    });
  }

  async completeCards(contactId: string, actor: string) {
    await this.change((data) => {
      this.checkCards(data, contactId, actor);
      const old = data.cards.find((card) => card.contactId === contactId);
      if (old?.cardsCompletedAt) throw new Error('Cards are already marked complete.');
      const now = new Date().toISOString();
      const card: CardWorkflow = {
        contactId, visitTaskId: old?.visitTaskId ?? '', cardsCompletedAt: now,
        cardsCompletedByUserId: actor, revision: old ? String(Number(old.revision) + 1) : '1',
      };
      if (old) Object.assign(old, card); else data.cards.push(card);
      if (card.visitTaskId) {
        const task = data.tasks.find((item) => item.taskId === card.visitTaskId && item.contactId === contactId);
        if (!task) throw new Error('The linked visit is missing or invalid.');
        if (task.status === 'Waiting') Object.assign(task, { status: 'Open', updatedAt: now, revision: String(Number(task.revision) + 1) });
      }
    });
  }

  async startNewCardCycle(contactId: string, actor: string) {
    await this.change((data) => {
      this.checkCards(data, contactId, actor);
      const card = data.cards.find((item) => item.contactId === contactId);
      if (!card || !card.cardsCompletedAt || !card.visitTaskId) throw new Error('Finish the current cards and visit before starting another cycle.');
      const visit = data.tasks.find((task) => task.taskId === card.visitTaskId);
      if (!visit || (visit.status !== 'Completed' && visit.status !== 'Cancelled')) throw new Error('Finish the current visit before starting another card cycle.');
      Object.assign(card, { visitTaskId: '', cardsCompletedAt: '', cardsCompletedByUserId: '', revision: String(Number(card.revision) + 1) });
    });
  }

  private async sendTaskAssignmentEmail(
    data: LocalData,
    task: FollowUp,
    contact: ContactRecord,
    assignee: AppUser | undefined,
  ): Promise<{ success: boolean; error?: string }> {
    if (!assignee?.email) return { success: true };
    if (!data.emailSettings) return { success: true };

    try {
      const baseUrl = typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'http://127.0.0.1:5176';
      const basePath = typeof window !== 'undefined' && window.location.pathname
        ? window.location.pathname.split('/').slice(0, -1).join('/')
        : '/Evangelism';

      const response = await fetch(`${baseUrl}${basePath}/api/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Origin': baseUrl },
        body: JSON.stringify({
          type: 'followup-assignment',
          settings: data.emailSettings,
          to: assignee.email,
          vars: {
            volunteerName: assignee.displayName,
            prospectName: contact.name || '(no name)',
            prospectAddress: formatFullAddress(contact) || '(no address)',
            prospectPhone: contact.phone || undefined,
            prospectEmail: contact.email || undefined,
            taskType: task.taskType,
            dueDate: task.dueDate,
            taskDescription: task.description,
          },
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error: `HTTP ${response.status}: ${error}` };
      }

      const result = await response.json() as { success: boolean; error?: string };
      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send email',
      };
    }
  }

  async getEmailSettings(): Promise<EmailSettings | null> {
    const data = await this.store.read();
    return data.emailSettings;
  }

  async updateEmailSettings(settings: EmailSettings, actor: string): Promise<void> {
    if (actor !== localActor) throw new Error('Invalid local device identity.');
    emailSettingsSchema.parse(settings);
    await this.change((data) => {
      data.emailSettings = settings;
    });
  }
}

export const localRepository = new LocalRepository();
