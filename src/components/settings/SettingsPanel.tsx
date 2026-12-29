import { useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { emailSettingsSchema, type EmailSettings } from '../../domain/emailSettings';
import { useToast } from '../../contexts/ToastContext';

interface Props {
  settings: EmailSettings | null;
  onSave: (settings: EmailSettings) => Promise<void>;
  disabled?: boolean;
}

export function SettingsPanel({ settings, onSave, disabled = false }: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [message, setMessage] = useState('');
  const { addToast } = useToast();

  const { register, handleSubmit, formState: { errors }, reset, watch } = useForm<EmailSettings>({
    resolver: zodResolver(emailSettingsSchema),
    defaultValues: settings || {
      smtpHost: '',
      smtpPort: 587,
      smtpUser: '',
      smtpPassword: '',
      fromEmail: '',
      fromName: '',
      visitAssignmentTemplate: '{volunteerName}, you have been assigned to visit {prospectName} at {prospectAddress}. Please let us know if you have any questions.',
      followUpAssignmentTemplate: '{volunteerName}, please follow up on {prospectName}.\n\nTask: {taskType}\nDue Date: {dueDate}\nDetails: {description}\n\nContact Information:\nAddress: {prospectAddress}\nPhone: {prospectPhone}\nEmail: {prospectEmail}\n\nPlease let us know if you have any questions.',
    },
  });

  const formValues = watch();

  const onSubmit: SubmitHandler<EmailSettings> = async (data) => {
    setIsSaving(true);
    setMessage('');
    try {
      await onSave(data);
      addToast('Email settings saved successfully!', 'success');
      setMessage('');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to save settings';
      addToast(errorMsg, 'error');
      setMessage(errorMsg);
    } finally {
      setIsSaving(false);
    }
  };

  const sendTestEmail = async () => {
    setIsTesting(true);
    setMessage('');
    try {
      const response = await fetch('/Evangelism/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'test',
          settings: formValues,
          to: formValues.fromEmail,
          subject: 'Test Email from Outreach Contact Manager',
          body: 'If you received this email, your SMTP settings are configured correctly!',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `HTTP ${response.status}`);
      }

      const result = await response.json() as any;
      if (result.success) {
        addToast('Test email sent successfully!', 'success');
        setMessage('');
      } else {
        const errorMsg = result.error || 'Failed to send test email';
        addToast(errorMsg, 'error');
        setMessage(errorMsg);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to send test email';
      addToast(errorMsg, 'error');
      setMessage(errorMsg);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="settings-panel">
      <h2>Email Settings</h2>
      
      <div className="settings-info">
        <h3>Gmail Setup Instructions</h3>
        <p>If you use Gmail with 2FA enabled, you must generate an <strong>App Password</strong> instead of using your regular Gmail password:</p>
        <ol>
          <li>Make sure <strong>2-Step Verification is enabled</strong> on your Google Account</li>
          <li>Go directly to <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">myaccount.google.com/apppasswords</a></li>
          <li>Select "Mail" and "Windows Computer" (or your device type)</li>
          <li>Google will generate a 16-character password — use this in the SMTP Password field below, and enter your email address in the SMTP User field</li>
        </ol>
        <p style={{marginTop: '12px', fontSize: '13px', fontStyle: 'italic'}}>After saving, click "Send Test Email" to verify your settings work correctly.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <fieldset disabled={disabled || isSaving}>
          <div className="form-group">
            <label htmlFor="smtpHost">SMTP Host</label>
            <input
              id="smtpHost"
              type="text"
              placeholder="smtp.gmail.com"
              {...register('smtpHost')}
              required
            />
            {errors.smtpHost && <span className="error">{errors.smtpHost.message}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="smtpPort">SMTP Port</label>
            <input
              id="smtpPort"
              type="number"
              placeholder="587"
              {...register('smtpPort', { valueAsNumber: true })}
              required
            />
            {errors.smtpPort && <span className="error">{errors.smtpPort.message}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="smtpUser">SMTP User (Email)</label>
            <input
              id="smtpUser"
              type="email"
              placeholder="your-email@gmail.com"
              {...register('smtpUser')}
              required
            />
            {errors.smtpUser && <span className="error">{errors.smtpUser.message}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="smtpPassword">SMTP Password</label>
            <input
              id="smtpPassword"
              type="password"
              placeholder="••••••••"
              {...register('smtpPassword')}
              required
            />
            {errors.smtpPassword && <span className="error">{errors.smtpPassword.message}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="fromEmail">From Email Address</label>
            <input
              id="fromEmail"
              type="email"
              placeholder="noreply@church.com"
              {...register('fromEmail')}
              required
            />
            {errors.fromEmail && <span className="error">{errors.fromEmail.message}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="fromName">From Name</label>
            <input
              id="fromName"
              type="text"
              placeholder="Church Name"
              {...register('fromName')}
              required
            />
            {errors.fromName && <span className="error">{errors.fromName.message}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="visitAssignmentTemplate">Visit Assignment Email Template</label>
            <textarea
              id="visitAssignmentTemplate"
              rows={4}
              placeholder="Enter template with variables like {volunteerName}, {prospectName}, {prospectAddress}"
              {...register('visitAssignmentTemplate')}
              required
            />
            {errors.visitAssignmentTemplate && <span className="error">{errors.visitAssignmentTemplate.message}</span>}
            <small>Available variables: {'{'} volunteerName{'}'}, {'{'} prospectName{'}'}, {'{'} prospectAddress{'}'}, {'{'} prospectPhone{'}'}, {'{'} prospectEmail{'}'}</small>
          </div>

          <div className="form-group">
            <label htmlFor="followUpAssignmentTemplate">Follow-up Assignment Email Template</label>
            <textarea
              id="followUpAssignmentTemplate"
              rows={4}
              placeholder="Enter template with variables like {volunteerName}, {prospectName}, {taskType}, {dueDate}"
              {...register('followUpAssignmentTemplate')}
              required
            />
            {errors.followUpAssignmentTemplate && <span className="error">{errors.followUpAssignmentTemplate.message}</span>}
            <small>Available variables: {'{'} volunteerName{'}'}, {'{'} prospectName{'}'}, {'{'} prospectAddress{'}'}, {'{'} prospectPhone{'}'}, {'{'} prospectEmail{'}'}, {'{'} taskType{'}'}, {'{'} dueDate{'}'}, {'{'} description{'}'}</small>
          </div>

          <div className="form-actions">
            <button type="submit" disabled={isSaving || isTesting}>
              {isSaving ? 'Saving...' : 'Save Settings'}
            </button>
            <button type="button" onClick={() => reset()} disabled={isSaving || isTesting}>
              Reset
            </button>
            <button type="button" onClick={sendTestEmail} disabled={isSaving || isTesting} className="button-secondary">
              {isTesting ? 'Sending...' : 'Send Test Email'}
            </button>
          </div>
        </fieldset>
      </form>

      {message && (
        <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      <style>{`
        .settings-panel {
          max-width: 600px;
          margin: 20px 0;
          padding: 20px;
          border: 1px solid #ddd;
          border-radius: 4px;
        }

        .settings-panel h2 {
          margin-top: 0;
          color: #333;
        }

        .settings-info {
          margin-bottom: 24px;
          padding: 16px;
          background-color: #f0f8ff;
          border-left: 4px solid #0066cc;
          border-radius: 4px;
        }

        .settings-info h3 {
          margin-top: 0;
          margin-bottom: 12px;
          color: #0052a3;
          font-size: 16px;
        }

        .settings-info p {
          margin: 0 0 12px 0;
          color: #333;
          font-size: 14px;
          line-height: 1.5;
        }

        .settings-info ol {
          margin: 0;
          padding-left: 20px;
          color: #333;
          font-size: 14px;
          line-height: 1.6;
        }

        .settings-info li {
          margin-bottom: 8px;
        }

        .settings-info a {
          color: #0066cc;
          text-decoration: none;
        }

        .settings-info a:hover {
          text-decoration: underline;
        }

        .form-group {
          margin-bottom: 16px;
        }

        .form-group label {
          display: block;
          margin-bottom: 6px;
          font-weight: 500;
          color: #333;
        }

        .form-group input,
        .form-group textarea {
          width: 100%;
          padding: 8px 12px;
          border: 1px solid #ccc;
          border-radius: 4px;
          font-size: 14px;
          font-family: inherit;
        }

        .form-group input:disabled,
        .form-group textarea:disabled {
          background-color: #f5f5f5;
          cursor: not-allowed;
        }

        .form-group input:focus,
        .form-group textarea:focus {
          outline: none;
          border-color: #0066cc;
          box-shadow: 0 0 0 3px rgba(0, 102, 204, 0.1);
        }

        .form-group small {
          display: block;
          margin-top: 6px;
          color: #666;
          font-size: 12px;
        }

        .error {
          display: block;
          color: #d32f2f;
          font-size: 12px;
          margin-top: 4px;
        }

        .form-actions {
          display: flex;
          gap: 12px;
          margin-top: 24px;
        }

        .form-actions button {
          padding: 10px 20px;
          border: 1px solid #ccc;
          border-radius: 4px;
          background-color: white;
          color: #333;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
        }

        .form-actions button[type="submit"] {
          background-color: #0066cc;
          color: white;
          border-color: #0066cc;
        }

        .form-actions button[type="submit"]:hover:not(:disabled) {
          background-color: #0052a3;
        }

        .form-actions button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .message {
          margin-top: 16px;
          padding: 12px;
          border-radius: 4px;
          font-size: 14px;
        }

        .message.success {
          background-color: #e8f5e9;
          color: #2e7d32;
          border: 1px solid #c8e6c9;
        }

        .message.error {
          background-color: #ffebee;
          color: #c62828;
          border: 1px solid #ffcdd2;
        }

        fieldset:disabled {
          opacity: 0.6;
        }
      `}</style>
    </div>
  );
}
