import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSheetSession } from '../../hooks/sheetSession';
import { WorkflowSheet } from '../../lib/workflowSheet';
import { VolunteerDirectory } from '../followups/VolunteerDirectory';
import { localActor } from '../../repositories/LocalRepository';

export function VolunteersPage() {
  const spreadsheetId = import.meta.env.VITE_GOOGLE_SPREADSHEET_ID;
  const { session, workflowRepository, mode } = useSheetSession();
  const service = useMemo(
    () => mode === 'local'
      ? workflowRepository
      : session && spreadsheetId
        ? new WorkflowSheet(session.token, spreadsheetId, session.identity)
        : undefined,
    [mode, session, spreadsheetId, workflowRepository]
  );

  const workflow = useQuery({
    queryKey: ['workflow', mode],
    queryFn: () => {
      if (!service) throw new Error('Sign in to the test spreadsheet to view volunteers.');
      return service.list();
    },
    enabled: Boolean(service),
    retry: false,
  });

  if (workflow.isLoading) {
    return <section className="page"><p>Loading volunteers…</p></section>;
  }

  if (workflow.error) {
    return (
      <section className="page">
        <h1>Volunteers</h1>
        <p className="form-error" role="alert">{workflow.error instanceof Error ? workflow.error.message : 'Failed to load volunteers'}</p>
      </section>
    );
  }

  const actor = session?.identity.email ?? localActor;

  return (
    <section className="page">
      <h1>Volunteers</h1>
      <p className="field-hint">Manage your volunteer directory. Add new volunteers and update their email addresses and phone numbers for task assignments and notifications.</p>
      {workflow.data && (
        <VolunteerDirectory
          users={workflow.data.users}
          service={service!}
          auditActor={actor}
          disabled={workflow.isLoading}
        />
      )}
    </section>
  );
}
