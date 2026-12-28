import type { AppUser } from './followUp';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function resolveWorkflowUser(users: AppUser[], email: string): {
  user?: AppUser;
  message: string;
} {
  const normalized = normalizeEmail(email);
  const matches = users.filter((user) => user.email && normalizeEmail(user.email) === normalized);
  if (matches.length > 1) {
    return { message: 'This Google email is linked to multiple volunteers. A coordinator must correct the directory.' };
  }
  if (!matches.length) {
    return { message: 'Your Google email is not linked to a volunteer. Ask a coordinator to add it in the volunteer directory.' };
  }
  if (matches[0].active !== 'true') {
    return { message: 'Your volunteer entry is inactive. Ask a coordinator to review the directory.' };
  }
  return { user: matches[0], message: '' };
}
