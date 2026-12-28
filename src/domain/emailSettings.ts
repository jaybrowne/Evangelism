import { z } from 'zod';

export const emailSettingsSchema = z.object({
  smtpHost: z.string().min(1, 'Enter SMTP server host.'),
  smtpPort: z.number().min(1, 'Port must be between 1-65535.').max(65535, 'Port must be between 1-65535.'),
  smtpUser: z.string().min(1, 'Enter SMTP username or email.'),
  smtpPassword: z.string().min(1, 'Enter SMTP password.'),
  fromEmail: z.string().email('Enter a valid email address.'),
  fromName: z.string().min(1, 'Enter your name or organization name.'),
  visitAssignmentTemplate: z.string().min(1, 'Enter a visit assignment template.'),
  followUpAssignmentTemplate: z.string().min(1, 'Enter a follow-up assignment template.'),
});

export type EmailSettings = z.infer<typeof emailSettingsSchema>;

export const emailTemplateSchema = z.object({
  visitAssignment: z.object({
    subject: z.string().min(1),
    body: z.string().min(1),
  }),
  followUpAssignment: z.object({
    subject: z.string().min(1),
    body: z.string().min(1),
  }),
});

export type EmailTemplate = z.infer<typeof emailTemplateSchema>;

export const defaultEmailTemplates: EmailTemplate = {
  visitAssignment: {
    subject: 'New Prospect Visit Assignment - {prospectName}',
    body: `Hi {volunteerName},

You've been assigned to visit {prospectName}.

**Contact Information:**
- Address: {prospectAddress}
- Phone: {prospectPhone}
- Email: {prospectEmail}

**About this prospect:**
{prospectDescription}

**What to do:**
Please plan to visit {prospectName} at a convenient time and report back on the status. Use the app to log your visit outcome.

If you have any questions, please reach out to your coordinator.

Thanks for your service!`,
  },
  followUpAssignment: {
    subject: 'Follow-up Assignment - {prospectName}',
    body: `Hi {volunteerName},

You've been assigned a follow-up task for {prospectName}.

**Task:** {taskType}
**Due Date:** {dueDate}

**Prospect Information:**
- Name: {prospectName}
- Address: {prospectAddress}
- Phone: {prospectPhone}

**Task Details:**
{taskDescription}

Please complete this task and update the app with your progress.

Thanks!`,
  },
};
