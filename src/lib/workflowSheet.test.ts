import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWorkflowTabs, WorkflowSheet } from './workflowSheet';
import { getLocatedContacts } from './contactSheet';
import { readRange, sheetsRequest } from './googleSpike';
import { emptyContact } from '../domain/contact';

vi.mock('./contactSheet', () => ({ getLocatedContacts: vi.fn() }));
vi.mock('./googleSpike', () => ({ readRange: vi.fn(), sheetsRequest: vi.fn() }));

type Cell = { userEnteredValue: { stringValue: string } };
type Request = {
  addSheet?: { properties: { sheetId: number; title: string } };
  updateCells?: { start: { sheetId: number; rowIndex: number }; rows: { values: Cell[] }[] };
  appendCells?: { sheetId: number; rows: { values: Cell[] }[] };
};
const contactId = '13c821a2-3f46-47df-a7c2-1c91286cc31a';
let sheets: Map<number, { title: string; rows: string[][] }>;

beforeEach(() => {
  sheets = new Map();
  vi.mocked(getLocatedContacts).mockResolvedValue([{
    rowNumber: 2, snapshot: [],
    record: { ...emptyContact(), id: contactId, deletedAt: null, type: 'Visitor', sendCompassionCards: 'Yes' },
  }]);
  vi.mocked(readRange).mockImplementation(async (_token, _spreadsheetId, range) => {
    const match = /^'([^']+)'!A(?:(\d+))?:Z/.exec(range);
    if (!match) throw new Error(`Unexpected range: ${range}`);
    const sheet = [...sheets.values()].find((item) => item.title === match[1]);
    if (!sheet) throw new Error('Missing sheet');
    const rows = match[2] ? [sheet.rows[Number(match[2]) - 1] ?? []] : sheet.rows;
    return rows.map((row) => {
      const copy = [...row];
      while (copy.length && !copy[copy.length - 1]) copy.pop();
      return copy;
    });
  });
  vi.mocked(sheetsRequest).mockImplementation(async (_token, _path, init) => {
    if (!init) return { sheets: [...sheets].map(([sheetId, sheet]) => ({ properties: { sheetId, title: sheet.title } })) };
    const body = JSON.parse(String(init.body)) as { requests: Request[] };
    for (const request of body.requests) {
      if (request.addSheet) {
        const { sheetId, title } = request.addSheet.properties;
        sheets.set(sheetId, { title, rows: [] });
      } else if (request.updateCells) {
        const sheet = sheets.get(request.updateCells.start.sheetId);
        if (!sheet) throw new Error('Missing sheet');
        request.updateCells.rows.forEach((row, index) => {
          sheet.rows[request.updateCells!.start.rowIndex + index] = row.values.map((cell) => cell.userEnteredValue.stringValue);
        });
      } else if (request.appendCells) {
        const sheet = sheets.get(request.appendCells.sheetId);
        if (!sheet) throw new Error('Missing sheet');
        sheet.rows.push(...request.appendCells.rows.map((row) => row.values.map((cell) => cell.userEnteredValue.stringValue)));
      }
    }
    return {};
  });
});

async function setup() {
  await createWorkflowTabs('token', 'test-sheet');
  const service = new WorkflowSheet('token', 'test-sheet', { subject: 'subject-1', email: 'coordinator@example.com' });
  await service.addUser('Coordinator', 'coordinator@example.com', '', 'google:subject-1');
  const coordinator = (await service.list()).users[0];
  await service.addUser('Visitor', '', '', coordinator.userId);
  const users = (await service.list()).users;
  return { service, actor: users[0].userId, visitor: users[1].userId };
}

