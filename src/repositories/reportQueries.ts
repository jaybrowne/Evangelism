import type { ContactRecord } from '../domain/contact';
import { isOpen, type CardWorkflow, type FollowUp } from '../domain/followUp';
import { dashboardMetrics } from './contactQueries';

function cardCount(value: string): number | undefined {
  const text = value.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) return undefined;
  const count = Number(text.replaceAll(',', ''));
  return Number.isSafeInteger(count) ? count : undefined;
}

function breakdown(values: string[]): Array<{ key: string; label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = value.trim();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].map(([key, count]) => ({ key, label: key || 'Not recorded (blank)', count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function contactReport(contacts: ContactRecord[], today: string) {
  const active = contacts.filter((contact) => contact.deletedAt === null);
  let total = 0;
  let recorded = 0;
  let blank = 0;
  let invalid = 0;
  let overflow = false;
  for (const contact of active) {
    if (!contact.totalCardCount.trim()) {
      blank++;
      continue;
    }
    const value = cardCount(contact.totalCardCount);
    if (value === undefined) {
      invalid++;
      continue;
    }
    recorded++;
    if (!Number.isSafeInteger(total + value)) overflow = true;
    else total += value;
  }
  return {
    ...dashboardMetrics(active, today),
    cardsSent: recorded && !overflow ? total : undefined,
    cardTotalsRecorded: recorded,
    cardTotalsBlank: blank,
    cardTotalsInvalid: invalid,
    cardTotalsOverflow: overflow,
    contactsWithVisitDate: active.filter((contact) => contact.visitDate.trim() !== '').length,
    baptismsRecorded: active.filter((contact) => contact.outcome.trim() === 'Baptized').length,
    outcomes: breakdown(active.map((contact) => contact.outcome)),
    sources: breakdown(active.map((contact) => contact.type)),
  };
}

export function taskReport(contacts: ContactRecord[], tasks: FollowUp[], cards: CardWorkflow[], today: string) {
  const contactIds = new Set(contacts.filter((contact) => contact.deletedAt === null).map((contact) => contact.id));
  const visible = tasks.filter((task) => !task.deletedAt && contactIds.has(task.contactId));
  const open = visible.filter(isOpen);
  const waitingForCards = new Set(cards.filter((card) => !card.cardsCompletedAt).map((card) => card.visitTaskId));
  return {
    open: open.length,
    unassigned: open.filter((task) => !task.assignedToUserId).length,
    overdue: open.filter((task) => task.dueDate && task.dueDate < today && !waitingForCards.has(task.taskId)).length,
    completed: visible.filter((task) => task.status === 'Completed').length,
    completedVisits: visible.filter((task) => task.status === 'Completed' && task.taskType === 'Visit').length,
    missingContacts: tasks.filter((task) => !task.deletedAt && !contactIds.has(task.contactId)).length,
  };
}
