/**
 * Client-side validation utilities for PCB serial numbers
 * Story 2.2: PCB Serial Number Assignment System
 */

/**
 * Validates PCB serial number format
 * @param serial - Serial number string to validate
 * @returns true if valid (exactly 6 digits), false otherwise
 */
export function validatePCBSerial(serial: string): boolean {
  const serialRegex = /^[0-9]{6}$/;
  return serialRegex.test(serial);
}

/**
 * Formats PCB serial number by zero-padding to 6 digits
 * @param input - Serial number input (can be < 6 digits)
 * @returns Formatted serial number with leading zeros, or original if invalid
 *
 * @example
 * formatPCBSerial("42")       // Returns "000042"
 * formatPCBSerial("1234")     // Returns "001234"
 * formatPCBSerial("123456")   // Returns "123456"
 * formatPCBSerial("abc")      // Returns "abc" (invalid, return as-is)
 */
export function formatPCBSerial(input: string): string {
  // Remove any non-digit characters
  const digitsOnly = input.replace(/\D/g, '');

  // If no digits or invalid input, return original
  if (!digitsOnly) {
    return input;
  }

  // If already 6 or more digits, return first 6
  if (digitsOnly.length >= 6) {
    return digitsOnly.substring(0, 6);
  }

  // Pad with zeros to make 6 digits
  return digitsOnly.padStart(6, '0');
}

/**
 * Get validation error message for PCB serial number
 * @param serial - Serial number to validate
 * @returns Error message if invalid, null if valid
 */
export function getPCBSerialError(serial: string): string | null {
  if (!serial) {
    return 'Serial number is required';
  }

  if (!/^[0-9]+$/.test(serial)) {
    return 'Serial number must contain only digits';
  }

  if (serial.length !== 6) {
    return `Serial number must be exactly 6 digits (current: ${serial.length})`;
  }

  return null;
}
