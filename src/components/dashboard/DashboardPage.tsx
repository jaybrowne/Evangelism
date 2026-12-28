import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSheetSession } from '../../hooks/sheetSession';

export function DashboardPage() {
  const { repository, mode } = useSheetSession();
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data: metrics, isPending, error } = useQuery({
    queryKey: ['dashboard', mode, today],
    queryFn: () => repository.getDashboardMetrics(today),
  });

  const cards = [
    { label: 'Total contacts', value: metrics?.totalContacts, detail: mode === 'local' ? 'Visible contacts' : mode === 'live' ? '2026 contacts' : 'Visible demo contacts' },
    { label: 'New this month', value: metrics?.newContacts, detail: 'Based on Date Added' },
    { label: 'Cards requested', value: metrics?.cardsRequested, detail: 'Send Compassion Cards? = Yes' },
    { label: 'Visits needed', value: metrics?.visitsNeeded, detail: 'Need A Visit? = Yes' },
    { label: 'Active studies', value: metrics?.activeStudies, detail: 'Bible study status = Yes' },
  ];

  return (
    <section className="page">
      <div className="page-heading dashboard-heading">
        <div>
          <p className="eyebrow">CONTACTS</p>
          <h1>Good morning</h1>
          <p className="page-subtitle">A clear view of the people and follow-ups entrusted to your care.</p>
        </div>
        {(mode === 'demo' || mode === 'local') && <Link className="button button-primary" to="/contacts/new">Add contact <span aria-hidden="true">+</span></Link>}
      </div>

      <div className="metrics-grid">
        {cards.map(({ label, value, detail }) => (
          <article className="metric-card" key={label}>
            <span className="metric-label">{label}</span>
            <strong className="metric-value">{isPending ? '—' : value ?? '—'}</strong>
            <span className="metric-detail">{detail}</span>
          </article>
        ))}
      </div>
      {error && <p className="form-error" role="alert">{error.message}</p>}

      <div className="dashboard-lower">
        <section className="welcome-panel">
          <div>
            <p className="eyebrow">NEXT STEP</p>
            <h2>Keep every connection moving forward.</h2>
            <p>Review contacts and note the next helpful action in the follow-up queue.</p>
            <Link className="text-link" to="/contacts">View contacts <span aria-hidden="true">→</span></Link>
          </div>
          <div className="welcome-art" aria-hidden="true">
            <div className="sun" />
            <div className="hill hill-back" />
            <div className="hill hill-front" />
          </div>
        </section>
        <aside className="definition-panel">
          <p className="eyebrow">METRIC DEFINITIONS</p>
          <h2>What these numbers mean</h2>
          <p>All counts use visible contact records only. “New this month” uses the current calendar month.</p>
          {mode === 'demo' && <p className="muted-copy">Demo values are sample data—not live workbook metrics.</p>}
        </aside>
      </div>
    </section>
  );
}
