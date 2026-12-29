import { isValid, parse, parseISO, isWithinInterval, startOfMonth, endOfMonth } from 'date-fns';
import type { ContactRecord } from '../domain/contact';
import { formatFullAddress } from '../domain/contact';
import type { ContactFilters, DashboardMetrics } from './ContactRepository';

export function filterContacts(contacts: ContactRecord[], filters: ContactFilters = {}): ContactRecord[] {
  const query = filters.query?.trim().toLocaleLowerCase();
  return contacts
    .filter((contact) => contact.deletedAt === null)
    .filter((contact) => !query || [contact.name, formatFullAddress(contact), contact.phone, contact.memberContact]
      .some((value) => value.toLocaleLowerCase().includes(query)))
    .filter((contact) => !filters.type || contact.type === filters.type)
    .filter((contact) => !filters.needVisit || contact.needVisit === filters.needVisit)
    .filter((contact) => !filters.bibleStudyStatus || contact.bibleStudyStatus === filters.bibleStudyStatus)
    .filter((contact) => !filters.outcome || contact.outcome === filters.outcome)
    .filter((contact) => !filters.cardsRequested || contact.sendCompassionCards === filters.cardsRequested)
    .filter((contact) => !filters.memberContact || contact.memberContact === filters.memberContact)
    .map((contact) => ({ ...contact }));
}

export function dashboardMetrics(contacts: ContactRecord[], today: string): DashboardMetrics {
  const active = contacts.filter((contact) => contact.deletedAt === null);
  const now = parseISO(today);
  return {
    totalContacts: active.length,
    newContacts: active.filter((contact) => {
      if (!contact.dateAdded) return false;
      const iso = parseISO(contact.dateAdded);
      const date = isValid(iso) ? iso : parse(contact.dateAdded, 'M/d/yyyy', new Date(2000, 0, 1));
      return isValid(date) && isWithinInterval(date, { start: startOfMonth(now), end: endOfMonth(now) });
    }).length,
    cardsRequested: active.filter((contact) => contact.sendCompassionCards === 'Yes').length,
    visitsNeeded: active.filter((contact) => contact.needVisit === 'Yes').length,
    activeStudies: active.filter((contact) => contact.bibleStudyStatus === 'Yes').length,
  };
}
