import type { Activity, AppUser, CardWorkflow, FollowUp } from '../domain/followUp';
import type { EmailSettings } from '../domain/emailSettings';

export interface WorkflowRepository {
  list(): Promise<{ tasks: FollowUp[]; activities: Activity[]; users: AppUser[]; cards: CardWorkflow[] }>;
  addUser(name: string, email: string, phone: string, actor: string): Promise<void>;
  updateUserEmail(expected: AppUser, email: string, actor: string): Promise<void>;
  updateUserPhone(expected: AppUser, phone: string, actor: string): Promise<void>;
  deleteUser(userId: string, reassignToUserId: string, actor: string): Promise<void>;
  createTask(input: Pick<FollowUp, 'contactId' | 'taskType' | 'title' | 'description' | 'assignedToUserId' | 'dueDate' | 'priority'>, actor: string): Promise<void>;
  saveTask(expected: FollowUp, patch: Partial<Pick<FollowUp, 'assignedToUserId' | 'dueDate' | 'status'>>, actor: string, note?: string, nextTitle?: string): Promise<void>;
  assignCardVisit(contactId: string, assignee: string, actor: string, alreadyVisited: boolean): Promise<void>;
  completeCards(contactId: string, actor: string): Promise<void>;
  startNewCardCycle(contactId: string, actor: string): Promise<void>;
  getEmailSettings(): Promise<EmailSettings | null>;
  updateEmailSettings(settings: EmailSettings, actor: string): Promise<void>;
}
