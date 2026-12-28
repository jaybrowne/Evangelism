import { useMutation, useQuery } from '@tanstack/react-query';
import { useSheetSession } from '../../hooks/sheetSession';
import { SettingsPanel } from './SettingsPanel';
import { localActor } from '../../repositories/LocalRepository';
import type { WorkflowRepository } from '../../repositories/WorkflowRepository';

export function SettingsPage() {
  const { workflowRepository, mode } = useSheetSession();

  const emailSettings = useQuery({
    queryKey: ['email-settings', mode],
    queryFn: () => {
      if (!workflowRepository) throw new Error('Service unavailable');
      return workflowRepository.getEmailSettings();
    },
    enabled: mode === 'local' && Boolean(workflowRepository),
  });

  const emailMutation = useMutation({
    mutationFn: (settings: Parameters<WorkflowRepository['updateEmailSettings']>[0]) => {
      if (!workflowRepository) throw new Error('Service unavailable');
      return workflowRepository.updateEmailSettings(settings, localActor);
    },
    onSuccess: async () => {
      await emailSettings.refetch();
    },
  });

  return (
    <section className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">APPLICATION</p>
          <h1>Settings</h1>
          <p className="page-subtitle">Configure SMTP and email templates for notifications.</p>
        </div>
      </div>

      {emailSettings.error && (
        <p className="form-error" role="alert">
          {emailSettings.error instanceof Error ? emailSettings.error.message : 'Failed to load settings'}
        </p>
      )}

      {emailMutation.error && (
        <p className="form-error" role="alert">
          {emailMutation.error instanceof Error ? emailMutation.error.message : 'Failed to save settings'}
        </p>
      )}

      {emailSettings.isLoading ? (
        <p>Loading settings…</p>
      ) : (
        <SettingsPanel
          settings={emailSettings.data ?? null}
          onSave={(settings) => emailMutation.mutateAsync(settings)}
          disabled={emailMutation.isPending}
        />
      )}
    </section>
  );
}
