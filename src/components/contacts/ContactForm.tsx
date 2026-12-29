import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { Controller, useForm } from 'react-hook-form';
import { contactSchema, emptyContact, type Contact } from '../../domain/contact';
import { fieldOptions } from '../../config/fieldOptions';
import type { AppUser } from '../../domain/followUp';

type ContactFormProps = {
  initialValue?: Contact;
  submitLabel: string;
  isSaving?: boolean;
  volunteers?: AppUser[];
  onSubmit: (contact: Contact) => Promise<void>;
  onCancel?: () => void;
};

const fieldGroups = [
  {
    title: 'Contact information',
    fields: [
      { key: 'name', label: 'Contact Name', kind: 'text', required: true },
      { key: 'type', label: 'Type', kind: 'select', required: true },
      { key: 'dateAdded', label: 'Date Added', kind: 'date' },
      { key: 'email', label: 'Email', kind: 'email' },
      { key: 'phone', label: 'Phone', kind: 'tel' },
      { key: 'addressLine1', label: 'Street Address', kind: 'text', required: true },
      { key: 'addressLine2', label: 'Apartment, Suite, etc. (optional)', kind: 'text' },
      { key: 'city', label: 'City', kind: 'text' },
      { key: 'state', label: 'State', kind: 'text' },
      { key: 'zip', label: 'ZIP Code', kind: 'text' },
      { key: 'familyStatus', label: 'Family Status', kind: 'select' },
      { key: 'memberContact', label: 'Member Contact', kind: 'text' },
      { key: 'amcContact', label: 'AMC Contact (if applicable)', kind: 'text' },
    ],
  },
  {
    title: 'Source and background',
    fields: [{ key: 'description', label: 'Reason for contact / prospect background', kind: 'textarea' }],
  },
  {
    title: 'Compassion cards',
    fields: [
      { key: 'sendCompassionCards', label: 'Send Compassion Cards?', kind: 'select' },
      { key: 'cardTypes', label: 'Type of Card Needed', kind: 'textarea', hint: 'Use commas to preserve multiple values.' },
      { key: 'cardsWeek1', label: 'Number of Cards Sent Week 1', kind: 'number' },
      { key: 'cardsWeek2', label: 'Number of Cards Sent Week 2', kind: 'number' },
      { key: 'cardsWeek3', label: 'Number of Cards Sent Week 3', kind: 'number' },
      { key: 'additionalCards', label: 'Additional Cards Sent', kind: 'number' },
      { key: 'totalCardCount', label: 'Total Card Count', kind: 'readonly', hint: 'Calculated from the card counts when saved.' },
      { key: 'otherActions', label: 'Other Prospecting Actions', kind: 'textarea', hint: 'Use commas to preserve multiple values.' },
    ],
  },
  {
    title: 'Visits and outreach',
    fields: [
      { key: 'needVisit', label: 'Need A Visit?', kind: 'select' },
      { key: 'visitDate', label: 'Date of Visit Made', kind: 'date' },
      { key: 'visitNotes', label: 'Members Who Visited + Notes', kind: 'volunteer-select' },
    ],
  },
  {
    title: 'Bible study',
    fields: [
      { key: 'bibleStudyStatus', label: 'Currently In A Bible Study?', kind: 'select' },
      { key: 'studyStartDate', label: 'Start Date of Bible Study', kind: 'date' },
      { key: 'studyProgress', label: 'Bible Study Used & Progress', kind: 'textarea', hint: 'Use commas to preserve multiple values.' },
      { key: 'studyNotes', label: 'Bible study notes', kind: 'textarea' },
    ],
  },
  {
    title: 'House 2 House, Heart 2 Heart (HTH) Monthly Mailers',
    fields: [
      { key: 'hth', label: 'HTH Mailer Status', kind: 'select' },
      { key: 'hthSignupDate', label: 'Date signed up for HTH', kind: 'date' },
    ],
  },
  {
    title: 'Mentor and outcome',
    fields: [
      { key: 'mentor', label: 'Assigned Mentor', kind: 'text' },
      { key: 'outcome', label: 'End Result of Efforts', kind: 'select' },
      { key: 'outcomeDate', label: 'End results date', kind: 'date' },
      { key: 'tryAgainDate', label: 'Try again by date', kind: 'date', hint: 'If outcome is "Try Later", set a follow-up date.' },
    ],
  },
  {
    title: 'Advanced / Legacy',
    fields: [
      { key: 'cardNumber', label: 'Card_number (legacy identifier)', kind: 'text', hint: 'Kept for compatibility; application identity uses a separate Contact ID.' },
      { key: 'few', label: 'Few — hot contact', kind: 'checkbox', hint: 'Unknown source values are preserved unless you change this checkbox.' },
      { key: 'whyContact', label: 'why Contact', kind: 'textarea' },
      { key: 'whyFew', label: 'Why Few', kind: 'textarea' },
    ],
  },
] as const;

