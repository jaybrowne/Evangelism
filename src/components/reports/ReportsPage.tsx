import { useQuery } from '@tanstack/react-query';
import { localDate } from '../../domain/followUp';
import { useSheetSession } from '../../hooks/sheetSession';
import { WorkflowSheet } from '../../lib/workflowSheet';
import { contactReport, taskReport } from '../../repositories/reportQueries';

function Metric({ label, value, detail }: { label: string; value: number | undefined; detail: string }) {
  return <article className="metric-card">
    <span className="metric-label">{label}</span>
    <strong className="metric-value">{value === undefined ? '—' : value.toLocaleString()}</strong>
    <span className="metric-detail">{detail}</span>
  </article>;
}

function Breakdown({ title, rows }: { title: string; rows: Array<{ key: string; label: string; count: number }> }) {
  return <section className="definition-panel">
    <h2>{title}</h2>
    {rows.length ? <table className="report-breakdown">
      <thead><tr><th scope="col">Category</th><th scope="col">Contacts</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.key}><td>{row.label}</td><td>{row.count.toLocaleString()}</td></tr>)}</tbody>
    </table> : <p>No contacts to report.</p>}
  </section>;
}

export function ReportsPage() {
  const { repository, mode, session, workflowRepository } = useSheetSession();
  const spreadsheetId = import.meta.env.VITE_GOOGLE_SPREADSHEET_ID;
  const today = localDate();
  const contacts = useQuery({
    queryKey: ['contacts', mode, {}],
    queryFn: () => repository.listContacts(),
  });
  const workflow = useQuery({
    queryKey: ['workflow', mode],
    queryFn: () => {
      if (mode === 'local') {
        if (!workflowRepository) throw new Error('Local workflow storage is unavailable.');
        return workflowRepository.list();
      }
      if (!session || !spreadsheetId) throw new Error('Sign in to view follow-up reports.');
      return new WorkflowSheet(session.token, spreadsheetId, session.identity).list();
    },
    enabled: mode === 'local' || (mode === 'live' && Boolean(session && spreadsheetId)),
    retry: false,
  });
  const report = contacts.data ? contactReport(contacts.data, today) : undefined;
  const tasks = contacts.data && workflow.data
    ? taskReport(contacts.data, workflow.data.tasks, workflow.data.cards, today) : undefined;

  return <section className="page">
    <div className="page-heading">
      <div>
        <p className="eyebrow">CONTACTS</p>
        <h1>Reports</h1>
        <p className="page-subtitle">A snapshot of recorded outreach and outcomes.</p>
      </div>
      <button type="button" className="button button-secondary" disabled={contacts.isFetching || workflow.isFetching}
        onClick={() => {
          void contacts.refetch();
          if (mode === 'local' || (mode === 'live' && session && spreadsheetId)) void workflow.refetch();
        }}>Refresh</button>
    </div>
    <p className="muted-copy">Contact figures use visible contacts without filtering event dates. They reflect what is recorded, not necessarily every action that occurred.{mode === 'demo' ? ' These are sample contacts.' : ''}</p>
    {contacts.isPending && <p>Loading contact reports…</p>}
    {contacts.error && <p className="form-error" role="alert">Contact reports could not be loaded: {contacts.error.message}</p>}
    {report && <>
      <div className="metrics-grid">
        <Metric label="Cards sent — recorded total" value={report.cardsSent}
          detail="Sum of available Total Card Count values; see data quality below." />
        <Metric label="Contacts with a visit date" value={report.contactsWithVisitDate}
          detail="Contacts with a non-empty visit date, not the number of visits." />
        <Metric label="Baptisms recorded" value={report.baptismsRecorded}
          detail="Contacts whose recorded outcome is Baptized; dates are not filtered." />
        <Metric label="Total contacts" value={report.totalContacts} detail="Visible contacts." />
        <Metric label="Visits needed" value={report.visitsNeeded} detail="Need A Visit? is Yes." />
        <Metric label="Active Bible studies" value={report.activeStudies} detail="Currently In A Bible Study? is Yes." />
        <Metric label="Cards requested" value={report.cardsRequested} detail="Send Compassion Cards? is Yes." />
      </div>
      <div className="definition-panel report-section">
        <h2>About the numbers</h2>
        <p>Cards sent adds each contact’s recorded Total Card Count; it does not count follow-up tasks. {report.cardTotalsRecorded} contact{report.cardTotalsRecorded === 1 ? '' : 's'} have a usable total; {report.cardTotalsBlank} blank and {report.cardTotalsInvalid} invalid total{report.cardTotalsInvalid === 1 ? ' is' : 's are'} excluded. {report.cardTotalsOverflow ? 'The total exceeds the supported number range and cannot be displayed.' : report.cardTotalsBlank || report.cardTotalsInvalid ? 'The displayed total may be incomplete.' : ''}</p>
        <p>A non-empty visit date is counted as a recorded visit for a contact, but the date is not validated here and multiple visits cannot be counted from this field. Baptisms count contacts marked Baptized, not independently verified baptism events.</p>
      </div>
      <div className="report-breakdowns report-section">
        <Breakdown title="Outcomes" rows={report.outcomes} />
        <Breakdown title="Contacts by source" rows={report.sources} />
      </div>
    </>}
    <section className="report-section">
      <h2>Follow-up tasks</h2>
      <p className="muted-copy">Counts are from tasks linked to visible contacts. Completed visit tasks may include confirmations of earlier visits and can overlap with recorded visit dates.</p>
      {mode === 'demo' ? <p>Follow-up reporting is not available in demo mode.</p>
        : mode !== 'local' && (!session || !spreadsheetId) ? <p>Sign in to view follow-up reports.</p>
          : workflow.isPending ? <p>Loading follow-up reports…</p>
            : workflow.error ? <p className="form-error" role="alert">Follow-up reports could not be loaded: {workflow.error.message}</p>
              : tasks && <>
                <div className="metrics-grid">
                  <Metric label="Open tasks" value={tasks.open} detail="Open, In Progress or Waiting." />
                  <Metric label="Unassigned tasks" value={tasks.unassigned} detail="Open tasks without an assigned volunteer." />
                  <Metric label="Overdue tasks" value={tasks.overdue} detail="Past due, excluding visits waiting for cards." />
                  <Metric label="Completed tasks" value={tasks.completed} detail="All recorded completed tasks." />
                  <Metric label="Completed visit tasks" value={tasks.completedVisits} detail="Visit tasks marked Completed, not a count of unique visits." />
                </div>
                {tasks.missingContacts > 0 && <p className="form-error" role="alert">{tasks.missingContacts} task{tasks.missingContacts === 1 ? ' is' : 's are'} excluded because the linked contact is unavailable. Review the follow-up data.</p>}
              </>}
    </section>
  </section>;
}
