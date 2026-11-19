import { createContext, useContext } from 'react';
import type { ContactRepository } from '../repositories/ContactRepository';

export type Session = { token: string; expiresAt: number };
export type SheetSession = {
  mode: 'signedOut' | 'demo' | 'live' | 'expired';
  session?: Session;
  repository: ContactRepository;
  connect: (session: Session) => void;
  disconnect: () => void;
  showDemo: () => void;
};

export const sheetSessionContext = createContext<SheetSession | undefined>(undefined);

export function useSheetSession(): SheetSession {
  const value = useContext(sheetSessionContext);
  if (!value) throw new Error('SheetSessionProvider is missing.');
  return value;
}
