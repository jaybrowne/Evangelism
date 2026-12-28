import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { contactDisplayName } from '../../domain/contact';
import { isOpen, localDate, sortFollowUps, taskStatuses, taskTypes, type FollowUp } from '../../domain/followUp';
import { useSheetSession } from '../../hooks/sheetSession';
import { createWorkflowTabs, inspectWorkflow, WorkflowSheet } from '../../lib/workflowSheet';
import { cardQueueCsv } from '../../lib/cardCsv';
import { FollowUpForm } from './FollowUpForm';
import { VolunteerDirectory } from './VolunteerDirectory';
import { SettingsPanel } from '../settings/SettingsPanel';
import { resolveWorkflowUser } from '../../domain/workflowIdentity';
import { localActor } from '../../repositories/LocalRepository';
import type { WorkflowRepository } from '../../repositories/WorkflowRepository';

export function WorkflowPage({ kind }: { kind: 'cards' | 'followups' }) {
  const spreadsheetId = import.meta.env.VITE_GOOGLE_SPREADSHEET_ID;
  const { session, repository, workflowRepository, mode } = useSheetSession();
  const queryClient = useQueryClient();
  const workflowWritePending = useIsMutating({ mutationKey: ['workflow-write'] }) > 0;
  const service = useMemo(() => mode === 'local' ? workflowRepository : session && spreadsheetId ? new WorkflowSheet(session.token, spreadsheetId, session.identity) : undefined, [mode, session, spreadsheetId, workflowRepository]);
  const [queue, setQueue] = useState('All open');
  const [filterType, setFilterType] = useState('');
  const [filterOwner, setFilterOwner] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [cardAssignees, setCardAssignees] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [completionTask, setCompletionTask] = useState<FollowUp>();
  const [completionNote, setCompletionNote] = useState('');
  const [nextTitle, setNextTitle] = useState('');

  const workflow = useQuery({
    queryKey: ['workflow', mode],
    queryFn: () => {
      if (!service) throw new Error('Sign in to the test spreadsheet to use workflow.');
      return service.list();
    },
    enabled: Boolean(service),
    retry: false,
  });
  const contacts = useQuery({
    queryKey: ['contacts', mode, {}],
    queryFn: () => repository.listContacts(),
    enabled: Boolean(service),
  });
  const emailSettings = useQuery({
    queryKey: ['email-settings', mode],
    queryFn: () => {
      if (!service) throw new Error('Service unavailable');
      return service.getEmailSettings();
    },
    enabled: mode === 'local' && Boolean(service),
  });
  const emailMutation = useMutation({
    mutationFn: (settings: Parameters<WorkflowRepository['updateEmailSettings']>[0]) => {
      if (!service) throw new Error('Service unavailable');
      return service.updateEmailSettings(settings, actor || localActor);
    },
    onSuccess: async () => {
      setMessage('Email settings saved.');
      await queryClient.invalidateQueries({ queryKey: ['email-settings'] });
      setTimeout(() => setMessage(''), 3000);
    },
  });
  const mutation = useMutation({
    mutationKey: ['workflow-write'],
    mutationFn: (action: () => Promise<void>) => action(),
    onSuccess: async () => {
      setMessage(mode === 'local' ? 'Saved.' : 'Saved and verified.');
      await queryClient.invalidateQueries({ queryKey: ['workflow'] });
    },
  });
  const completionMutation = useMutation({
    mutationKey: ['workflow-write'],
    mutationFn: ({ task, user, note, next }: { task: FollowUp; user: string; note: string; next: string }) => {
      if (!service) throw new Error('Sign in to complete a follow-up.');
      return service.saveTask(task, { status: 'Completed' }, user, note, next);
    },
    onSuccess: async () => {
      setCompletionTask(undefined);
      setCompletionNote('');
      setNextTitle('');
      setMessage(mode === 'local' ? 'Follow-up completed. Choose Completed to view it.' : 'Follow-up completed and verified. Choose Completed to view it.');
      await queryClient.invalidateQueries({ queryKey: ['workflow'] });
    },
  });
  const setup = useMutation({
    mutationFn: async () => {
      if (!session || !spreadsheetId) throw new Error('Sign in first.');
      const missing = await inspectWorkflow(session.token, spreadsheetId);
      if (!missing.length) {
        await queryClient.invalidateQueries({ queryKey: ['workflow'] });
        return;
      }
      if (!window.confirm(`Confirm the synthetic test workbook has a separate backup and other editors are not changing it. Create these tabs: ${missing.join(', ')}?`)) return;
      await createWorkflowTabs(session.token, spreadsheetId);
      await queryClient.invalidateQueries({ queryKey: ['workflow'] });
      setMessage('Workflow tabs created and verified.');
    },
  });

  if (!service || (!session && mode !== 'local')) {
    return <section className="page"><h1>{kind === 'cards' ? 'Card Queue' : 'Follow-up Queue'}</h1><p>Workflow storage is unavailable.</p></section>;
  }
  const activeUsers = workflow.data?.users.filter((user) => user.active === 'true') ?? [];
  const identity = session ? resolveWorkflowUser(workflow.data?.users ?? [], session.identity.email) : undefined;
  const actor = mode === 'local' ? localActor : identity?.user?.userId ?? '';
  const allContacts = contacts.data ?? [];
  const cardContacts = allContacts.filter((contact) => contact.sendCompassionCards === 'Yes');
  const taskName = (id: string) => activeUsers.find((user) => user.userId === id)?.displayName ?? (id ? 'Unknown or inactive volunteer' : 'Unassigned');
  const ready = Boolean(actor && !workflowWritePending);
  const isBlocked = (task: FollowUp) => Boolean(workflow.data?.cards.some((card) =>
    card.visitTaskId === task.taskId && !card.cardsCompletedAt));

  function run(action: () => Promise<void>) {
    setMessage('');
    mutation.mutate(action);
  }

  function saveTask(task: FollowUp, patch: Parameters<WorkflowRepository['saveTask']>[1], note = '', nextTitle = '') {
    run(() => service!.saveTask(task, patch, actor, note, nextTitle));
  }

  function exportCards() {
    const blob = new Blob([cardQueueCsv(cardContacts)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'card-queue.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const tasks = sortFollowUps(workflow.data?.tasks ?? []).filter((task) => {
    if (task.deletedAt) return false;
    if (queue === 'All open' && !isOpen(task)) return false;
    if (queue === 'My tasks' && (!isOpen(task) || task.assignedToUserId !== actor || !actor)) return false;
    if (queue === 'Unassigned' && (!isOpen(task) || task.assignedToUserId)) return false;
    if (queue === 'Overdue' && (!isOpen(task) || isBlocked(task) || !task.dueDate || task.dueDate >= localDate())) return false;
    if (queue === 'Due today' && (!isOpen(task) || isBlocked(task) || task.dueDate !== localDate())) return false;
    if (queue === 'Upcoming' && (!isOpen(task) || isBlocked(task) || !task.dueDate || task.dueDate <= localDate())) return false;
    if (queue === 'Completed' && task.status !== 'Completed') return false;
    return (!filterType || task.taskType === filterType)
      && (!filterOwner || task.assignedToUserId === filterOwner)
      && (!filterStatus || task.status === filterStatus)
      && (!filterDate || task.dueDate === filterDate);
  });

  return (
    <section className={`page${kind === 'cards' ? ' card-queue-page' : ''}`}>
      <div className="page-heading"><div>
        <p className="eyebrow">WORKFLOW</p>
        <h1>{kind === 'cards' ? 'Card Queue' : 'Follow-up Queue'}</h1>
        <p className="page-subtitle">Tasks and visits are saved on this computer.</p>
      </div></div>
      {workflow.error && <div className="form-section">
        <p className="form-error" role="alert">{workflow.error.message}</p>
        {mode !== 'local' && <><button className="button button-secondary" disabled={setup.isPending} onClick={() => setup.mutate()}>Inspect / set up workflow tabs</button>
        <p className="muted-copy">Setup requires a separate backup and creates only missing app-owned tabs after inspection.</p></>}
      </div>}
      {setup.error && <p className="form-error" role="alert">{setup.error.message}</p>}
      {contacts.error && <p className="form-error" role="alert">{contacts.error.message}</p>}
      {mutation.error && <p className="form-error" role="alert">{mutation.error.message}</p>}
      {completionMutation.error && <p className="form-error" role="alert">{completionMutation.error.message}</p>}
      {message && <p role="status">{message}</p>}
      {(workflow.isPending || contacts.isPending) && <p>Loading workflow…</p>}
      {workflow.data && contacts.data && <>
        <div className="form-section workflow-settings">
          <p>{mode === 'local' ? 'Actions are recorded as this local device.' : `Signed in as ${session?.identity.email ?? ''}${identity?.user ? ` · ${identity.user.displayName}` : ''}`}</p>
          {identity?.message && <p className="form-error" role="alert">{identity.message}</p>}
        </div>
        <VolunteerDirectory users={workflow.data.users} service={service}
          auditActor={actor || `google:${session?.identity.subject ?? ''}`}
          disabled={workflowWritePending} />
        {mode === 'local' && <>
          {emailSettings.error && <p className="form-error" role="alert">{emailSettings.error.message}</p>}
          {emailMutation.error && <p className="form-error" role="alert">{emailMutation.error.message}</p>}
          <SettingsPanel settings={emailSettings.data ?? null} onSave={(settings) => emailMutation.mutateAsync(settings)} disabled={emailMutation.isPending} />
        </>}
        {kind === 'cards' ? <>
          <div className="spike-actions workflow-print-hidden">
            <button type="button" className="button button-secondary" onClick={() => window.print()}>Print card queue</button>
            <button type="button" className="button button-secondary" onClick={exportCards}>Export CSV</button>
          </div>
          <p className="muted-copy workflow-print-hidden">Printed and exported lists contain private contact information.</p>
          <div className="table-shell"><table className="contacts-table">
            <thead><tr><th>Contact</th><th>Card type / address</th><th>Card counts</th><th>Visit</th><th className="workflow-print-hidden">Actions</th></tr></thead>
            <tbody>{cardContacts.map((contact) => {
              const card = workflow.data.cards.find((item) => item.contactId === contact.id);
              const visit = workflow.data.tasks.find((item) => item.taskId === card?.visitTaskId);
              return <tr key={contact.id}>
                <td><Link className="contact-name" to={`/contacts/${contact.id}`}>{contactDisplayName(contact)}</Link><span className="table-secondary">Recorded visit date: {contact.visitDate || '—'}</span></td>
                <td>{contact.cardTypes || '—'}<span className="table-secondary">{contact.address || 'No address recorded'}</span></td>
                <td>Weeks 1–3: {[contact.cardsWeek1, contact.cardsWeek2, contact.cardsWeek3].map((value) => value || '0').join(' / ')}<span className="table-secondary">Additional: {contact.additionalCards || '0'} · Total: {contact.totalCardCount || '—'}</span></td>
                <td>{visit ? `${visit.status} · ${taskName(visit.assignedToUserId)}` : 'Visitor needs assignment'}
                  {visit && isOpen(visit) && !visit.assignedToUserId && <span className="table-secondary">Visitor needs assignment</span>}
                  <span className="table-secondary">{card?.cardsCompletedAt ? 'Cards marked complete' : 'Cards not marked complete'}</span></td>
                <td className="workflow-print-hidden">
                  {!visit && <div className="form-field">
                    <label htmlFor={`visitor-${contact.id}`}>Assign visitor</label>
                    <select id={`visitor-${contact.id}`} value={cardAssignees[contact.id] ?? ''} onChange={(event) => setCardAssignees({ ...cardAssignees, [contact.id]: event.target.value })}>
                      <option value="">Choose visitor</option>{activeUsers.map((user) => <option key={user.userId} value={user.userId}>{user.displayName}</option>)}
                    </select>
                    <button className="button button-secondary" disabled={!ready || !cardAssignees[contact.id]} onClick={() => run(() => service.assignCardVisit(contact.id, cardAssignees[contact.id], actor, false))}>Assign visit</button>
                    <button className="button button-secondary" disabled={!ready} onClick={() => {
                      if (window.confirm('Mark this visit as already complete? The recorded visit date is a clue, not proof.')) run(() => service.assignCardVisit(contact.id, '', actor, true));
                    }}>Mark visit already complete</button>
                  </div>}
                  {!card?.cardsCompletedAt && <button className="button button-secondary" disabled={!ready} onClick={() => {
                    if (window.confirm('Have all cards been sent? This will make an assigned waiting visit ready.')) run(() => service.completeCards(contact.id, actor));
                  }}>Mark cards complete</button>}
                  {card?.cardsCompletedAt && visit && !isOpen(visit) && <button className="button button-secondary" disabled={!ready} onClick={() => {
                    if (window.confirm('Start a new card cycle? The previous visit and activity history will be retained.')) run(() => service.startNewCardCycle(contact.id, actor));
                  }}>Start new card cycle</button>}
                </td>
              </tr>;
            })}</tbody>
          </table></div>
          {cardContacts.length === 0 && <p className="table-footer">No contacts are marked for cards.</p>}
        </> : <>
          <FollowUpForm service={service} actor={actor} users={activeUsers} contacts={allContacts} disabled={workflowWritePending} local={mode === 'local'} />
          <div className="filter-bar">
            <label className="filter-control">Queue <select value={queue} onChange={(event) => setQueue(event.target.value)}>{['All open', ...(mode === 'local' ? [] : ['My tasks']), 'Unassigned', 'Overdue', 'Due today', 'Upcoming', 'Completed'].map((value) => <option key={value}>{value}</option>)}</select></label>
            <label className="filter-control">Type <select value={filterType} onChange={(event) => setFilterType(event.target.value)}><option value="">All</option>{taskTypes.map((value) => <option key={value}>{value}</option>)}</select></label>
            <label className="filter-control">Owner <select value={filterOwner} onChange={(event) => setFilterOwner(event.target.value)}><option value="">All</option>{activeUsers.map((user) => <option key={user.userId} value={user.userId}>{user.displayName}</option>)}</select></label>
            <label className="filter-control">Status <select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}><option value="">All</option>{taskStatuses.map((value) => <option key={value}>{value}</option>)}</select></label>
            <label className="filter-control">Due <input type="date" value={filterDate} onChange={(event) => setFilterDate(event.target.value)} /></label>
          </div>
          <div className="table-shell"><table className="contacts-table"><thead><tr><th>Contact</th><th>Task</th><th>Assigned</th><th>Due</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{tasks.map((task) => {
              const contact = allContacts.find((item) => item.id === task.contactId);
              const blocked = isBlocked(task);
              return <tr key={task.taskId}>
                <td>{contact ? <Link className="contact-name" to={`/contacts/${contact.id}`}>{contactDisplayName(contact)}</Link> : 'Contact missing — coordinator review required'}</td>
                <td>{task.title}<span className="table-secondary">{task.taskType} · {task.priority}{task.description ? ` · ${task.description}` : ''}</span></td>
                <td>{isOpen(task) ? <select aria-label={`Assign ${task.title}`} disabled={!ready || !contact} value={task.assignedToUserId} onChange={(event) => saveTask(task, { assignedToUserId: event.target.value, ...(blocked ? { status: 'Waiting' } : {}) })}><option value="">Unassigned</option>{activeUsers.map((user) => <option key={user.userId} value={user.userId}>{user.displayName}</option>)}</select> : taskName(task.assignedToUserId)}</td>
                <td>{isOpen(task) ? <input aria-label={`Due date for ${task.title}`} type="date" disabled={!ready || !contact} value={task.dueDate} onChange={(event) => saveTask(task, { dueDate: event.target.value, ...(blocked ? { status: 'Waiting' } : {}) })} /> : task.dueDate || '—'}</td>
                <td>{task.status}{blocked && <span className="table-secondary">Waiting for cards</span>}</td>
                <td>{isOpen(task) && !blocked && <>
                  {task.status !== 'In Progress' && <button className="text-button" disabled={!ready || !contact} onClick={() => saveTask(task, { status: 'In Progress' })}>Start</button>}
                  <button className="text-button" disabled={!ready || !contact} onClick={() => {
                    completionMutation.reset();
                    setMessage('');
                    setCompletionTask(task);
                    setCompletionNote('');
                    setNextTitle('');
                  }}>Complete</button>
                  {!actor && <span className="table-secondary">A coordinator must link your Google email in the volunteer directory.</span>}
                  {!contact && <span className="table-secondary">The contact must be restored before this task can be completed.</span>}
                  {completionTask?.taskId === task.taskId && <form className="completion-form" onSubmit={(event) => {
                    event.preventDefault();
                    if (!ready || !contact) return;
                    setMessage('');
                    completionMutation.mutate({ task: completionTask, user: actor, note: completionNote, next: nextTitle });
                  }}>
                    <strong>Complete {task.title}</strong>
                    <div className="form-field"><label htmlFor={`completion-note-${task.taskId}`}>Completion note (optional)</label>
                      <textarea id={`completion-note-${task.taskId}`} value={completionNote} onChange={(event) => setCompletionNote(event.target.value)} />
                    </div>
                    <div className="form-field"><label htmlFor={`next-title-${task.taskId}`}>Next task title (optional)</label>
                      <input id={`next-title-${task.taskId}`} value={nextTitle} onChange={(event) => setNextTitle(event.target.value)} />
                      <span className="field-hint">Creates an unassigned task of the same type with no due date.</span>
                    </div>
                    {completionMutation.error && <p className="form-error">{completionMutation.error.message}</p>}
                    {completionMutation.isPending && <p role="status">Saving completion…</p>}
                    <div className="spike-actions">
                      <button className="button button-primary" disabled={!ready || !contact}>Confirm completion</button>
                      <button className="button button-secondary" type="button" disabled={completionMutation.isPending} onClick={() => {
                        completionMutation.reset();
                        setCompletionTask(undefined);
                      }}>Cancel</button>
                    </div>
                  </form>}
                </>}</td>
              </tr>;
            })}</tbody>
          </table></div>
          {tasks.length === 0 && <p className="table-footer">No follow-ups match this view.</p>}
        </>}
      </>}
    </section>
  );
}
