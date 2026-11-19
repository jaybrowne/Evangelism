import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SheetSessionProvider } from '../../hooks/SheetSessionContext';
import { useSheetSession } from '../../hooks/sheetSession';
import { AppShell } from './AppShell';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function SessionControls() {
  const { connect, disconnect } = useSheetSession();
  return (
    <>
      <button onClick={() => connect({ token: 'test-token', expiresAt: Date.now() + 1000 })}>Connect test session</button>
      <button onClick={disconnect}>Disconnect test session</button>
    </>
  );
}

function renderShell() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <SheetSessionProvider>
        <SessionControls />
        <MemoryRouter initialEntries={['/contacts']}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/contacts" element={<p>Contact list content</p>} />
              <Route path="/admin" element={<p>Google sign-in page</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </SheetSessionProvider>
    </QueryClientProvider>,
  );
}

describe('signed-out contact navigation', () => {
  it('prompts for sign-in instead of showing samples unless demo is explicitly selected', () => {
    renderShell();

    expect(screen.getByRole('heading', { name: 'Sign in to view contacts' })).toBeInTheDocument();
    expect(screen.queryByText('Contact list content')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Connect to Google Sheets' }));
    expect(screen.getByText('Google sign-in page')).toBeInTheDocument();
  });

  it('allows sample data only after explicit selection', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'Use sample data instead' }));
    expect(screen.getByText('Contact list content')).toBeInTheDocument();
    expect(screen.getByText('Demo data only')).toBeInTheDocument();
  });

  it('does not silently fall back to samples after authorization expires or signs out', () => {
    vi.useFakeTimers();
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'Connect test session' }));
    expect(screen.getByText('Contact list content')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('heading', { name: 'Sign in to view contacts' })).toBeInTheDocument();
    expect(screen.queryByText('Contact list content')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Connect test session' }));
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect test session' }));
    expect(screen.getByRole('heading', { name: 'Sign in to view contacts' })).toBeInTheDocument();
  });
});
