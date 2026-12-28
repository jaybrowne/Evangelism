import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useSheetSession } from '../../hooks/sheetSession';

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/contacts', label: 'Contacts' },
  { to: '/volunteers', label: 'Volunteers' },
  { to: '/follow-ups', label: 'Follow-ups' },
  { to: '/cards', label: 'Card queue' },
  { to: '/reports', label: 'Reports' },
  { to: '/settings', label: 'Settings' },
];

export function AppShell() {
  const { mode, showDemo } = useSheetSession();
  const { pathname } = useLocation();
  const needsSignIn = mode === 'signedOut' || mode === 'expired';
  return (
    <div className="app-frame">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">B</span>
          <div>
            <strong>Outreach</strong>
            <span className="brand-caption">Contact Manager</span>
          </div>
        </div>
        <span className="connection-badge">
          <span className="status-dot" aria-hidden="true" />
          {mode === 'local' ? 'Local data' : mode === 'live' ? 'Connected to test sheet' : mode === 'expired' ? 'Authorization expired' : mode === 'demo' ? 'Demo data only' : 'Not signed in'}
        </span>
      </header>
      <div className="app-body">
        <aside className="sidebar" aria-label="Main navigation">
          <p className="nav-heading">WORKSPACE</p>
          <nav>
            {links.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-note">
            <span className="status-dot" aria-hidden="true" />
            {mode === 'local' ? 'Saved on this computer.' : mode === 'live' ? 'Using the configured test spreadsheet.' : mode === 'demo' ? 'Sample contacts are not saved to Google Sheets.' : 'Sign in to access the configured test spreadsheet.'}
          </div>
        </aside>
        <main className="main-content">
          <div className="demo-banner" role="status">
            {mode === 'local'
              ? 'Data is stored on this computer. Back up the local JSON file regularly.'
              : mode === 'live'
              ? 'Test spreadsheet connected. Editing is non-atomic; concurrent changes may still be lost.'
              : mode === 'expired'
                ? 'Google authorization expired. Sign in again to access the test spreadsheet.'
                : mode === 'demo'
                  ? 'Demo data only. Changes are temporary and reset when this page reloads.'
                  : 'Not signed in. Sign in with Google to view the configured test spreadsheet.'}
          </div>
          {needsSignIn && pathname !== '/admin' ? (
            <section className="empty-panel">
              <h1>Sign in to view contacts</h1>
              <p>Your Google session is kept only in memory, so you need to sign in again after reloading the page.</p>
              <div className="spike-actions">
                <Link className="button button-primary" to="/admin">Connect to Google Sheets</Link>
                <button className="button button-secondary" type="button" onClick={showDemo}>Use sample data instead</button>
              </div>
            </section>
          ) : <Outlet />}
        </main>
      </div>
    </div>
  );
}
