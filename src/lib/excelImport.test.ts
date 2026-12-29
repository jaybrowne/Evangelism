import { describe, it, expect } from 'vitest';
import {
  validateNewMover,
  checkDuplicateKey,
  type ParsedNewMover,
} from './excelImport';

describe('excelImport', () => {
  describe('validateNewMover', () => {
    it('should accept valid new mover data', () => {
      const mover: ParsedNewMover = {
        firstName: 'John',
        middleInitial: 'D',
        lastName: 'Doe',
        fullName: 'John D Doe',
        addressLine1: '123 Main St',
        addressLine2: 'Apt 4',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
        date: '2024-01-15',
        churchId: '123',
      };

      const errors = validateNewMover(mover);
      expect(errors).toHaveLength(0);
    });

    it('should reject missing name', () => {
      const mover: ParsedNewMover = {
        firstName: '',
        middleInitial: '',
        lastName: '',
        fullName: '',
        addressLine1: '123 Main St',
        addressLine2: '',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
        date: '2024-01-15',
        churchId: '123',
      };

      const errors = validateNewMover(mover);
      expect(errors).toContain('Name is required');
    });

    it('should reject missing address', () => {
      const mover: ParsedNewMover = {
        firstName: 'John',
        middleInitial: '',
        lastName: 'Doe',
        fullName: 'John Doe',
        addressLine1: '',
        addressLine2: '',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
        date: '2024-01-15',
        churchId: '123',
      };

      const errors = validateNewMover(mover);
      expect(errors).toContain('Address is required');
    });

    it('should reject invalid state', () => {
      const mover: ParsedNewMover = {
        firstName: 'John',
        middleInitial: '',
        lastName: 'Doe',
        fullName: 'John Doe',
        addressLine1: '123 Main St',
        addressLine2: '',
        city: 'Austin',
        state: 'Texas',
        zip: '78701',
        date: '2024-01-15',
        churchId: '123',
      };

      const errors = validateNewMover(mover);
      expect(errors).toContain('State must be a 2-letter abbreviation');
    });

    it('should reject invalid zip code', () => {
      const mover: ParsedNewMover = {
        firstName: 'John',
        middleInitial: '',
        lastName: 'Doe',
        fullName: 'John Doe',
        addressLine1: '123 Main St',
        addressLine2: '',
        city: 'Austin',
        state: 'TX',
        zip: '1234',
        date: '2024-01-15',
        churchId: '123',
      };

      const errors = validateNewMover(mover);
      expect(errors).toContain('ZIP code must be 5 digits');
    });
  });

  describe('checkDuplicateKey', () => {
    it('should generate consistent duplicate key', () => {
      const mover: ParsedNewMover = {
        firstName: 'John',
        middleInitial: '',
        lastName: 'Doe',
        fullName: 'John Doe',
        addressLine1: '123 Main St',
        addressLine2: '',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
        date: '2024-01-15',
        churchId: '123',
      };

      const key1 = checkDuplicateKey(mover);
      const key2 = checkDuplicateKey(mover);
      expect(key1).toBe(key2);
    });

    it('should be case-insensitive', () => {
      const mover1: ParsedNewMover = {
        firstName: 'John',
        middleInitial: '',
        lastName: 'Doe',
        fullName: 'John Doe',
        addressLine1: '123 Main St',
        addressLine2: '',
        city: 'Austin',
        state: 'TX',
        zip: '78701',
        date: '2024-01-15',
        churchId: '123',
      };

      const mover2: ParsedNewMover = {
        ...mover1,
        fullName: 'JOHN DOE',
        addressLine1: '123 MAIN ST',
      };

      const key1 = checkDuplicateKey(mover1);
      const key2 = checkDuplicateKey(mover2);
      expect(key1).toBe(key2);
    });
  });
});
