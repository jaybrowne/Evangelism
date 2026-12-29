import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ContactForm } from './ContactForm';
import type { Contact } from '../../domain/contact';
import { useSheetSession } from '../../hooks/sheetSession';

export function ContactFormPage() {
  const { repository, mode, workflowRepository } = useSheetSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: workflow } = useQuery({
    queryKey: ['workflow', mode],
    queryFn: () => workflowRepository!.list(),
    enabled: Boolean(workflowRepository),
  });
  const mutation = useMutation({
    mutationFn: (contact: Contact) => repository.createContact(contact),
    onSuccess: async (contact) => {
      await queryClient.invalidateQueries();
      navigate(`/contacts/${contact.id}`);
    },
  });

  if (mode !== 'demo' && mode !== 'local') return <section className="page"><p>Creating live contacts is not available yet.</p></section>;

  return (
    <section className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">CONTACTS / NEW</p>
          <h1>Add contact</h1>
          <p className="page-subtitle">Type is required; Contact Name can be added later.</p>
        </div>
      </div>
      {mutation.error && <p className="form-error" role="alert">{mutation.error.message}</p>}
      <ContactForm
        submitLabel="Save contact"
        isSaving={mutation.isPending}
        volunteers={workflow?.users}
        onSubmit={async (contact) => {
          mutation.mutate(contact);
        }}
      />
    </section>
  );
}
