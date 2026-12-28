import { z } from 'zod';
import {
  activitySchema, appUserSchema, cardWorkflowSchema, followUpSchema,
  type Activity, type AppUser, type CardWorkflow, type FollowUp,
} from '../domain/followUp';
import { type EmailSettings } from '../domain/emailSettings';
import { getLocatedContacts } from './contactSheet';
import { readRange, sheetsRequest, type GoogleIdentity } from './googleSpike';
import { normalizeEmail, resolveWorkflowUser } from '../domain/workflowIdentity';

const headers = {
  _FollowUps: ['taskId', 'contactId', 'taskType', 'title', 'description', 'assignedToUserId', 'dueDate', 'priority', 'status', 'completedAt', 'completedByUserId', 'completionNote', 'createdAt', 'createdByUserId', 'updatedAt', 'revision', 'deletedAt'],
  _ActivityLog: ['activityId', 'contactId', 'taskId', 'activityType', 'occurredAt', 'performedByUserId', 'method', 'summary', 'outcome', 'nextStep', 'createdAt', 'createdByUserId'],
  _AppUsers: ['userId', 'email', 'phone', 'displayName', 'role', 'active', 'createdAt', 'updatedAt'],
  _AuditLog: ['auditId', 'occurredAt', 'actorUserId', 'entityType', 'entityId', 'operation', 'changedFieldNames', 'previousRevision', 'newRevision', 'result'],
  _AppSchema: ['key', 'value'],
  _CardQueue: ['contactId', 'visitTaskId', 'cardsCompletedAt', 'cardsCompletedByUserId', 'revision'],
} as const;
type Tab = keyof typeof headers;
const tabNames = Object.keys(headers) as Tab[];
const metadataSchema = z.object({
  sheets: z.array(z.object({ properties: z.object({ sheetId: z.number(), title: z.string() }) })),
});

type Located<T> = { row: number; value: T; cells: string[] };
const auditSchema = z.object({
  auditId: z.string().uuid(), occurredAt: z.string().min(1), actorUserId: z.string().min(1),
  entityType: z.string().min(1), entityId: z.string().min(1), operation: z.string().min(1),
  changedFieldNames: z.string(), previousRevision: z.string(), newRevision: z.string(), result: z.string().min(1),
});
type WorkflowState = {
  sheetIds: Record<Tab, number>;
  tasks: Located<FollowUp>[];
  activities: Located<Activity>[];
  users: Located<AppUser>[];
  cards: Located<CardWorkflow>[];
  audit: Located<z.infer<typeof auditSchema>>[];
};

function rowObject(tab: Tab, row: string[]): Record<string, string> {
  return Object.fromEntries(headers[tab].map((name, index) => [name, row[index] ?? '']));
}

function cellsFor<T extends object>(tab: Tab, value: T): string[] {
  const record: Record<string, string> = z.record(z.string(), z.string()).parse(value);
  return headers[tab].map((name) => record[name] ?? '');
}