describe('card and visit workflow', () => {
  it('keeps an assigned visit waiting until cards are marked complete', async () => {
    const { service, actor, visitor } = await setup();
    await service.assignCardVisit(contactId, visitor, actor, false);
    let data = await service.list();
    expect(data.tasks[0]).toMatchObject({ assignedToUserId: visitor, status: 'Waiting' });
    await expect(service.saveTask(data.tasks[0], { status: 'Completed' }, actor)).rejects.toThrow('wait until the cards');
    await service.completeCards(contactId, actor);
    data = await service.list();
    expect(data.tasks[0].status).toBe('Open');
    expect(data.cards[0].cardsCompletedByUserId).toBe(actor);
    await service.saveTask(data.tasks[0], { status: 'Completed' }, actor, 'Visited', 'Call again');
    data = await service.list();
    expect(data.tasks[0].status).toBe('Completed');
    expect(data.activities[0]).toMatchObject({ taskId: data.tasks[0].taskId, summary: 'Visited', nextStep: 'Call again' });
    expect(data.tasks[1]).toMatchObject({ title: 'Call again', assignedToUserId: '', dueDate: '', status: 'Open' });
    await service.startNewCardCycle(contactId, actor);
    data = await service.list();
    expect(data.cards[0]).toMatchObject({ cardsCompletedAt: '', visitTaskId: '' });
    expect(data.tasks[0].status).toBe('Completed');
    expect(data.activities).toHaveLength(1);
  });

  it('permits cards to be completed before assigning a visit', async () => {
    const { service, actor, visitor } = await setup();
    await service.completeCards(contactId, actor);
    expect((await service.list()).cards[0].visitTaskId).toBe('');
    await service.assignCardVisit(contactId, visitor, actor, false);
    const data = await service.list();
    expect(data.tasks[0]).toMatchObject({ assignedToUserId: visitor, status: 'Open' });
    await expect(service.assignCardVisit(contactId, visitor, actor, false)).rejects.toThrow('already been recorded');
  });

  it('records an explicit previous-visit confirmation without assuming the visit date', async () => {
    const { service, actor } = await setup();
    await service.assignCardVisit(contactId, '', actor, true);
    const data = await service.list();
    expect(data.tasks[0].status).toBe('Completed');
    expect(data.activities[0].summary).toContain('not the visit date');
    expect(data.cards[0].cardsCompletedAt).toBe('');
  });

  it('rejects stale updates and values that would block later formula checks', async () => {
    const { service, actor } = await setup();
    await service.createTask({
      contactId, taskType: 'Phone Call', title: 'Call', description: '',
      assignedToUserId: '', dueDate: '', priority: 'Normal',
    }, actor);
    const task = (await service.list()).tasks[0];
    await service.saveTask(task, { dueDate: '2026-11-20' }, actor);
    await expect(service.saveTask(task, { status: 'Completed' }, actor)).rejects.toThrow('changed');
    await expect(service.createTask({
      contactId, taskType: 'Phone Call', title: '=not allowed', description: '',
      assignedToUserId: '', dueDate: '', priority: 'Normal',
    }, actor)).rejects.toThrow('cannot begin');
    expect((await service.list()).tasks).toHaveLength(1);
  });

  it('fails closed when an existing workflow tab has an unexpected header', async () => {
    await setup();
    const sheet = [...sheets.values()].find((item) => item.title === '_FollowUps');
    if (!sheet) throw new Error('Missing workflow tab');
    sheet.rows[0][0] = 'unexpected';
    await expect(createWorkflowTabs('token', 'test-sheet')).rejects.toThrow('unexpected headers');
    expect(sheet.rows[0][0]).toBe('unexpected');
  });

  it('links emails without changing existing IDs and rejects duplicates and stale edits', async () => {
    const { service, actor, visitor } = await setup();
    const original = (await service.list()).users.find((user) => user.userId === visitor);
    if (!original) throw new Error('Missing visitor');
    await expect(service.updateUserEmail(original, 'COORDINATOR@example.com', actor)).rejects.toThrow('already linked');
    await service.updateUserEmail(original, ' Visitor@Example.com ', actor);
    const updated = (await service.list()).users.find((user) => user.userId === visitor);
    expect(updated).toMatchObject({ userId: visitor, email: 'visitor@example.com', displayName: 'Visitor' });
    await expect(service.updateUserEmail(original, 'other@example.com', actor)).rejects.toThrow('changed');
  });

  it('refuses to attribute a task when the signed-in email is no longer linked to that volunteer', async () => {
    const { service, actor } = await setup();
    const sheet = [...sheets.values()].find((item) => item.title === '_AppUsers');
    if (!sheet) throw new Error('Missing users tab');
    sheet.rows[1][1] = 'other@example.com';
    await expect(service.createTask({
      contactId, taskType: 'Visit', title: 'Visit', description: '',
      assignedToUserId: '', dueDate: '', priority: 'Normal',
    }, actor)).rejects.toThrow('not linked');
  });
});
