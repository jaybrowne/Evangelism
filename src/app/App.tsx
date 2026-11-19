import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ContactFormPage } from '../components/contacts/ContactFormPage';
import { ContactListPage } from '../components/contacts/ContactListPage';
import { ContactDetailPage } from '../components/contacts/ContactDetailPage';
import { DashboardPage } from '../components/dashboard/DashboardPage';
import { FoundationPage } from '../components/layout/FoundationPage';
import { GoogleSpikePage } from '../components/layout/GoogleSpikePage';
import { SheetSessionProvider } from '../hooks/SheetSessionContext';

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
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="contacts" element={<ContactListPage />} />
            <Route path="contacts/new" element={<ContactFormPage />} />
            <Route path="contacts/:contactId" element={<ContactDetailPage />} />
            <Route path="follow-ups" element={<FoundationPage title="Follow-up Queue" />} />
            <Route path="cards" element={<FoundationPage title="Card Queue" />} />
            <Route path="reports" element={<FoundationPage title="Reports" />} />
            <Route path="admin" element={<GoogleSpikePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
      </SheetSessionProvider>
    </QueryClientProvider>
  );
}
