import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ContactForm } from './ContactForm';
import type { Contact, ContactPatch, ContactRecord } from '../../domain/contact';
import { contactDisplayName, formatFullAddress } from '../../domain/contact';
import { CONTACT_COLUMNS } from '../../domain/sheetAdapters';
import { useSheetSession } from '../../hooks/sheetSession';
import { ContactActivity } from '../followups/ContactActivity';

export function ContactDetailPage() {
  const { repository, mode, workflowRepository } = useSheetSession();
  const { contactId = '' } = useParams();
  const [editing, setEditing] = useState(false);
  const [editSnapshot, setEditSnapshot] = useState<ContactRecord>();
  const queryClient = useQueryClient();
  const { data: contact, isPending, error } = useQuery({
    queryKey: ['contact', mode, contactId],
    queryFn: () => repository.getContact(contactId),
  });
  const { data: workflow } = useQuery({
    queryKey: ['workflow', mode],
    queryFn: () => workflowRepository!.list(),
    enabled: Boolean(workflowRepository) && editing,
  });
  const mutation = useMutation({
    mutationFn: (updated: Contact) => {
      if (!editSnapshot) throw new Error('Edit snapshot is missing. Refresh and try again.');
      const patch: ContactPatch = {};
      for (const { key } of CONTACT_COLUMNS) {
        if (key !== 'totalCardCount' && updated[key] !== editSnapshot[key]) patch[key] = updated[key];
      }
      return repository.updateContact(contactId, patch, editSnapshot);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setEditing(false);
    },
  });

  if (isPending) return <section className="page"><p>Loading contact…</p></section>;
  if (error) return <section className="page"><p className="form-error" role="alert">{error.message}</p></section>;
  if (!contact) {
    return (
      <section className="page">
        <h1>Contact not found</h1>
        <p>This contact may have been hidden or removed.</p>
        <Link className="text-link" to="/contacts">Back to contacts</Link>
      </section>
    );
  }

  return (
    <section className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow"><Link to="/contacts">CONTACTS</Link> / DETAIL</p>
          <h1>{contactDisplayName(contact)}</h1>
          <p className="page-subtitle">{contact.type || 'Type not set'}{contact.memberContact ? ` · Member contact: ${contact.memberContact}` : ''}</p>
        </div>
        {!editing && <button className="button button-secondary" onClick={() => { setEditSnapshot(contact); setEditing(true); }}>Edit contact</button>}
      </div>
      {mutation.error && <p className="form-error" role="alert">{mutation.error.message}</p>}
      {editing ? (
        <ContactForm
          initialValue={editSnapshot}
          submitLabel="Save changes"
          isSaving={mutation.isPending}
          volunteers={workflow?.users}
          onSubmit={async (updated) => { mutation.mutate(updated); }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <div className="detail-grid">
          {[
            ['Email', contact.email],
            ['Phone', contact.phone],
            ['Address', formatFullAddress(contact)],
            ['Reason for contact', contact.description],
            ['Cards requested', contact.sendCompassionCards],
            ['Card type(s)', contact.cardTypes],
            ['Visit needed', contact.needVisit],
            ['Bible study', contact.bibleStudyStatus],
            ['Study notes', contact.studyNotes],
            ['Mentor', contact.mentor],
            ['Outcome', contact.outcome],
            ['Try again by date', contact.tryAgainDate],
          ].map(([label, value]) => (
            <article className="detail-card" key={label}>
              <span>{label}</span>
              <strong>{value || '—'}</strong>
            </article>
          ))}
          <div className="detail-activity"><ContactActivity key={contact.id} contactId={contact.id} /></div>
        </div>
      )}
    </section>
  );
}
