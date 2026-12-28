import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { GoogleSheetsRepository } from '../repositories/GoogleSheetsRepository';
import { MockGoogleSheetsRepository } from '../repositories/MockGoogleSheetsRepository';
import { localRepository } from '../repositories/LocalRepository';
import { sheetSessionContext } from './sheetSession';
import type { Session, SheetSession } from './sheetSession';

const mockRepository = new MockGoogleSheetsRepository();
const spreadsheetId: string | undefined = import.meta.env.VITE_GOOGLE_SPREADSHEET_ID;

export function SheetSessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session>();
  const [mode, setMode] = useState<SheetSession['mode']>('local');
  const connect = useCallback((next: Session) => {
    queryClient.clear();
    setSession(next);
    setMode('live');
  }, [queryClient]);
  const disconnect = useCallback(() => {
    queryClient.clear();
    setSession(undefined);
    setMode('signedOut');
  }, [queryClient]);
  const showDemo = useCallback(() => {
    queryClient.clear();
    setSession(undefined);
    setMode('demo');
  }, [queryClient]);

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      queryClient.clear();
      setSession(undefined);
      setMode('expired');
    }, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [session, queryClient]);

  const value = useMemo<SheetSession>(() => ({
    mode,
    session,
    repository: mode === 'local' ? localRepository : session && spreadsheetId
      ? new GoogleSheetsRepository(session.token, spreadsheetId)
      : mode === 'demo'
        ? mockRepository
        : new GoogleSheetsRepository('', ''),
    workflowRepository: mode === 'local' ? localRepository : undefined,
    connect,
    disconnect,
    showDemo,
  }), [mode, session, connect, disconnect, showDemo]);

  return <sheetSessionContext.Provider value={value}>{children}</sheetSessionContext.Provider>;
}