async function sheetMetadata(token: string, spreadsheetId: string): Promise<Map<string, number>> {
  const result = await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(sheetId,title))`);
  const parsed = metadataSchema.safeParse(result);
  if (!parsed.success) throw new Error('Could not inspect workflow tabs safely.');
  return new Map(parsed.data.sheets.map(({ properties }) => [properties.title, properties.sheetId]));
}

async function tabRows(token: string, spreadsheetId: string, tab: Tab): Promise<string[][]> {
  const rows = await readRange(token, spreadsheetId, `'${tab}'!A:Z`, 'FORMULA');
  if (rows[0]?.length !== headers[tab].length || headers[tab].some((header, index) => rows[0][index] !== header)) {
    throw new Error(`${tab} has unexpected headers. No workflow changes were made; coordinator review is required.`);
  }
  if (rows.some((row) => row.some((value) => value.startsWith('=')))) {
    throw new Error(`${tab} contains a formula or a value beginning with "=". Coordinator review is required.`);
  }
  if (rows.some((row) => row.slice(headers[tab].length).some(Boolean))) {
    throw new Error(`${tab} contains data outside its expected columns. Coordinator review is required.`);
  }
  return rows;
}

function parseRows<T>(tab: Tab, rows: string[][], schema: z.ZodType<T>): Located<T>[] {
  const result: Located<T>[] = [];
  for (const [index, row] of rows.entries()) {
    if (index === 0 || !row.some(Boolean)) continue;
    const parsed = schema.safeParse(rowObject(tab, row));
    if (!parsed.success) throw new Error(`${tab} row ${index + 1} is invalid. Coordinator review is required.`);
    result.push({ row: index + 1, value: parsed.data, cells: headers[tab].map((_, i) => row[i] ?? '') });
  }
  return result;
}

function checkUnique(values: string[], label: string) {
  if (new Set(values).size !== values.length) throw new Error(`Duplicate ${label} found. Coordinator review is required.`);
}

export async function inspectWorkflow(token: string, spreadsheetId: string): Promise<Tab[]> {
  const metadata = await sheetMetadata(token, spreadsheetId);
  const present = tabNames.filter((tab) => metadata.has(tab));
  if (present.length && !metadata.has('_AppSchema')) {
    throw new Error('Workflow tabs exist without _AppSchema. Do not adopt or overwrite them; coordinator review is required.');
  }
  const rows = await Promise.all(present.map((tab) => tabRows(token, spreadsheetId, tab)));
  const schemaRows = rows[present.indexOf('_AppSchema')];
  if (schemaRows && (schemaRows.length !== 4
    || schemaRows[1]?.[0] !== 'version' || schemaRows[1]?.[1] !== '1'
    || schemaRows[2]?.[0] !== 'createdAt' || !schemaRows[2]?.[1]
    || schemaRows[3]?.[0] !== 'spreadsheetId' || schemaRows[3]?.[1] !== spreadsheetId)) {
    throw new Error('_AppSchema is invalid or belongs to another spreadsheet. Coordinator review is required.');
  }
  return tabNames.filter((tab) => !metadata.has(tab));
}

export async function createWorkflowTabs(token: string, spreadsheetId: string): Promise<void> {
  const missing = await inspectWorkflow(token, spreadsheetId);
  if (!missing.length) return;
  const requests = missing.flatMap((tab) => {
    const sheetId = crypto.getRandomValues(new Uint32Array(1))[0] % 2_147_483_647 + 1;
    return [
      { addSheet: { properties: { sheetId, title: tab } } },
      { updateCells: {
        start: { sheetId, rowIndex: 0, columnIndex: 0 },
        rows: [
          { values: headers[tab].map((value) => ({ userEnteredValue: { stringValue: value } })) },
          ...(tab === '_AppSchema' ? [
            ['version', '1'], ['createdAt', new Date().toISOString()], ['spreadsheetId', spreadsheetId],
          ].map((row) => ({ values: row.map((value) => ({ userEnteredValue: { stringValue: value } })) })) : []),
        ],
        fields: 'userEnteredValue',
      } },
    ];
  });
  try {
    await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
      method: 'POST', body: JSON.stringify({ requests }),
    });
    const after = await inspectWorkflow(token, spreadsheetId);
    if (after.length) throw new Error(`Missing tabs after setup: ${after.join(', ')}.`);
  } catch (reason) {
    throw new Error(`${reason instanceof Error ? reason.message : 'Workflow setup failed.'} Setup may have changed the workbook; inspect its tabs before retrying.`);
  }
}

export async function readWorkflow(token: string, spreadsheetId: string): Promise<WorkflowState> {
  const metadata = await sheetMetadata(token, spreadsheetId);
  const missing = tabNames.filter((tab) => !metadata.has(tab));
  if (missing.length) throw new Error(`Workflow setup is required. Use Inspect / set up workflow tabs in a queue. Missing: ${missing.join(', ')}.`);
  const rows = await Promise.all(tabNames.map((tab) => tabRows(token, spreadsheetId, tab)));
  const schema = rows[4];
  if (schema.length !== 4 || schema[1]?.[0] !== 'version' || schema[1]?.[1] !== '1'
    || schema[2]?.[0] !== 'createdAt' || !schema[2]?.[1]
    || schema[3]?.[0] !== 'spreadsheetId' || schema[3]?.[1] !== spreadsheetId) {
    throw new Error('_AppSchema is invalid or belongs to another spreadsheet. Coordinator review is required.');
  }
  const sheetIds = Object.fromEntries(tabNames.map((tab) => [tab, metadata.get(tab)])) as Record<Tab, number>;
  const tasks = parseRows('_FollowUps', rows[0], followUpSchema);
  const activities = parseRows('_ActivityLog', rows[1], activitySchema);
  const users = parseRows('_AppUsers', rows[2], appUserSchema);
  const audit = parseRows('_AuditLog', rows[3], auditSchema);
  const cards = parseRows('_CardQueue', rows[5], cardWorkflowSchema);
  checkUnique(tasks.map(({ value }) => value.taskId), 'task IDs');
  checkUnique(activities.map(({ value }) => value.activityId), 'activity IDs');
  checkUnique(users.map(({ value }) => value.userId), 'user IDs');
  checkUnique(audit.map(({ value }) => value.auditId), 'audit IDs');
  checkUnique(cards.map(({ value }) => value.contactId), 'card contact IDs');
  for (const { value: card } of cards) {
    if (card.visitTaskId && !tasks.some(({ value }) =>
      value.taskId === card.visitTaskId && value.contactId === card.contactId && value.taskType === 'Visit')) {
      throw new Error('A card contact has a missing or invalid linked visit. Coordinator review is required.');
    }
    if (Boolean(card.cardsCompletedAt) !== Boolean(card.cardsCompletedByUserId)) {
      throw new Error('A card completion record is incomplete. Coordinator review is required.');
    }
  }
  return { sheetIds, tasks, activities, users, cards, audit };
}

type Change = { tab: Tab; row?: number; before?: string[]; cells: string[] };

function append(tab: Tab, value: object): Change {
  return { tab, cells: cellsFor(tab, value) };
}

function replace<T>(tab: Tab, old: Located<T>, value: object): Change {
  return { tab, row: old.row, before: old.cells, cells: cellsFor(tab, value) };
}

async function writeChanges(
  token: string, spreadsheetId: string, state: WorkflowState, changes: Change[], actor: string, identity: GoogleIdentity,
): Promise<void> {
  if (changes.some((change) => change.cells.some((value) => value.startsWith('=')))) {
    throw new Error('Workflow text cannot begin with "=". No changes were made.');
  }
  const now = new Date().toISOString();
  const audits = changes.map((change) => {
    const revisionIndex = headers[change.tab].findIndex((header) => header === 'revision');
    return append('_AuditLog', {
      auditId: crypto.randomUUID(), occurredAt: now, actorUserId: actor, entityType: change.tab,
      entityId: change.cells[0], operation: change.row === undefined ? 'create' : 'update',
      changedFieldNames: headers[change.tab].filter((_, index) => !change.before || change.before[index] !== change.cells[index]).join(','),
      previousRevision: revisionIndex < 0 ? '' : change.before?.[revisionIndex] ?? '',
      newRevision: revisionIndex < 0 ? '' : change.cells[revisionIndex], result: 'submitted',
    });
  });
  changes = [...changes, ...audits];
  const latest = await readWorkflow(token, spreadsheetId);
  const matched = resolveWorkflowUser(latest.users.map(({ value }) => value), identity.email);
  if ((matched.user?.userId ?? `google:${identity.subject}`) !== actor) {
    throw new Error('Your volunteer identity changed before saving. Refresh and review the directory.');
  }
  for (const change of changes) {
    if (state.sheetIds[change.tab] !== latest.sheetIds[change.tab]) throw new Error('Workflow tabs changed. Refresh before saving.');
    if (change.tab === '_AppUsers' && change.cells[1] && latest.users.some(({ value }) =>
      value.userId !== change.cells[0] && normalizeEmail(value.email) === normalizeEmail(change.cells[1]))) {
      throw new Error('This email is already linked to another volunteer. Refresh and review the directory.');
    }
    if (change.row !== undefined) {
      const range = `'${change.tab}'!A${change.row}:Z${change.row}`;
      const row = (await readRange(token, spreadsheetId, range, 'FORMULA'))[0] ?? [];
      const current = headers[change.tab].map((_, index) => row[index] ?? '');
      if (JSON.stringify(current) !== JSON.stringify(change.before)) {
        throw new Error('This workflow record changed or moved. Refresh and review it before saving.');
      }
    } else {
      const current = change.tab === '_FollowUps' ? latest.tasks
        : change.tab === '_ActivityLog' ? latest.activities
          : change.tab === '_AppUsers' ? latest.users
            : change.tab === '_CardQueue' ? latest.cards
              : change.tab === '_AuditLog' ? latest.audit : [];
      if (current.some(({ cells }) => cells[0] === change.cells[0])) {
        throw new Error('This workflow record already exists. Refresh before saving.');
      }
    }
  }
  const requests = changes.map((change) => {
    const values = change.cells.map((value) => ({ userEnteredValue: { stringValue: value } }));
    return change.row === undefined
      ? { appendCells: { sheetId: state.sheetIds[change.tab], rows: [{ values }], fields: 'userEnteredValue' } }
      : { updateCells: {
        start: { sheetId: state.sheetIds[change.tab], rowIndex: change.row - 1, columnIndex: 0 },
        rows: [{ values }], fields: 'userEnteredValue',
      } };
  });
  try {
    await sheetsRequest(token, `${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
      method: 'POST', body: JSON.stringify({ requests }),
    });
    const verified = await readWorkflow(token, spreadsheetId);
    for (const change of changes) {
      const candidates = change.tab === '_FollowUps' ? verified.tasks
        : change.tab === '_ActivityLog' ? verified.activities
          : change.tab === '_AppUsers' ? verified.users
            : change.tab === '_CardQueue' ? verified.cards
              : change.tab === '_AuditLog' ? verified.audit : [];
      if (!candidates.some(({ cells }) => JSON.stringify(cells) === JSON.stringify(change.cells))) {
        throw new Error(`${change.tab} did not contain the expected saved record.`);
      }
    }
  } catch (reason) {
    throw new Error(`${reason instanceof Error ? reason.message : 'Workflow save failed.'} The write may have succeeded; refresh and inspect the records before retrying.`);
  }
}

