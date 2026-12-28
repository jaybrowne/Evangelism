import { z } from 'zod';

export const taskTypes = [
  'Prayer Card', 'Compassion Card', 'Bible Delivery', 'Visit', 'Transition Visit', 'Phone Call',
  'Text Message', 'Email', 'Bible Study', 'House to House', 'General Follow-up', 'Other',
] as const;
export const taskStatuses = ['Open', 'In Progress', 'Waiting', 'Completed', 'Cancelled'] as const;
export const priorities = ['Low', 'Normal', 'High'] as const;

const dateOnly = z.string().refine((value) => {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid date.');

export const followUpSchema = z.object({
  taskId: z.string().uuid(),
  contactId: z.string().uuid(),
  taskType: z.enum(taskTypes),
  title: z.string().min(1),
  description: z.string(),
  assignedToUserId: z.string(),
  dueDate: dateOnly,
  priority: z.enum(priorities),
  status: z.enum(taskStatuses),
  completedAt: z.string(),
  completedByUserId: z.string(),
  completionNote: z.string(),
  createdAt: z.string().min(1),
  createdByUserId: z.string().min(1),
  updatedAt: z.string().min(1),
  revision: z.string().regex(/^[1-9]\d*$/),
  deletedAt: z.string(),
}).superRefine((task, context) => {
  if (task.status === 'Completed' && (!task.completedAt || !task.completedByUserId)) {
    context.addIssue({ code: 'custom', message: 'A completed task must have a completion date and person.' });
  }
});

export const activitySchema = z.object({
  activityId: z.string().uuid(),
  contactId: z.string().uuid(),
  taskId: z.string(),
  activityType: z.string().min(1),
  occurredAt: z.string().min(1),
  performedByUserId: z.string().min(1),
  method: z.string(),
  summary: z.string(),
  outcome: z.string(),
  nextStep: z.string(),
  createdAt: z.string().min(1),
  createdByUserId: z.string().min(1),
});

export const appUserSchema = z.object({
  userId: z.string().uuid(),
  email: z.string(),
  phone: z.string(),
  displayName: z.string().min(1),
  role: z.enum(['admin', 'coordinator', 'volunteer', 'viewer']),
  active: z.enum(['true', 'false']),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const cardWorkflowSchema = z.object({
  contactId: z.string().uuid(),
  visitTaskId: z.string(),
  cardsCompletedAt: z.string(),
  cardsCompletedByUserId: z.string(),
  revision: z.string().regex(/^[1-9]\d*$/),
});

export type FollowUp = z.infer<typeof followUpSchema>;
export type Activity = z.infer<typeof activitySchema>;
export type AppUser = z.infer<typeof appUserSchema>;
export type CardWorkflow = z.infer<typeof cardWorkflowSchema>;

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isOpen(task: FollowUp): boolean {
  return task.status !== 'Completed' && task.status !== 'Cancelled' && !task.deletedAt;
}

export function sortFollowUps(tasks: FollowUp[], today = localDate()): FollowUp[] {
  const rank = (task: FollowUp) => !task.dueDate ? 3 : task.dueDate < today ? 0 : task.dueDate === today ? 1 : 2;
  return [...tasks].sort((a, b) => rank(a) - rank(b) || a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
}