function isChecked(value: string): boolean {
  return ['true', 'yes', '1', 'x', 'y'].includes(value.trim().toLocaleLowerCase());
}

export function ContactForm({ initialValue, submitLabel, isSaving, volunteers = [], onSubmit, onCancel }: ContactFormProps) {
  const form = useForm<Contact>({
    resolver: zodResolver(contactSchema),
    defaultValues: initialValue ?? { ...emptyContact(), dateAdded: format(new Date(), 'yyyy-MM-dd') },
  });

  const activeVolunteers = volunteers.filter((v) => v.active === 'true');

  return (
    <form
      className="contact-form"
      onSubmit={form.handleSubmit(async (contact) => {
        await onSubmit(contact);
      })}
      noValidate
    >
      {fieldGroups.map((group) => (
        <fieldset className="form-section" key={group.title}>
          <legend>{group.title}</legend>
          <div className="form-grid">
            {group.fields.map((field) => {
              const key = field.key as keyof Contact;
              const options = field.key in fieldOptions
                ? fieldOptions[field.key as keyof typeof fieldOptions]
                : undefined;
              const value = form.watch(key);
              const error = form.formState.errors[key]?.message;
              const controlId = `contact-${field.key}`;
              const hint = 'hint' in field ? field.hint : undefined;
              const isAddressField = ['addressLine1', 'addressLine2', 'city', 'state', 'zip'].includes(field.key);
              const spanClass = field.kind === 'textarea' || (isAddressField && field.key === 'addressLine1') ? ' span-two' : '';

              return (
                <div className={`form-field${spanClass}`} key={field.key}>
                  <label htmlFor={controlId}>
                    {field.label}
                    {'required' in field && field.required && <span className="required-mark"> *</span>}
                  </label>
                  {field.kind === 'checkbox' ? (
                    <Controller
                      control={form.control}
                      name="few"
                      render={({ field: control }) => (
                        <div className="checkbox-control">
                          <input
                            id={controlId}
                            type="checkbox"
                            checked={isChecked(control.value)}
                            onChange={(event) => control.onChange(event.target.checked ? 'TRUE' : 'FALSE')}
                          />
                          <label htmlFor={controlId}>Mark as a “Few” hot contact</label>
                        </div>
                      )}
                    />
                  ) : field.kind === 'volunteer-select' ? (
                    <select id={controlId} {...form.register(key)} aria-invalid={Boolean(error)}>
                      <option value="">Select…</option>
                      {activeVolunteers.map((volunteer) => (
                        <option key={volunteer.userId} value={volunteer.displayName}>
                          {volunteer.displayName}
                        </option>
                      ))}
                      {value && !activeVolunteers.some((v) => v.displayName === value) && (
                        <option value={value}>Preserve existing: {value}</option>
                      )}
                    </select>
                  ) : field.kind === 'select' ? (
                    <select id={controlId} {...form.register(key)} aria-invalid={Boolean(error)}>
                      <option value="">Select…</option>
                      {value && !options?.some((option) => option === value) && (
                        <option value={value}>Preserve existing: {value}</option>
                      )}
                      {options?.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  ) : field.kind === 'textarea' ? (
                    <textarea id={controlId} rows={3} {...form.register(key)} aria-invalid={Boolean(error)} />
                  ) : (
                    <input
                      id={controlId}
                      type={field.kind === 'readonly' || field.kind === 'date' || field.kind === 'number' ? 'text' : field.kind}
                      readOnly={field.kind === 'readonly'}
                      {...form.register(key)}
                      aria-invalid={Boolean(error)}
                    />
                  )}
                  {hint && <span className="field-hint">{hint}</span>}
                  {field.kind === 'date' && <span className="field-hint">To change this date, use YYYY-MM-DD.</span>}
                  {field.key === 'few' && value && !['true', 'yes', '1', 'x', 'y', 'false', 'no', '0'].includes(value.toLocaleLowerCase()) && (
                    <span className="field-hint">Legacy value retained: {value}</span>
                  )}
                  {error && <span className="field-error" role="alert">{String(error)}</span>}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      {form.formState.errors.root && <p className="form-error" role="alert">{form.formState.errors.root.message}</p>}
      <div className="form-actions">
        {onCancel && <button className="button button-secondary" type="button" onClick={onCancel} disabled={isSaving}>Cancel</button>}
        <button className="button button-primary" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