export type WorkflowData = { tasks: FollowUp[]; activities: Activity[]; users: AppUser[]; cards: CardWorkflow[] };

export class WorkflowSheet {
  constructor(
    private readonly token: string,
    private readonly spreadsheetId: string,
    private readonly identity: GoogleIdentity,
  ) {}

  async list(): Promise<WorkflowData> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    return {
      tasks: state.tasks.map(({ value }) => value),
      activities: state.activities.map(({ value }) => value),
      users: state.users.map(({ value }) => value),
      cards: state.cards.map(({ value }) => value),
    };
  }

  async addUser(name: string, email: string, phone: string, actor: string): Promise<void> {
    const displayName = name.trim();
    if (!displayName) throw new Error('Enter a volunteer name.');
    const state = await readWorkflow(this.token, this.spreadsheetId);
    if (state.users.some(({ value }) => value.displayName.toLocaleLowerCase() === displayName.toLocaleLowerCase())) {
      throw new Error('A volunteer with that name already exists.');
    }
    this.checkDirectoryActor(state, actor);
    const normalizedEmail = this.checkUserEmail(state, email);
    const normalizedPhone = phone.trim();
    const now = new Date().toISOString();
    const user: AppUser = { userId: crypto.randomUUID(), email: normalizedEmail, phone: normalizedPhone, displayName, role: 'volunteer', active: 'true', createdAt: now, updatedAt: now };
    await writeChanges(this.token, this.spreadsheetId, state, [append('_AppUsers', user)], actor, this.identity);
  }

  async updateUserEmail(expected: AppUser, email: string, actor: string): Promise<void> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    this.checkDirectoryActor(state, actor);
    const old = state.users.find(({ value }) => value.userId === expected.userId);
    if (!old || JSON.stringify(old.value) !== JSON.stringify(expected)) {
      throw new Error('This volunteer changed. Refresh and review the directory before saving.');
    }
    const normalizedEmail = this.checkUserEmail(state, email, expected.userId);
    if (normalizedEmail === expected.email) return;
    const updated = appUserSchema.parse({ ...expected, email: normalizedEmail, updatedAt: new Date().toISOString() });
    await writeChanges(this.token, this.spreadsheetId, state, [replace('_AppUsers', old, updated)], actor, this.identity);
  }

  async updateUserPhone(expected: AppUser, phone: string, actor: string): Promise<void> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    this.checkDirectoryActor(state, actor);
    const old = state.users.find(({ value }) => value.userId === expected.userId);
    if (!old || JSON.stringify(old.value) !== JSON.stringify(expected)) {
      throw new Error('This volunteer changed. Refresh and review the directory before saving.');
    }
    const normalizedPhone = phone.trim();
    if (normalizedPhone === expected.phone) return;
    const updated = appUserSchema.parse({ ...expected, phone: normalizedPhone, updatedAt: new Date().toISOString() });
    await writeChanges(this.token, this.spreadsheetId, state, [replace('_AppUsers', old, updated)], actor, this.identity);
  }

  async deleteUser(userId: string, reassignToUserId: string, actor: string): Promise<void> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    this.checkDirectoryActor(state, actor);
    const userToDelete = state.users.find(({ value }) => value.userId === userId);
    const reassignee = state.users.find(({ value }) => value.userId === reassignToUserId);
    if (!userToDelete) throw new Error('Volunteer not found.');
    if (!reassignee) throw new Error('Reassignment volunteer not found.');
    if (reassignee.value.active !== 'true') throw new Error('Reassignment target must be an active volunteer.');
    
    const deletedUser = appUserSchema.parse({ ...userToDelete.value, active: 'false', updatedAt: new Date().toISOString() });
    const changes = [replace('_AppUsers', userToDelete, deletedUser)];
    
    for (const task of state.tasks) {
      if (task.value.assignedToUserId === userId) {
        const updated = followUpSchema.parse({ ...task.value, assignedToUserId: reassignToUserId, updatedAt: new Date().toISOString() });
        changes.push(replace('_FollowUps', task, updated));
      }
    }
    
    await writeChanges(this.token, this.spreadsheetId, state, changes, actor, this.identity);
  }

  private checkDirectoryActor(state: WorkflowState, actor: string): void {
    const matched = resolveWorkflowUser(state.users.map(({ value }) => value), this.identity.email);
    const expected = matched.user?.userId ?? `google:${this.identity.subject}`;
    if (!this.identity.subject || actor !== expected) {
      throw new Error('Your volunteer identity changed. Refresh the directory before saving.');
    }
  }

  private checkUserEmail(state: WorkflowState, email: string, exceptUserId = ''): string {
    const normalized = normalizeEmail(email);
    if (normalized && !z.email().safeParse(normalized).success) throw new Error('Enter a valid Google email address or leave it blank.');
    if (normalized && state.users.some(({ value }) =>
      value.userId !== exceptUserId && normalizeEmail(value.email) === normalized)) {
      throw new Error('This email is already linked to another volunteer. Review the directory before saving.');
    }
    return normalized;
  }

  async createTask(input: Pick<FollowUp, 'contactId' | 'taskType' | 'title' | 'description' | 'assignedToUserId' | 'dueDate' | 'priority'>, actor: string): Promise<void> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    await this.checkReferences(state, input.contactId, actor, input.assignedToUserId);
    const now = new Date().toISOString();
    const task = followUpSchema.parse({
      ...input, title: input.title.trim(), taskId: crypto.randomUUID(), status: 'Open',
      completedAt: '', completedByUserId: '', completionNote: '', createdAt: now,
      createdByUserId: actor, updatedAt: now, revision: '1', deletedAt: '',
    });
    await writeChanges(this.token, this.spreadsheetId, state, [append('_FollowUps', task)], actor, this.identity);
  }

  async saveTask(expected: FollowUp, patch: Partial<Pick<FollowUp, 'assignedToUserId' | 'dueDate' | 'status'>>, actor: string, note = '', nextTitle = ''): Promise<void> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    const old = state.tasks.find(({ value }) => value.taskId === expected.taskId);
    if (!old || JSON.stringify(old.value) !== JSON.stringify(expected)) throw new Error('This task changed. Refresh before saving.');
    await this.checkReferences(state, expected.contactId, actor, patch.assignedToUserId ?? expected.assignedToUserId);
    if (expected.status === 'Completed' || expected.status === 'Cancelled') throw new Error('This task is already closed.');
    const card = state.cards.find(({ value }) => value.visitTaskId === expected.taskId);
    if (card && !card.value.cardsCompletedAt && patch.status !== 'Waiting') {
      throw new Error('This visit must wait until the cards are marked complete.');
    }
    const now = new Date().toISOString();
    const completed = patch.status === 'Completed';
    const task = followUpSchema.parse({
      ...expected, ...patch, updatedAt: now, revision: String(Number(expected.revision) + 1),
      ...(completed ? { completedAt: now, completedByUserId: actor, completionNote: note } : {}),
    });
    const changes: Change[] = [replace('_FollowUps', old, task)];
    if (completed) {
      const activity: Activity = {
        activityId: crypto.randomUUID(), contactId: task.contactId, taskId: task.taskId,
        activityType: task.taskType, occurredAt: now, performedByUserId: actor, method: '',
        summary: note, outcome: '', nextStep: nextTitle.trim(), createdAt: now, createdByUserId: actor,
      };
      changes.push(append('_ActivityLog', activity));
      if (nextTitle.trim()) {
        const next = followUpSchema.parse({
          ...task, taskId: crypto.randomUUID(), title: nextTitle.trim(), description: '',
          assignedToUserId: '', dueDate: '', status: 'Open', completedAt: '', completedByUserId: '',
          completionNote: '', createdAt: now, createdByUserId: actor, updatedAt: now, revision: '1',
        });
        changes.push(append('_FollowUps', next));
      }
    }
    await writeChanges(this.token, this.spreadsheetId, state, changes, actor, this.identity);
  }

  async assignCardVisit(contactId: string, assignee: string, actor: string, alreadyVisited: boolean): Promise<void> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    await this.checkReferences(state, contactId, actor, alreadyVisited ? '' : assignee);
    await this.checkCardContact(contactId);
    if (!alreadyVisited && !assignee) throw new Error('Choose a visitor.');
    const old = state.cards.find(({ value }) => value.contactId === contactId);
    if (old?.value.visitTaskId) throw new Error('A visit has already been recorded for this card contact. Refresh the queue.');
    const now = new Date().toISOString();
    const task = followUpSchema.parse({
      taskId: crypto.randomUUID(), contactId, taskType: 'Visit', title: 'Visit after cards',
      description: '', assignedToUserId: assignee, dueDate: '', priority: 'Normal',
      status: alreadyVisited ? 'Completed' : old?.value.cardsCompletedAt ? 'Open' : 'Waiting',
      completedAt: alreadyVisited ? now : '', completedByUserId: alreadyVisited ? actor : '',
      completionNote: alreadyVisited ? 'Coordinator confirmed a previous visit; this timestamp records the confirmation, not the visit date.' : '',
      createdAt: now, createdByUserId: actor, updatedAt: now, revision: '1', deletedAt: '',
    });
    const card: CardWorkflow = {
      contactId, visitTaskId: task.taskId, cardsCompletedAt: old?.value.cardsCompletedAt ?? '',
      cardsCompletedByUserId: old?.value.cardsCompletedByUserId ?? '',
      revision: old ? String(Number(old.value.revision) + 1) : '1',
    };
    const changes: Change[] = [
      append('_FollowUps', task),
      old ? replace('_CardQueue', old, card) : append('_CardQueue', card),
    ];
    if (alreadyVisited) {
      changes.push(append('_ActivityLog', {
        activityId: crypto.randomUUID(), contactId, taskId: task.taskId, activityType: 'Visit',
        occurredAt: now, performedByUserId: actor, method: '', summary: task.completionNote,
        outcome: '', nextStep: '', createdAt: now, createdByUserId: actor,
      }));
    }
    await writeChanges(this.token, this.spreadsheetId, state, changes, actor, this.identity);
  }

  async completeCards(contactId: string, actor: string): Promise<void> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    await this.checkReferences(state, contactId, actor);
    await this.checkCardContact(contactId);
    const old = state.cards.find(({ value }) => value.contactId === contactId);
    if (old?.value.cardsCompletedAt) throw new Error('Cards are already marked complete.');
    const now = new Date().toISOString();
    const card: CardWorkflow = {
      contactId, visitTaskId: old?.value.visitTaskId ?? '', cardsCompletedAt: now,
      cardsCompletedByUserId: actor, revision: old ? String(Number(old.value.revision) + 1) : '1',
    };
    const changes: Change[] = [old ? replace('_CardQueue', old, card) : append('_CardQueue', card)];
    if (card.visitTaskId) {
      const task = state.tasks.find(({ value }) => value.taskId === card.visitTaskId);
      if (!task || task.value.contactId !== contactId) throw new Error('The linked visit is missing or invalid. Coordinator review is required.');
      if (task.value.status === 'Waiting') {
        changes.push(replace('_FollowUps', task, {
          ...task.value, status: 'Open', updatedAt: now, revision: String(Number(task.value.revision) + 1),
        }));
      }
    }
    await writeChanges(this.token, this.spreadsheetId, state, changes, actor, this.identity);
  }

  async startNewCardCycle(contactId: string, actor: string): Promise<void> {
    const state = await readWorkflow(this.token, this.spreadsheetId);
    await this.checkReferences(state, contactId, actor);
    await this.checkCardContact(contactId);
    const card = state.cards.find(({ value }) => value.contactId === contactId);
    if (!card || !card.value.cardsCompletedAt || !card.value.visitTaskId) {
      throw new Error('Finish the current cards and visit before starting another cycle.');
    }
    const visit = state.tasks.find(({ value }) => value.taskId === card.value.visitTaskId);
    if (!visit || (visit.value.status !== 'Completed' && visit.value.status !== 'Cancelled')) {
      throw new Error('Finish the current visit before starting another card cycle.');
    }
    const next: CardWorkflow = {
      contactId, visitTaskId: '', cardsCompletedAt: '', cardsCompletedByUserId: '',
      revision: String(Number(card.value.revision) + 1),
    };
    await writeChanges(this.token, this.spreadsheetId, state, [replace('_CardQueue', card, next)], actor, this.identity);
  }

  async getEmailSettings(): Promise<EmailSettings | null> {
    throw new Error('Email settings not supported in Google Sheets mode (deprecated). Use local mode instead.');
  }

  async updateEmailSettings(_settings: EmailSettings, _actor: string): Promise<void> {
    throw new Error('Email settings not supported in Google Sheets mode (deprecated). Use local mode instead.');
  }

  private async checkReferences(state: WorkflowState, contactId: string, actor: string, assignee = ''): Promise<void> {
    const contacts = await getLocatedContacts(this.token, this.spreadsheetId);
    if (!contacts.some(({ record }) => record.id === contactId && record.deletedAt === null)) throw new Error('The contact no longer exists.');
    const matched = resolveWorkflowUser(state.users.map(({ value }) => value), this.identity.email);
    if (!matched.user || matched.user.userId !== actor) {
      throw new Error(matched.message || 'Your volunteer identity changed. Refresh and try again.');
    }
    if (assignee && !state.users.some(({ value }) => value.userId === assignee && value.active === 'true')) throw new Error('Choose an active volunteer.');
  }

  private async checkCardContact(contactId: string): Promise<void> {
    const contact = (await getLocatedContacts(this.token, this.spreadsheetId)).find(({ record }) => record.id === contactId);
    if (!contact || contact.record.sendCompassionCards !== 'Yes') {
      throw new Error('This contact is no longer marked for cards. Refresh the Card Queue before continuing.');
    }
  }
}
