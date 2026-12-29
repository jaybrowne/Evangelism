import { z } from 'zod';

export const contactSchema = z.object({
  dateAdded: z.string(),
  type: z.string().refine((value) => value.trim().length > 0, 'Choose a contact type.'),
  sendCompassionCards: z.string(),
  cardTypes: z.string(),
  name: z.string().refine((value) => value.trim().length > 0, 'Enter a contact name.'),
  email: z.string(),
  phone: z.string(),
  addressLine1: z.string().refine((value) => value.trim().length > 0, 'Enter an address.'),
  addressLine2: z.string(),
  city: z.string(),
  state: z.string(),
  zip: z.string(),
  cardNumber: z.string(),
  few: z.string(),
  memberContact: z.string(),
  amcContact: z.string(),
  description: z.string(),
  familyStatus: z.string(),
  cardsWeek1: z.string(),
  cardsWeek2: z.string(),
  cardsWeek3: z.string(),
  additionalCards: z.string(),
  totalCardCount: z.string(),
  otherActions: z.string(),
  needVisit: z.string(),
  visitDate: z.string(),
  visitNotes: z.string(),
  bibleStudyStatus: z.string(),
  studyStartDate: z.string(),
  studyNotes: z.string(),
  studyProgress: z.string(),
  hth: z.string(),
  hthSignupDate: z.string(),
  outcome: z.string(),
  outcomeDate: z.string(),
  mentor: z.string(),
  tryAgainDate: z.string(),
  whyContact: z.string(),
  whyFew: z.string(),
});

export type Contact = z.infer<typeof contactSchema>;
export type ContactId = string;

export type ContactRecord = Contact & {
  id: ContactId;
  deletedAt: string | null;
};

export type ContactPatch = Partial<Contact>;

export function contactDisplayName(contact: ContactRecord): string {
  if (contact.name.trim()) return contact.name;
  return `Unnamed contact — ${contact.type || 'Type not set'} (${contact.id.slice(-8)})`;
}

export function formatFullAddress(contact: Contact): string {
  const parts = [contact.addressLine1, contact.addressLine2, contact.city, contact.state, contact.zip].filter(p => p.trim());
  return parts.join(', ');
}

export function emptyContact(): Contact {
  return {
    dateAdded: '',
    type: '',
    sendCompassionCards: '',
    cardTypes: '',
    name: '',
    email: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    zip: '',
    cardNumber: '',
    few: '',
    memberContact: '',
    amcContact: '',
    description: '',
    familyStatus: '',
    cardsWeek1: '',
    cardsWeek2: '',
    cardsWeek3: '',
    additionalCards: '',
    totalCardCount: '',
    otherActions: '',
    needVisit: '',
    visitDate: '',
    visitNotes: '',
    bibleStudyStatus: '',
    studyStartDate: '',
    studyNotes: '',
    studyProgress: '',
    hth: '',
    hthSignupDate: '',
    outcome: '',
    outcomeDate: '',
    mentor: '',
    tryAgainDate: '',
    whyContact: '',
    whyFew: '',
  };
}
