import nodemailer from 'nodemailer';
import type { EmailSettings } from '../domain/emailSettings';

export interface EmailPayload {
  to: string;
  subject: string;
  body: string;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class EmailService {
  constructor(private settings: EmailSettings) {}

  private interpolate(template: string, vars: Record<string, string>): string {
    let result = template;
    for (const [key, value] of Object.entries(vars)) {
      result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    }
    return result;
  }

  async send(payload: EmailPayload): Promise<EmailResult> {
    return this.sendEmail(payload);
  }

  async sendVisitAssignment(
    toEmail: string,
    vars: {
      volunteerName: string;
      prospectName: string;
      prospectAddress: string;
      prospectPhone?: string;
      prospectEmail?: string;
    },
  ): Promise<EmailResult> {
    const subject = `New Prospect Visit Assignment - ${vars.prospectName}`;
    const body = this.interpolate(this.settings.visitAssignmentTemplate, {
      volunteerName: vars.volunteerName,
      prospectName: vars.prospectName,
      prospectAddress: vars.prospectAddress,
      prospectPhone: vars.prospectPhone || '(not provided)',
      prospectEmail: vars.prospectEmail || '(not provided)',
    });
    return this.sendEmail({ to: toEmail, subject, body });
  }

  async sendFollowUpAssignment(
    toEmail: string,
    vars: {
      volunteerName: string;
      prospectName: string;
      prospectAddress: string;
      prospectPhone?: string;
      prospectEmail?: string;
      taskType: string;
      dueDate: string;
      taskDescription: string;
    },
  ): Promise<EmailResult> {
    const subject = `Follow-up Assignment - ${vars.prospectName}`;
    const body = this.interpolate(this.settings.followUpAssignmentTemplate, {
      volunteerName: vars.volunteerName,
      prospectName: vars.prospectName,
      prospectAddress: vars.prospectAddress,
      prospectPhone: vars.prospectPhone || '(not provided)',
      prospectEmail: vars.prospectEmail || '(not provided)',
      taskType: vars.taskType,
      dueDate: vars.dueDate || '(not set)',
      description: vars.taskDescription,
    });
    return this.sendEmail({ to: toEmail, subject, body });
  }

  private async sendEmail(payload: EmailPayload): Promise<EmailResult> {
    try {
      const transporter = nodemailer.createTransport({
        host: this.settings.smtpHost,
        port: this.settings.smtpPort,
        secure: this.settings.smtpPort === 465,
        auth: {
          user: this.settings.smtpUser,
          pass: this.settings.smtpPassword,
        },
      });

      const info = await transporter.sendMail({
        from: `"${this.settings.fromName}" <${this.settings.fromEmail}>`,
        to: payload.to,
        subject: payload.subject,
        text: payload.body,
        html: this.bodyToHtml(payload.body),
      });

      return {
        success: true,
        messageId: info.messageId,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown email error',
      };
    }
  }

  private bodyToHtml(body: string): string {
    return `<pre style="font-family: Arial, sans-serif; white-space: pre-wrap; word-wrap: break-word;">${this.escapeHtml(body)}</pre>`;
  }

  private escapeHtml(text: string): string {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return text.replace(/[&<>"']/g, (m) => map[m]);
  }
}

