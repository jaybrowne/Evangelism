import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fieldOptions } from '../../config/fieldOptions';
import { contactDisplayName } from '../../domain/contact';
import { useSheetSession } from '../../hooks/sheetSession';

export function ContactListPage() {
  const { repository, mode } = useSheetSession();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const queryClient = useQueryClient();
  const filters = { query, type };
  const { data: contacts = [], isPending, error } = useQuery({
    queryKey: ['contacts', mode, filters],
    queryFn: () => repository.listContacts(filters),
  });
  const deleteMutation = useMutation({
    mutationFn: repository.softDeleteContact.bind(repository),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['contacts'] }),
  });

  async function deleteContact(id: string, name: string) {
    if (!window.confirm(`Hide ${name} from the contact list? The record will not be physically deleted.`)) return;
    deleteMutation.mutate(id);
  }

  return (
    <section className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">CONTACTS</p>
          <h1>Contacts</h1>
          <p className="page-subtitle">Search and manage contacts.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {(mode === 'demo' || mode === 'local') && <Link className="button button-primary" to="/contacts/import">Import from Excel</Link>}
          {(mode === 'demo' || mode === 'local') && <Link className="button button-primary" to="/contacts/new">Add contact <span aria-hidden="true">+</span></Link>}
        </div>
      </div>

      <div className="filter-bar">
        <label className="search-control">
          <span className="sr-only">Search name, address, phone, or member contact</span>
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            placeholder="Search name, address, phone, member…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="filter-control">
          <span className="sr-only">Filter by type</span>
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">All types</option>
            {fieldOptions.type.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
      </div>

      {mode === 'live' && <p className="muted-copy">Live creation and soft-delete are not available yet. Existing contacts can be edited.</p>}
      {error && <p className="form-error" role="alert">{error.message}</p>}
      {deleteMutation.error && <p className="form-error" role="alert">{deleteMutation.error.message}</p>}
      <div className="table-shell">
        <table className="contacts-table">
          <thead>
            <tr>
              <th scope="col">Contact</th>
              <th scope="col">Date entered</th>
              <th scope="col">Member contact</th>
              <th scope="col">Cards</th>
              <th scope="col">Visit</th>
              <th scope="col">Visit date</th>
              <th scope="col">Bible study</th>
              <th scope="col">Outcome</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              <tr><td colSpan={9} className="table-message">Loading contacts…</td></tr>
            ) : error ? (
              <tr><td colSpan={9} className="table-message">Contacts could not be loaded.</td></tr>
            ) : contacts.length === 0 ? (
              <tr><td colSpan={9} className="table-message">No contacts match these filters.</td></tr>
            ) : contacts.map((contact) => (
              <tr key={contact.id}>
                <td>
                  <Link className="contact-name" to={`/contacts/${contact.id}`}>{contactDisplayName(contact)}</Link>
                  <span className="table-secondary">{contact.type}</span>
                </td>
                <td>{contact.dateAdded || '—'}</td>
                <td>{contact.memberContact || '—'}</td>
                <td><span className={`status-pill${contact.sendCompassionCards === 'Yes' ? ' status-active' : ''}`}>{contact.sendCompassionCards || '—'}</span></td>
                <td>{contact.needVisit || '—'}</td>
                <td>{contact.visitDate || '—'}</td>
                <td>{contact.bibleStudyStatus || '—'}</td>
                <td>{contact.outcome || '—'}</td>
                <td>{(mode === 'demo' || mode === 'local') && <button className="text-button" onClick={() => void deleteContact(contact.id, contactDisplayName(contact))}>Hide</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="table-footer">{contacts.length} contact{contacts.length === 1 ? '' : 's'} shown · {mode === 'local' ? 'local' : mode === 'live' ? 'test sheet' : 'demo'} data</p>
    </section>
  );
}
