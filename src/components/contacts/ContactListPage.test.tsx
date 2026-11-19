import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyContact } from '../../domain/contact';
import { sheetSessionContext } from '../../hooks/sheetSession';
import { MockGoogleSheetsRepository } from '../../repositories/MockGoogleSheetsRepository';
import { ContactListPage } from './ContactListPage';

afterEach(cleanup);

function renderContacts(repository: MockGoogleSheetsRepository) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <sheetSessionContext.Provider value={{
        mode: 'live',
        repository,
        connect: vi.fn(),
        disconnect: vi.fn(),
        showDemo: vi.fn(),
      }}>
        <MemoryRouter>
          <ContactListPage />
        </MemoryRouter>
      </sheetSessionContext.Provider>
    </QueryClientProvider>,
  );
}

describe('contact table dates', () => {
  it('displays the recorded dates without converting them and shows blanks when absent', async () => {
    const repository = new MockGoogleSheetsRepository();
    vi.spyOn(repository, 'listContacts').mockResolvedValue([
      {
        ...emptyContact(),
        id: 'one',
        name: 'Contact with dates',
        type: 'Visitor',
        dateAdded: '1/8/2026',
        visitDate: '2026-03-19',
        deletedAt: null,
      },
      {
        ...emptyContact(),
        id: 'two',
        name: 'Contact without dates',
        type: 'Visitor',
        deletedAt: null,
      },
    ]);

    renderContacts(repository);

    expect(await screen.findByRole('columnheader', { name: 'Date entered' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Visit date' })).toBeInTheDocument();
    const datedRow = (await screen.findByRole('link', { name: 'Contact with dates' })).closest('tr');
    const blankRow = screen.getByRole('link', { name: 'Contact without dates' }).closest('tr');
    expect(datedRow).not.toBeNull();
    expect(blankRow).not.toBeNull();
    const datedCells = within(datedRow!).getAllByRole('cell');
    const blankCells = within(blankRow!).getAllByRole('cell');
    expect(datedCells[1]).toHaveTextContent('1/8/2026');
    expect(datedCells[5]).toHaveTextContent('2026-03-19');
    expect(blankCells[1]).toHaveTextContent('—');
    expect(blankCells[5]).toHaveTextContent('—');
  });
});
