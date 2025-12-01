/**
 * Unit tests for currency/decimal conversion utilities
 * Story 6.1: SQLite decimal handling
 */

import {
  toCents,
  fromCents,
  formatCents,
  isValidCents,
  addCents,
  subtractCents,
  multiplyCents,
  decimalToCents,
} from '@strap-tracker/shared';

describe('Currency Utilities', () => {
  describe('toCents', () => {
    it('converts decimal to cents', () => {
      expect(toCents(10.50)).toBe(1050);
      expect(toCents(0.01)).toBe(1);
      expect(toCents(99.99)).toBe(9999);
      expect(toCents(100)).toBe(10000);
    });

    it('handles zero', () => {
      expect(toCents(0)).toBe(0);
    });

    it('rounds correctly', () => {
      expect(toCents(10.555)).toBe(1056); // Rounds up
      expect(toCents(10.554)).toBe(1055); // Rounds down
    });

    it('handles null and undefined', () => {
      expect(toCents(null)).toBe(0);
      expect(toCents(undefined)).toBe(0);
    });

    it('handles string inputs', () => {
      expect(toCents('10.50')).toBe(1050);
      expect(toCents('0.01')).toBe(1);
    });

    it('handles invalid string inputs', () => {
      expect(toCents('not a number')).toBe(0);
    });
  });

  describe('fromCents', () => {
    it('converts cents to decimal', () => {
      expect(fromCents(1050)).toBe(10.50);
      expect(fromCents(1)).toBe(0.01);
      expect(fromCents(9999)).toBe(99.99);
      expect(fromCents(10000)).toBe(100);
    });

    it('handles zero', () => {
      expect(fromCents(0)).toBe(0);
    });

    it('handles null and undefined', () => {
      expect(fromCents(null)).toBe(0);
      expect(fromCents(undefined)).toBe(0);
    });
  });

  describe('formatCents', () => {
    it('formats cents as USD currency', () => {
      expect(formatCents(1050)).toBe('$10.50');
      expect(formatCents(1)).toBe('$0.01');
      expect(formatCents(10000)).toBe('$100.00');
    });

    it('handles zero', () => {
      expect(formatCents(0)).toBe('$0.00');
    });

    it('handles null and undefined', () => {
      expect(formatCents(null)).toBe('$0.00');
      expect(formatCents(undefined)).toBe('$0.00');
    });
  });

  describe('isValidCents', () => {
    it('returns true for valid integer cents', () => {
      expect(isValidCents(1050)).toBe(true);
      expect(isValidCents(0)).toBe(true);
      expect(isValidCents(-100)).toBe(true);
    });

    it('returns false for non-integers', () => {
      expect(isValidCents(10.50)).toBe(false);
      expect(isValidCents(0.01)).toBe(false);
    });

    it('returns false for non-numbers', () => {
      expect(isValidCents('1050')).toBe(false);
      expect(isValidCents(null)).toBe(false);
      expect(isValidCents(undefined)).toBe(false);
    });
  });

  describe('addCents', () => {
    it('adds two cent values', () => {
      expect(addCents(1050, 550)).toBe(1600);
      expect(addCents(100, 50)).toBe(150);
    });

    it('handles negative values', () => {
      expect(addCents(1050, -50)).toBe(1000);
    });
  });

  describe('subtractCents', () => {
    it('subtracts cent values', () => {
      expect(subtractCents(1050, 550)).toBe(500);
      expect(subtractCents(100, 50)).toBe(50);
    });

    it('can result in negative values', () => {
      expect(subtractCents(50, 100)).toBe(-50);
    });
  });

  describe('multiplyCents', () => {
    it('multiplies cents by a factor', () => {
      expect(multiplyCents(1050, 2)).toBe(2100);
      expect(multiplyCents(100, 5)).toBe(500);
    });

    it('handles fractional factors', () => {
      expect(multiplyCents(1000, 0.5)).toBe(500);
      expect(multiplyCents(1000, 1.5)).toBe(1500);
    });

    it('rounds the result', () => {
      expect(multiplyCents(1000, 0.333)).toBe(333);
    });
  });

  describe('decimalToCents', () => {
    it('converts Prisma Decimal-like objects to cents', () => {
      const mockDecimal = {
        toNumber: () => 10.50,
      };
      expect(decimalToCents(mockDecimal)).toBe(1050);
    });

    it('handles regular numbers', () => {
      expect(decimalToCents(10.50)).toBe(1050);
    });

    it('handles string values', () => {
      expect(decimalToCents('10.50')).toBe(1050);
    });

    it('handles null', () => {
      expect(decimalToCents(null)).toBe(0);
    });
  });
});
