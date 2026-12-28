import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyContact } from '../../domain/contact';
import { sheetSessionContext } from '../../hooks/sheetSession';
import { MockGoogleSheetsRepository } from '../../repositories/MockGoogleSheetsRepository';
import { WorkflowPage } from './WorkflowPage';
import type { FollowUp } from '../../domain/followUp';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  completeCards: vi.fn(),
  assignCardVisit: vi.fn(),
  createTask: vi.fn(),
  addUser: vi.fn(),
  updateUserEmail: vi.fn(),
  saveTask: vi.fn(),
}));
vi.mock('../../lib/workflowSheet', () => ({
  WorkflowSheet: class {
    list = api.list;
    completeCards = api.completeCards;
    assignCardVisit = api.assignCardVisit;
    createTask = api.createTask;
    addUser = api.addUser;
    updateUserEmail = api.updateUserEmail;
    saveTask = api.saveTask;
  },
  inspectWorkflow: vi.fn(),
  createWorkflowTabs: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function renderPage(kind: 'cards' | 'followups' = 'cards') {
  vi.stubEnv('VITE_GOOGLE_SPREADSHEET_ID', 'test-sheet');
  const repository = new MockGoogleSheetsRepository();
  vi.spyOn(repository, 'listContacts').mockResolvedValue([{
    ...emptyContact(), id: 'contact-1', name: 'Test contact', type: 'Visitor',
    sendCompassionCards: 'Yes', visitDate: '1/8/2026', deletedAt: null,
  }]);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}>
    <sheetSessionContext.Provider value={{
      mode: 'live', session: { token: 'test-token', expiresAt: Date.now() + 60000, identity: { subject: 'subject-1', email: 'coordinator@example.com' } },
      repository, connect: vi.fn(), disconnect: vi.fn(), showDemo: vi.fn(),
    }}>
      <MemoryRouter><WorkflowPage kind={kind} /></MemoryRouter>
    </sheetSessionContext.Provider>
  </QueryClientProvider>);
}

describe('card queue', () => {
  it('shows a recorded visit only as a clue and allows cards to finish before assignment', async () => {
    api.list.mockResolvedValue({
      tasks: [], activities: [], cards: [],
      users: [{ userId: 'coordinator', displayName: 'Coordinator', email: 'coordinator@example.com', active: 'true' }],
    });

    api.completeCards.mockResolvedValue(undefined);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderPage();
    const row = (await screen.findByRole('link', { name: 'Test contact' })).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row!).getByText(/Recorded visit date: 1\/8\/2026/)).toBeInTheDocument();
    expect(within(row!).getByText('Visitor needs assignment')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(within(row!).getByRole('button', { name: 'Mark cards complete' }));
    expect(api.completeCards).toHaveBeenCalledWith('contact-1', 'coordinator');
    expect(api.assignCardVisit).not.toHaveBeenCalled();
  });
});

describe('follow-up queue', () => {
  const task: FollowUp = {
    taskId: 'task-1', contactId: 'contact-1', taskType: 'Visit', title: 'Visit',
    description: '', assignedToUserId: 'coordinator', dueDate: '', priority: 'Normal',
    status: 'Open', completedAt: '', completedByUserId: '', completionNote: '',
    createdAt: '2026-01-01', createdByUserId: 'coordinator', updatedAt: '2026-01-01',
    revision: '1', deletedAt: '',
  };
  const userDirectory = [{ userId: 'coordinator', displayName: 'Coordinator', email: 'coordinator@example.com', active: 'true' }];

  it('uses the signed-in person and completes a task through an inline form', async () => {
    api.list.mockResolvedValue({ tasks: [task], activities: [], cards: [], users: userDirectory });
    api.saveTask.mockImplementation(async () => {
      api.list.mockResolvedValue({
        tasks: [{ ...task, status: 'Completed' }], activities: [], cards: [], users: userDirectory,
      });
    });
    renderPage('followups');
    const user = userEvent.setup();
    const complete = await screen.findByRole('button', { name: 'Complete' });
    expect(complete).toBeEnabled();
    expect(screen.queryByLabelText('Working as')).not.toBeInTheDocument();
    await user.click(complete);
    await user.type(screen.getByLabelText('Completion note (optional)'), 'Visited');
    await user.type(screen.getByLabelText('Next task title (optional)'), 'Call again');
    await user.click(screen.getByRole('button', { name: 'Confirm completion' }));
    await waitFor(() => expect(api.saveTask).toHaveBeenCalledWith(
      task, { status: 'Completed' }, 'coordinator', 'Visited', 'Call again',
    ));
    expect(await screen.findByText('Follow-up completed and verified. Choose Completed to view it.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Complete' })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Queue'), 'Completed');
    expect(screen.getByText('Completed', { selector: 'td' })).toBeInTheDocument();
  });

  it('retains the completion form and displays save failures', async () => {
    api.list.mockResolvedValue({ tasks: [task], activities: [], cards: [], users: userDirectory });
    api.saveTask.mockRejectedValue(new Error('The task changed; refresh before saving.'));
    renderPage('followups');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Complete' }));
    await user.type(screen.getByLabelText('Completion note (optional)'), 'Visit note');
    await user.click(screen.getByRole('button', { name: 'Confirm completion' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The task changed; refresh before saving.');
    expect(screen.getByLabelText('Completion note (optional)')).toHaveValue('Visit note');
  });

  it('allows adding an assignable volunteer without an email', async () => {
    api.list.mockResolvedValue({
      tasks: [], activities: [], cards: [],
      users: userDirectory,
    });
    api.addUser.mockResolvedValue(undefined);
    renderPage('followups');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Name'), 'Volunteer');
    const button = screen.getByRole('button', { name: 'Add' });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(api.addUser).toHaveBeenCalledWith('Volunteer', '', '', 'coordinator');
  });

  it('blocks task completion for an unlinked account but allows a coordinator to link a directory entry', async () => {
    const unlinked = { ...userDirectory[0], email: '' };
    api.list.mockResolvedValue({ tasks: [task], activities: [], cards: [], users: [unlinked] });
    api.updateUserEmail.mockResolvedValue(undefined);
    renderPage('followups');
    const user = userEvent.setup();
    expect(await screen.findByRole('alert')).toHaveTextContent('not linked');
    expect(screen.getByRole('button', { name: 'Complete' })).toBeDisabled();
    const emailInputs = screen.getAllByDisplayValue('');
    const coordinatorEmailInput = emailInputs.find((input) => input.closest('tr')?.textContent.includes('Coordinator')) as HTMLInputElement;
    expect(coordinatorEmailInput).toBeInTheDocument();
    await user.type(coordinatorEmailInput, 'coordinator@example.com');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.updateUserEmail).toHaveBeenCalledWith(unlinked, 'coordinator@example.com', 'google:subject-1');
  });

  it('still creates a task for the selected contact', async () => {
    api.list.mockResolvedValue({
      tasks: [], activities: [], cards: [],
      users: userDirectory,
    });
    api.createTask.mockResolvedValue(undefined);
    renderPage('followups');
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Contact'), 'contact-1');
    await user.type(screen.getByLabelText('Title'), 'Call');
    await user.click(screen.getByRole('button', { name: 'Add follow-up' }));
    expect(api.createTask).toHaveBeenCalledWith(
      expect.objectContaining({ contactId: 'contact-1', title: 'Call' }),
      'coordinator',
    );
    expect(await screen.findByText('Follow-up saved and verified.')).toBeInTheDocument();
  });
});
