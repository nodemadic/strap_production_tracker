import { describe, it, expect } from 'vitest';
import { validatePCBSerial, formatPCBSerial, getPCBSerialError } from '@/utils/validation';

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('PCB Validation Utilities', () => {
  describe('validatePCBSerial', () => {
    it('should return true for valid 6-digit serial numbers', () => {
      expect(validatePCBSerial('000001')).toBe(true);
      expect(validatePCBSerial('123456')).toBe(true);
      expect(validatePCBSerial('999999')).toBe(true);
      expect(validatePCBSerial('000000')).toBe(true);
    });

    it('should return false for serial numbers with less than 6 digits', () => {
      expect(validatePCBSerial('1')).toBe(false);
      expect(validatePCBSerial('12')).toBe(false);
      expect(validatePCBSerial('12345')).toBe(false);
    });

    it('should return false for serial numbers with more than 6 digits', () => {
      expect(validatePCBSerial('1234567')).toBe(false);
      expect(validatePCBSerial('12345678')).toBe(false);
    });

    it('should return false for serial numbers containing non-digit characters', () => {
      expect(validatePCBSerial('12345a')).toBe(false);
      expect(validatePCBSerial('abcdef')).toBe(false);
      expect(validatePCBSerial('12-345')).toBe(false);
      expect(validatePCBSerial('12 345')).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(validatePCBSerial('')).toBe(false);
    });

    it('should return false for null or undefined', () => {
      expect(validatePCBSerial(null as any)).toBe(false);
      expect(validatePCBSerial(undefined as any)).toBe(false);
    });
  });

  describe('formatPCBSerial', () => {
    it('should zero-pad serial numbers less than 6 digits', () => {
      expect(formatPCBSerial('1')).toBe('000001');
      expect(formatPCBSerial('42')).toBe('000042');
      expect(formatPCBSerial('123')).toBe('000123');
      expect(formatPCBSerial('1234')).toBe('001234');
      expect(formatPCBSerial('12345')).toBe('012345');
    });

    it('should return unchanged for valid 6-digit serial numbers', () => {
      expect(formatPCBSerial('000001')).toBe('000001');
      expect(formatPCBSerial('123456')).toBe('123456');
      expect(formatPCBSerial('999999')).toBe('999999');
    });

    it('should truncate serial numbers with more than 6 digits to first 6', () => {
      expect(formatPCBSerial('1234567')).toBe('123456');
      expect(formatPCBSerial('12345678')).toBe('123456');
    });

    it('should return empty string for empty input', () => {
      expect(formatPCBSerial('')).toBe('');
    });

    it('should strip leading zeros correctly when re-padding', () => {
      expect(formatPCBSerial('001')).toBe('000001');
      expect(formatPCBSerial('0042')).toBe('000042');
    });

    it('should strip non-digit characters and pad remaining digits', () => {
      // formatPCBSerial strips non-digits, then pads
      expect(formatPCBSerial('abc123')).toBe('000123');
      expect(formatPCBSerial('12-34')).toBe('001234');
    });
  });

  describe('getPCBSerialError', () => {
    it('should return null for valid serial numbers', () => {
      expect(getPCBSerialError('000001')).toBeNull();
      expect(getPCBSerialError('123456')).toBeNull();
      expect(getPCBSerialError('999999')).toBeNull();
    });

    it('should return error message for invalid format with length info', () => {
      expect(getPCBSerialError('12345')).toBe('Serial number must be exactly 6 digits (current: 5)');
      expect(getPCBSerialError('1234567')).toBe('Serial number must be exactly 6 digits (current: 7)');
    });

    it('should return error message for non-numeric input', () => {
      expect(getPCBSerialError('abcdef')).toBe('Serial number must contain only digits');
      expect(getPCBSerialError('12345a')).toBe('Serial number must contain only digits');
    });

    it('should return error message for empty string', () => {
      expect(getPCBSerialError('')).toBe('Serial number is required');
    });

    it('should return error message for whitespace-only string', () => {
      expect(getPCBSerialError('   ')).toBe('Serial number must contain only digits');
    });
  });
});
