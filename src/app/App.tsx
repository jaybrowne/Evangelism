import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ContactFormPage } from '../components/contacts/ContactFormPage';
import { ContactListPage } from '../components/contacts/ContactListPage';
import { ContactDetailPage } from '../components/contacts/ContactDetailPage';
import { DashboardPage } from '../components/dashboard/DashboardPage';
import { WorkflowPage } from '../components/followups/WorkflowPage';
import { ReportsPage } from '../components/reports/ReportsPage';
import { VolunteersPage } from '../components/volunteers/VolunteersPage';
import { SettingsPage } from '../components/settings/SettingsPage';
import ImportContactsPage from '../components/import/ImportContactsPage';
import { SheetSessionProvider } from '../hooks/SheetSessionContext';
import { ToastProvider } from '../contexts/ToastContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SheetSessionProvider>
        <ToastProvider>
          <HashRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<DashboardPage />} />
                <Route path="contacts" element={<ContactListPage />} />
                <Route path="contacts/new" element={<ContactFormPage />} />
                  <Route path="contacts/import" element={<ImportContactsPage />} />
                <Route path="contacts/:contactId" element={<ContactDetailPage />} />
                <Route path="follow-ups" element={<WorkflowPage kind="followups" />} />
                <Route path="volunteers" element={<VolunteersPage />} />
                <Route path="cards" element={<WorkflowPage kind="cards" />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </HashRouter>
        </ToastProvider>
      </SheetSessionProvider>
    </QueryClientProvider>
  );
}
