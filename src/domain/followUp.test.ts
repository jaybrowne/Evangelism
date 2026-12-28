import { describe, expect, it } from 'vitest';
import { followUpSchema, sortFollowUps, type FollowUp } from './followUp';

const task: FollowUp = {
  taskId: '4a86ec34-e162-4a46-83c4-b96d944dfaba',
  contactId: '13c821a2-3f46-47df-a7c2-1c91286cc31a',
  taskType: 'Visit',
  title: 'Visit',
  description: '',
  assignedToUserId: '',
  dueDate: '',
  priority: 'Normal',
  status: 'Open',
  completedAt: '',
  completedByUserId: '',
  completionNote: '',
  createdAt: '2026-11-19T12:00:00Z',
  createdByUserId: 'coordinator',
  updatedAt: '2026-11-19T12:00:00Z',
  revision: '1',
  deletedAt: '',
};

describe('follow-up rules', () => {
  it('sorts overdue, today, future, then undated tasks', () => {
    const tasks = ['', '2026-11-21', '2026-11-19', '2026-11-18'].map((dueDate) => ({ ...task, dueDate }));
    expect(sortFollowUps(tasks, '2026-11-19').map((item) => item.dueDate))
      .toEqual(['2026-11-18', '2026-11-19', '2026-11-21', '']);
  });

  it('rejects invalid dates and completion without a person and time', () => {
    expect(followUpSchema.safeParse({ ...task, dueDate: '2026-02-30' }).success).toBe(false);
    expect(followUpSchema.safeParse({ ...task, status: 'Completed' }).success).toBe(false);
  });
});
