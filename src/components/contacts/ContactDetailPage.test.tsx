import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyContact } from '../../domain/contact';
import { sheetSessionContext } from '../../hooks/sheetSession';
import { MockGoogleSheetsRepository } from '../../repositories/MockGoogleSheetsRepository';
import { ContactDetailPage } from './ContactDetailPage';

const api = vi.hoisted(() => ({ list: vi.fn(), createTask: vi.fn() }));
vi.mock('../../lib/workflowSheet', () => ({
  WorkflowSheet: class {
    list = api.list;
    createTask = api.createTask;
  },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function renderContact() {
  vi.stubEnv('VITE_GOOGLE_SPREADSHEET_ID', 'test-sheet');
  const repository = new MockGoogleSheetsRepository();
  vi.spyOn(repository, 'getContact').mockResolvedValue({
    ...emptyContact(), id: 'contact-1', name: 'Test contact', type: 'Visitor', deletedAt: null,
  });
  api.list.mockResolvedValue({
    tasks: [], activities: [], cards: [],
    users: [
      { userId: 'coordinator', displayName: 'Coordinator', email: 'coordinator@example.com', active: 'true' },
      { userId: 'visitor', displayName: 'Visitor', email: '', active: 'true' },
    ],
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}>
    <sheetSessionContext.Provider value={{
      mode: 'live', session: { token: 'test-token', expiresAt: Date.now() + 60000, identity: { subject: 'subject-1', email: 'coordinator@example.com' } },
      repository, connect: vi.fn(), disconnect: vi.fn(), showDemo: vi.fn(),
    }}>
      <MemoryRouter initialEntries={['/contacts/contact-1']}>
        <Routes><Route path="/contacts/:contactId" element={<ContactDetailPage />} /></Routes>
      </MemoryRouter>
    </sheetSessionContext.Provider>
  </QueryClientProvider>);
}

describe('contact follow-ups', () => {
  it('identifies the signed-in person and explains missing task details', async () => {
    renderContact();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Add follow-up' }));
    const submit = screen.getByRole('button', { name: 'Add follow-up' });
    expect(submit).toBeDisabled();
    expect(submit).toHaveAccessibleDescription('To add a follow-up, enter a title.');
    expect(screen.queryByLabelText('Working as')).not.toBeInTheDocument();
    expect(screen.getByText('Signed in as coordinator@example.com · Coordinator')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Title'), 'Call');
    expect(submit).toBeEnabled();
  });

  it('creates an assigned follow-up for the open contact without leaving its details', async () => {
    api.createTask.mockResolvedValue(undefined);
    renderContact();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Add follow-up' }));
    await user.selectOptions(screen.getByLabelText('Type'), 'Visit');
    await user.type(screen.getByLabelText('Title'), 'Arrange a visit');
    await user.selectOptions(screen.getByLabelText('Assigned to'), 'visitor');
    await user.type(screen.getByLabelText('Due date (optional)'), '2026-12-01');
    await user.click(screen.getByRole('button', { name: 'Add follow-up' }));
    await waitFor(() => expect(api.createTask).toHaveBeenCalledWith(
      expect.objectContaining({
        contactId: 'contact-1', taskType: 'Visit', title: 'Arrange a visit',
        assignedToUserId: 'visitor', dueDate: '2026-12-01',
      }),
      'coordinator',
    ));
    expect(await screen.findByText('Follow-up saved and verified.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Test contact' })).toBeInTheDocument();
  });

  it('shows save errors without clearing the entered task', async () => {
    api.createTask.mockRejectedValue(new Error('Could not save follow-up.'));
    renderContact();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Add follow-up' }));
    await user.type(screen.getByLabelText('Title'), 'Call');
    await user.click(screen.getByRole('button', { name: 'Add follow-up' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save follow-up.');
    expect(screen.getByLabelText('Title')).toHaveValue('Call');
  });
});
