import { describe, expect, it } from 'vitest';
import type { AppUser } from './followUp';
import { resolveWorkflowUser } from './workflowIdentity';

const user: AppUser = {
  userId: 'id-1', displayName: 'Coordinator', email: ' person@example.com ', phone: '',
  role: 'volunteer', active: 'true', createdAt: '2026-01-01', updatedAt: '2026-01-01',
};

describe('workflow account matching', () => {
  it('matches verified account email case-insensitively without requiring emails for other volunteers', () => {
    const result = resolveWorkflowUser([user, { ...user, userId: 'id-2', email: '' }], 'Person@Example.com');
    expect(result.user?.userId).toBe('id-1');
  });

  it('does not select an unlinked, inactive or ambiguous account', () => {
    expect(resolveWorkflowUser([user], 'other@example.com').user).toBeUndefined();
    expect(resolveWorkflowUser([{ ...user, active: 'false' }], 'person@example.com').message).toContain('inactive');
    expect(resolveWorkflowUser([user, { ...user, userId: 'id-2', active: 'false' }], 'person@example.com').message).toContain('multiple');
  });
});
