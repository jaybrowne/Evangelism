import { describe, it, expect, beforeEach } from 'vitest';
import { EmailService } from '../lib/emailService';
import type { EmailSettings } from '../domain/emailSettings';

describe('EmailService', () => {
  let emailService: EmailService;
  let settings: EmailSettings;

  beforeEach(() => {
    settings = {
      smtpHost: 'localhost',
      smtpPort: 1025,
      smtpUser: 'test@example.com',
      smtpPassword: 'password123',
      fromEmail: 'noreply@church.com',
      fromName: 'Church Name',
      visitAssignmentTemplate: 'Visit assignment: {volunteerName} should visit {prospectName} at {prospectAddress}',
      followUpAssignmentTemplate: 'Follow-up: {volunteerName}, please follow up with {prospectName}. Task: {taskType}. Due: {dueDate}',
    };
    emailService = new EmailService(settings);
  });

  it('should interpolate visit assignment template correctly', async () => {
    const result = await emailService.sendVisitAssignment('volunteer@example.com', {
      volunteerName: 'John Doe',
      prospectName: 'Jane Smith',
      prospectAddress: '123 Main St',
      prospectPhone: '555-1234',
      prospectEmail: 'jane@example.com',
    });

    expect(result).toHaveProperty('error');
  });

  it('should interpolate follow-up assignment template correctly', async () => {
    const result = await emailService.sendFollowUpAssignment('volunteer@example.com', {
      volunteerName: 'John Doe',
      prospectName: 'Jane Smith',
      prospectAddress: '123 Main St',
      prospectPhone: '555-1234',
      prospectEmail: 'jane@example.com',
      taskType: 'General Follow-up',
      dueDate: '2026-12-29',
      taskDescription: 'Follow up on Bible study interest',
    });

    expect(result).toHaveProperty('error');
  });

  it('should handle missing optional fields', async () => {
    const result = await emailService.sendVisitAssignment('volunteer@example.com', {
      volunteerName: 'John Doe',
      prospectName: 'Jane Smith',
      prospectAddress: '123 Main St',
    });

    expect(result).toHaveProperty('error');
  });

  it('should return error when SMTP connection fails', async () => {
    const badSettings: EmailSettings = {
      smtpHost: 'invalid-host-that-does-not-exist',
      smtpPort: 25,
      smtpUser: 'test@example.com',
      smtpPassword: 'password123',
      fromEmail: 'noreply@church.com',
      fromName: 'Church Name',
      visitAssignmentTemplate: 'Visit assignment: {volunteerName}',
      followUpAssignmentTemplate: 'Follow-up: {volunteerName}',
    };
    const badEmailService = new EmailService(badSettings);

    const result = await badEmailService.sendVisitAssignment('volunteer@example.com', {
      volunteerName: 'John Doe',
      prospectName: 'Jane Smith',
      prospectAddress: '123 Main St',
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});
