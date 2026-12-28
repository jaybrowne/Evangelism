import { describe, expect, it } from 'vitest';
import { emptyContact, type ContactRecord } from '../domain/contact';
import type { CardWorkflow, FollowUp } from '../domain/followUp';
import { contactReport, taskReport } from './reportQueries';

function contact(id: string, patch: Partial<ContactRecord> = {}): ContactRecord {
  return { ...emptyContact(), id, type: 'Visitor', deletedAt: null, ...patch };
}

function task(id: string, patch: Partial<FollowUp> = {}): FollowUp {
  return {
    taskId: id, contactId: 'one', taskType: 'Visit', title: 'Visit', description: '',
    assignedToUserId: '', dueDate: '', priority: 'Normal', status: 'Open',
    completedAt: '', completedByUserId: '', completionNote: '', createdAt: '2026-01-01',
    createdByUserId: 'user', updatedAt: '2026-01-01', revision: '1', deletedAt: '', ...patch,
  };
}

describe('contact reports', () => {
  it('counts recorded outcomes and visit dates and reports missing or invalid card totals', () => {
    const report = contactReport([
      contact('one', { totalCardCount: '1,200', visitDate: '1/8/2026', outcome: 'Baptized', needVisit: 'Yes' }),
      contact('two', { totalCardCount: '5', bibleStudyStatus: 'Yes', sendCompassionCards: 'Yes', type: 'Referral' }),
      contact('three', { totalCardCount: '#REF!', outcome: 'Member Restored' }),
      contact('four'),
      contact('deleted', { totalCardCount: '100', visitDate: '1/1/2026', outcome: 'Baptized', deletedAt: '2026-02-01' }),
    ], '2026-11-19');
    expect(report).toMatchObject({
      cardsSent: 1205, cardTotalsRecorded: 2, cardTotalsBlank: 1, cardTotalsInvalid: 1,
      contactsWithVisitDate: 1, baptismsRecorded: 1, totalContacts: 4, visitsNeeded: 1,
      activeStudies: 1, cardsRequested: 1,
    });
    expect(report.outcomes).toContainEqual({ key: 'Baptized', label: 'Baptized', count: 1 });
    expect(report.sources).toContainEqual({ key: 'Referral', label: 'Referral', count: 1 });
  });

  it('does not present an unknown or unsafe card total as zero', () => {
    expect(contactReport([contact('one')], '2026-11-19').cardsSent).toBeUndefined();
    expect(contactReport([contact('one', { totalCardCount: '0' })], '2026-11-19').cardsSent).toBe(0);
    const overflow = contactReport([
      contact('one', { totalCardCount: String(Number.MAX_SAFE_INTEGER) }),
      contact('two', { totalCardCount: '1' }),
    ], '2026-11-19');
    expect(overflow.cardsSent).toBeUndefined();
    expect(overflow.cardTotalsOverflow).toBe(true);
  });
});

describe('follow-up reports', () => {
  it('excludes missing contacts and visits waiting for cards from overdue tasks', () => {
    const cards: CardWorkflow[] = [{
      contactId: 'one', visitTaskId: 'waiting', cardsCompletedAt: '', cardsCompletedByUserId: '', revision: '1',
    }];
    const report = taskReport([contact('one')], [
      task('waiting', { dueDate: '2026-11-01', status: 'Waiting' }),
      task('late', { dueDate: '2026-11-18', assignedToUserId: 'user' }),
      task('completed', { status: 'Completed' }),
      task('missing', { contactId: 'missing', dueDate: '2026-11-01' }),
      task('deleted', { deletedAt: '2026-01-01' }),
    ], cards, '2026-11-19');
    expect(report).toEqual({ open: 2, unassigned: 1, overdue: 1, completed: 1, completedVisits: 1, missingContacts: 1 });
  });
});
