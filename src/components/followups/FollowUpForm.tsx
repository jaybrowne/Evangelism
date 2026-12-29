import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { contactDisplayName, type ContactRecord } from '../../domain/contact';
import { priorities, taskTypes, type AppUser, type FollowUp } from '../../domain/followUp';
import { useToast } from '../../contexts/ToastContext';
import type { WorkflowRepository } from '../../repositories/WorkflowRepository';

type Props = {
  service: WorkflowRepository;
  actor: string;
  users: AppUser[];
  disabled?: boolean;
  local?: boolean;
} & ({ contactId: string; contacts?: never } | { contacts: ContactRecord[]; contactId?: never });

export function FollowUpForm({ service, actor, users, disabled, local, contactId: fixedContactId, contacts }: Props) {
  const id = useId();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const workflowWritePending = useIsMutating({ mutationKey: ['workflow-write'] }) > 0;
  const [selectedContactId, setSelectedContactId] = useState('');
  const [taskType, setTaskType] = useState<FollowUp['taskType']>('General Follow-up');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignee, setAssignee] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<FollowUp['priority']>('Normal');
  const contactId = fixedContactId ?? selectedContactId;
  const mutation = useMutation({
    mutationKey: ['workflow-write'],
    mutationFn: () => service.createTask({
      contactId, taskType, title, description, assignedToUserId: assignee, dueDate, priority,
    }, actor),
    onSuccess: async () => {
      setTitle('');
      setDescription('');
      setDueDate('');
      addToast(local ? 'Follow-up saved.' : 'Follow-up saved and verified.', 'success');
      await queryClient.invalidateQueries({ queryKey: ['workflow'] });
    },
  });
  const missing = [
    !actor && 'ask a coordinator to link your Google email in the volunteer directory',
    !contactId && 'select a contact',
    !title.trim() && 'enter a title',
  ].filter(Boolean);
  const unavailableReason = mutation.isPending
    ? 'Saving follow-up…'
    : disabled || workflowWritePending
      ? 'Wait for the other action to finish.'
      : missing.length ? `To add a follow-up, ${missing.join(', ')}.` : '';

  return <form className="form-section contact-form" onSubmit={(event) => {
    event.preventDefault();
    if (unavailableReason) return;
    mutation.mutate();
  }}>
    <h2>New follow-up</h2>
    {mutation.error && <p className="form-error" role="alert">{mutation.error.message}</p>}
    <div className="form-grid">
      {contacts && <div className="form-field"><label htmlFor={`${id}-contact`}>Contact</label><select required id={`${id}-contact`} value={selectedContactId} onChange={(event) => setSelectedContactId(event.target.value)}><option value="">Choose contact</option>{contacts.map((contact) => <option key={contact.id} value={contact.id}>{contactDisplayName(contact)}</option>)}</select></div>}
      <div className="form-field"><label htmlFor={`${id}-type`}>Type</label><select id={`${id}-type`} value={taskType} onChange={(event) => setTaskType(event.target.value as FollowUp['taskType'])}>{taskTypes.map((value) => <option key={value}>{value}</option>)}</select></div>
      <div className="form-field"><label htmlFor={`${id}-title`}>Title</label><input id={`${id}-title`} required value={title} onChange={(event) => setTitle(event.target.value)} /></div>
      <div className="form-field"><label htmlFor={`${id}-assignee`}>Assigned to</label><select id={`${id}-assignee`} value={assignee} onChange={(event) => setAssignee(event.target.value)}><option value="">Unassigned</option>{users.map((user) => <option key={user.userId} value={user.userId}>{user.displayName}</option>)}</select></div>
      <div className="form-field"><label htmlFor={`${id}-due`}>Due date (optional)</label><input id={`${id}-due`} type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></div>
      <div className="form-field"><label htmlFor={`${id}-priority`}>Priority</label><select id={`${id}-priority`} value={priority} onChange={(event) => setPriority(event.target.value as FollowUp['priority'])}>{priorities.map((value) => <option key={value}>{value}</option>)}</select></div>
      <div className="form-field span-two"><label htmlFor={`${id}-description`}>Details</label><textarea id={`${id}-description`} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
    </div>
    {unavailableReason && <p className="field-hint" id={`${id}-unavailable`}>{unavailableReason}</p>}
    <button className="button button-primary" disabled={Boolean(unavailableReason)}
      aria-describedby={unavailableReason ? `${id}-unavailable` : undefined}
      aria-busy={mutation.isPending}>Add follow-up</button>
  </form>;
}
