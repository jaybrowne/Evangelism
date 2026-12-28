import { z } from 'zod';
import { contactSchema } from '../domain/contact';
import { activitySchema, appUserSchema, cardWorkflowSchema, followUpSchema } from '../domain/followUp';
import { emailSettingsSchema } from '../domain/emailSettings';

export const localDataSchema = z.strictObject({
  version: z.literal(1),
  revision: z.number().int().nonnegative(),
  contacts: z.array(contactSchema.extend({ id: z.string().uuid(), deletedAt: z.string().nullable() }).strict()),
  tasks: z.array(followUpSchema.strict()),
  activities: z.array(activitySchema.strict()),
  users: z.array(appUserSchema.strict()),
  cards: z.array(cardWorkflowSchema.strict()),
  emailSettings: emailSettingsSchema.nullable(),
  audit: z.array(z.strictObject({
    auditId: z.string().uuid(), occurredAt: z.string().min(1), actor: z.string().min(1),
    entityType: z.string().min(1), entityId: z.string().min(1),
    operation: z.enum(['create', 'update']), changedFields: z.array(z.string()),
  })),
}).superRefine((data, context) => {
  for (const [label, ids] of [
    ['contact', data.contacts.map((contact) => contact.id)],
    ['task', data.tasks.map((task) => task.taskId)],
    ['activity', data.activities.map((activity) => activity.activityId)],
    ['user', data.users.map((user) => user.userId)],
    ['card', data.cards.map((card) => card.contactId)],
    ['audit', data.audit.map((entry) => entry.auditId)],
  ] as const) {
    if (new Set(ids).size !== ids.length) {
      context.addIssue({ code: 'custom', message: `Duplicate ${label} IDs in local data.` });
    }
  }
  for (const card of data.cards) {
    if (Boolean(card.cardsCompletedAt) !== Boolean(card.cardsCompletedByUserId)
      || (card.visitTaskId && !data.tasks.some((task) =>
        task.taskId === card.visitTaskId && task.contactId === card.contactId && task.taskType === 'Visit'))) {
      context.addIssue({ code: 'custom', message: 'Invalid card workflow in local data.' });
    }
  }
});

export type LocalData = z.infer<typeof localDataSchema>;

export function emptyLocalData(): LocalData {
  return { version: 1, revision: 0, contacts: [], tasks: [], activities: [], users: [], cards: [], emailSettings: null, audit: [] };
}

export interface LocalDataStore {
  read(): Promise<LocalData>;
  write(data: LocalData): Promise<void>;
}

