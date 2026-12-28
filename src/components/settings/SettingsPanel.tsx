import { useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { emailSettingsSchema, type EmailSettings } from '../../domain/emailSettings';

interface Props {
  settings: EmailSettings | null;
  onSave: (settings: EmailSettings) => Promise<void>;
  disabled?: boolean;
}

export function SettingsPanel({ settings, onSave, disabled = false }: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');

  const { register, handleSubmit, formState: { errors }, reset } = useForm<EmailSettings>({
    resolver: zodResolver(emailSettingsSchema),
    defaultValues: settings || {
      smtpHost: '',
      smtpPort: 587,
      smtpUser: '',
      smtpPassword: '',
      fromEmail: '',
      fromName: '',
      visitAssignmentTemplate: '{volunteerName}, you have been assigned to visit {prospectName} at {prospectAddress}. Please let us know if you have any questions.',
      followUpAssignmentTemplate: '{volunteerName}, please follow up on {prospectName}. Task: {taskType}. Due: {dueDate}',
    },
  });

  const onSubmit: SubmitHandler<EmailSettings> = async (data) => {
    setIsSaving(true);
    setMessage('');
    try {
      await onSave(data);
      setMessage('Settings saved successfully!');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="settings-panel">
      <h2>Email Settings</h2>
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
            <button type="submit" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Settings'}
            </button>
            <button type="button" onClick={() => reset()} disabled={isSaving}>
              Reset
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
