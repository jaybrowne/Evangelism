import { createContext, useContext } from 'react';
import type { ContactRepository } from '../repositories/ContactRepository';
import type { GoogleIdentity } from '../lib/googleSpike';
import type { WorkflowRepository } from '../repositories/WorkflowRepository';

export type Session = { token: string; expiresAt: number; identity: GoogleIdentity };
export type SheetSession = {
  mode: 'signedOut' | 'demo' | 'live' | 'expired' | 'local';
  session?: Session;
  repository: ContactRepository;
  workflowRepository?: WorkflowRepository;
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
