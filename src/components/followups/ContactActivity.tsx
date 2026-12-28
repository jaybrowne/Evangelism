import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSheetSession } from '../../hooks/sheetSession';
import { WorkflowSheet } from '../../lib/workflowSheet';
import { FollowUpForm } from './FollowUpForm';
import { resolveWorkflowUser } from '../../domain/workflowIdentity';
import { localActor } from '../../repositories/LocalRepository';

export function ContactActivity({ contactId }: { contactId: string }) {
  const { session, mode, workflowRepository } = useSheetSession();
  const spreadsheetId = import.meta.env.VITE_GOOGLE_SPREADSHEET_ID;
  const service = useMemo(() => mode === 'local' ? workflowRepository : session && spreadsheetId
    ? new WorkflowSheet(session.token, spreadsheetId, session.identity) : undefined, [mode, session, spreadsheetId, workflowRepository]);
  const [adding, setAdding] = useState(false);
  const workflow = useQuery({
    queryKey: ['workflow', mode],
    queryFn: () => {
      if (!service) throw new Error('Sign in to view workflow.');
      return service.list();
    },
    enabled: Boolean(service),
    retry: false,
  });
  if (!service || (!session && mode !== 'local')) return <p className="muted-copy">Follow-ups are unavailable.</p>;
  if (workflow.isPending) return <p>Loading follow-up history…</p>;
  if (workflow.error) return <div>
    <p className="form-error" role="alert">Follow-up history unavailable: {workflow.error.message}</p>
    <Link className="text-link" to="/follow-ups">Open Follow-up Queue</Link>
  </div>;
  const users = workflow.data.users.filter((user) => user.active === 'true');
  const identity = session ? resolveWorkflowUser(workflow.data.users, session.identity.email) : undefined;
  const activities = workflow.data.activities.filter((item) => item.contactId === contactId)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const tasks = workflow.data.tasks.filter((item) => item.contactId === contactId && !item.deletedAt);
  return <section className="form-section">
    <h2>Follow-ups and activity</h2>
    <p><Link className="text-link" to="/follow-ups">Manage follow-ups</Link> · <Link className="text-link" to="/cards">Card Queue</Link></p>
    <button className="button button-secondary" type="button" onClick={() => setAdding(!adding)}>
      {adding ? 'Close follow-up form' : 'Add follow-up'}
    </button>
    {adding && <div className="contact-followup">
      <p>{mode === 'local' ? 'Actions are recorded as this local device.' : `Signed in as ${session?.identity.email ?? ''}${identity?.user ? ` · ${identity.user.displayName}` : ''}`}</p>
      {identity?.message && <p className="form-error" role="alert">{identity.message} <Link className="text-link" to="/follow-ups">Open volunteer directory</Link></p>}
      <FollowUpForm service={service} actor={mode === 'local' ? localActor : identity?.user?.userId ?? ''} users={users} contactId={contactId} local={mode === 'local'} />
    </div>}
    {tasks.length === 0 ? <p>No follow-up tasks recorded.</p> : <ul>{tasks.map((task) =>
      <li key={task.taskId}>{task.title} — {task.status}{task.dueDate ? `, due ${task.dueDate}` : ''}</li>)}</ul>}
    {activities.length === 0 ? <p>No activity recorded.</p> : <ul>{activities.map((activity) =>
      <li key={activity.activityId}>{activity.occurredAt} · {activity.activityType}
        {` · ${activity.performedByUserId === localActor ? 'Local device' : workflow.data.users.find((user) => user.userId === activity.performedByUserId)?.displayName ?? 'Unknown volunteer'}`}
        {activity.summary ? ` — ${activity.summary}` : ''}</li>)}</ul>}
  </section>;
}
