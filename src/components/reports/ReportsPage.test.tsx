import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyContact } from '../../domain/contact';
import { sheetSessionContext } from '../../hooks/sheetSession';
import { MockGoogleSheetsRepository } from '../../repositories/MockGoogleSheetsRepository';
import { ReportsPage } from './ReportsPage';

const api = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../../lib/workflowSheet', () => ({
  WorkflowSheet: class { list = api.list; },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function renderReports(repository: MockGoogleSheetsRepository) {
  vi.stubEnv('VITE_GOOGLE_SPREADSHEET_ID', 'test-sheet');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}>
    <sheetSessionContext.Provider value={{
      mode: 'live',
      session: { token: 'test-token', expiresAt: Date.now() + 60000, identity: { subject: 'subject-1', email: 'test@example.com' } },
      repository, connect: vi.fn(), disconnect: vi.fn(), showDemo: vi.fn(),
    }}>
      <ReportsPage />
    </sheetSessionContext.Provider>
  </QueryClientProvider>);
}

describe('reports page', () => {
  it('shows recorded KPIs and explicitly flags incomplete card totals', async () => {
    const repository = new MockGoogleSheetsRepository();
    vi.spyOn(repository, 'listContacts').mockResolvedValue([
      { ...emptyContact(), id: 'one', type: 'Visitor', totalCardCount: '12', visitDate: '2/1/2026', outcome: 'Baptized', deletedAt: null },
      { ...emptyContact(), id: 'two', type: 'Referral', totalCardCount: '#REF!', deletedAt: null },
    ]);
    api.list.mockResolvedValue({ tasks: [], cards: [], users: [], activities: [] });
    renderReports(repository);
    const cardMetric = (await screen.findByText('Cards sent — recorded total')).closest('article');
    expect(cardMetric).not.toBeNull();
    expect(within(cardMetric!).getByText('12')).toBeInTheDocument();
    const baptismMetric = screen.getByText('Baptisms recorded').closest('article');
    expect(within(baptismMetric!).getByText('1')).toBeInTheDocument();
    expect(screen.getByText(/1 invalid total is excluded/)).toHaveTextContent('The displayed total may be incomplete.');
    expect(screen.getByText(/multiple visits cannot be counted/)).toBeInTheDocument();
  });

  it('shows a workflow error without hiding available contact reports', async () => {
    const repository = new MockGoogleSheetsRepository();
    api.list.mockRejectedValue(new Error('Workflow setup is required.'));
    renderReports(repository);
    expect(await screen.findByRole('alert')).toHaveTextContent('Follow-up reports could not be loaded');
    expect(await screen.findByText('Total contacts')).toBeInTheDocument();
    expect(screen.queryByText('Open tasks')).not.toBeInTheDocument();
  });
});
