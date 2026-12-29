import { describe, expect, it } from 'vitest';
import { emptyContact } from '../domain/contact';
import { cardQueueCsv } from './cardCsv';

describe('card queue CSV', () => {
  it('escapes spreadsheet formula prefixes, commas and quotes', () => {
    const csv = cardQueueCsv([{
      ...emptyContact(), id: 'one', name: '=2+2', type: 'Visitor',
      addressLine1: '123 Main St', addressLine2: '"Apt 1"', deletedAt: null,
    }]);
    expect(csv).toContain('"\'=2+2"');
    expect(csv).toContain('"123 Main St, ""Apt 1"""');
  });
});
