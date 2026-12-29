import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { AppUser } from '../../domain/followUp';
import { useToast } from '../../contexts/ToastContext';
import type { WorkflowRepository } from '../../repositories/WorkflowRepository';

type DirectoryChange =
  | { kind: 'add'; name: string; email: string; phone: string }
  | { kind: 'update'; user: AppUser; email: string; phone: string }
  | { kind: 'delete'; userId: string; reassignToUserId: string };

export function VolunteerDirectory({ users, service, auditActor, disabled }: {
  users: AppUser[];
  service: WorkflowRepository;
  auditActor: string;
  disabled: boolean;
}) {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const workflowWritePending = useIsMutating({ mutationKey: ['workflow-write'] }) > 0;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { user: AppUser; email: string; phone: string }>>({});
  const [message, setMessage] = useState('');
  const [deleteModal, setDeleteModal] = useState<{ userId: string; displayName: string } | null>(null);
  const [selectedReassignee, setSelectedReassignee] = useState('');

  const mutation = useMutation({
    mutationKey: ['workflow-write'],
    mutationFn: async (change: DirectoryChange) => {
      if (change.kind === 'add') {
        await service.addUser(change.name, change.email, change.phone, auditActor);
      } else if (change.kind === 'update') {
        await service.updateUserEmail(change.user, change.email, auditActor);
        await service.updateUserPhone(change.user, change.phone, auditActor);
      } else {
        await service.deleteUser(change.userId, change.reassignToUserId, auditActor);
      }
    },
    onSuccess: async (_, change) => {
      if (change.kind === 'add') {
        setName('');
        setEmail('');
        setPhone('');
        addToast('Volunteer added!', 'success');
      } else if (change.kind === 'update') {
        setDrafts((previous) => {
          const next = { ...previous };
          delete next[change.user.userId];
          return next;
        });
        addToast('Volunteer updated!', 'success');
      } else {
        setDeleteModal(null);
        setSelectedReassignee('');
        addToast('Volunteer deleted and tasks reassigned!', 'success');
      }
      setMessage('');
      await queryClient.invalidateQueries({ queryKey: ['workflow'] });
    },
    onError: (error) => {
      addToast(error instanceof Error ? error.message : 'Failed to update volunteer', 'error');
    },
  });
  const busy = disabled || workflowWritePending;
  const activeUsers = users.filter((u) => u.active === 'true');

  return (
    <div className="volunteer-directory">
      <div className="directory-section">
        <h3>Add New Volunteer</h3>
        {mutation.error && <p className="form-error" role="alert">{mutation.error.message}</p>}
        {message && <p role="status" className="form-success">{message}</p>}
        <form className="form-grid" onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim() || busy) return;
          mutation.mutate({ kind: 'add', name, email, phone });
        }}>
          <div className="form-field">
            <label htmlFor="new-volunteer-name">Name</label>
            <input id="new-volunteer-name" value={name} onChange={(event) => setName(event.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="new-volunteer-email">Email (optional)</label>
            <input id="new-volunteer-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="new-volunteer-phone">Phone (optional)</label>
            <input id="new-volunteer-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </div>
          <button className="button button-secondary" disabled={!name.trim() || busy}>Add</button>
        </form>
      </div>

      {users.length > 0 && (
        <div className="directory-section">
          <h3>Volunteer Directory</h3>
          <div className="table-shell">
            <table className="volunteer-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th className="workflow-print-hidden">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const draft = drafts[user.userId];
                  const hasChanges = draft && (draft.email !== user.email || draft.phone !== user.phone);
                  const isInactive = user.active !== 'true';
                  return (
                    <tr key={user.userId} className={isInactive ? 'volunteer-row-inactive' : ''}>
                      <td>{user.displayName}{isInactive ? ' (inactive)' : ''}</td>
                      <td>
                        <input
                          type="email"
                          value={draft?.email ?? user.email}
                          onChange={(event) =>
                            setDrafts((previous) => ({
                              ...previous,
                              [user.userId]: {
                                user: previous[user.userId]?.user ?? user,
                                email: event.target.value,
                                phone: previous[user.userId]?.phone ?? user.phone,
                              },
                            }))
                          }
                          className="table-input"
                          disabled={isInactive}
                        />
                      </td>
                      <td>
                        <input
                          type="tel"
                          value={draft?.phone ?? user.phone}
                          onChange={(event) =>
                            setDrafts((previous) => ({
                              ...previous,
                              [user.userId]: {
                                user: previous[user.userId]?.user ?? user,
                                email: previous[user.userId]?.email ?? user.email,
                                phone: event.target.value,
                              },
                            }))
                          }
                          className="table-input"
                          disabled={isInactive}
                        />
                      </td>
                      <td className="workflow-print-hidden">
                        <div className="table-actions">
                          <button
                            className="button button-secondary button-sm"
                            disabled={!hasChanges || busy || isInactive}
                            onClick={() => {
                              if (!draft || busy) return;
                              mutation.mutate({
                                kind: 'update',
                                user: draft.user,
                                email: draft.email,
                                phone: draft.phone,
                              });
                            }}
                          >
                            Save
                          </button>
                          {!isInactive && (
                            <button
                              className="button button-secondary button-sm button-danger"
                              disabled={busy}
                              onClick={() => setDeleteModal({ userId: user.userId, displayName: user.displayName })}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {deleteModal && (
        <div className="modal-overlay" onClick={() => setDeleteModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Delete Volunteer</h2>
            <p>Reassign all tasks from <strong>{deleteModal.displayName}</strong> to:</p>
            <div className="form-field">
              <select
                value={selectedReassignee}
                onChange={(event) => setSelectedReassignee(event.target.value)}
                disabled={busy}
              >
                <option value="">— Select a volunteer —</option>
                {activeUsers
                  .filter((u) => u.userId !== deleteModal.userId)
                  .map((u) => (
                    <option key={u.userId} value={u.userId}>
                      {u.displayName}
                    </option>
                  ))}
              </select>
            </div>
            {mutation.error && <p className="form-error" role="alert">{mutation.error.message}</p>}
            <div className="modal-actions">
              <button className="button button-secondary" disabled={busy} onClick={() => setDeleteModal(null)}>
                Cancel
              </button>
              <button
                className="button button-primary"
                disabled={!selectedReassignee || busy}
                onClick={() => {
                  mutation.mutate({
                    kind: 'delete',
                    userId: deleteModal.userId,
                    reassignToUserId: selectedReassignee,
                  });
                }}
              >
                Delete & Reassign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
