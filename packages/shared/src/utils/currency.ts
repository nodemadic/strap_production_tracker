/**
 * Currency/Decimal Conversion Utilities for SQLite
 *
 * SQLite doesn't natively support Decimal types with precision.
 * To maintain financial accuracy, we store monetary values and
 * quantities as integers (cents/smallest unit).
 *
 * Example: $10.50 is stored as 1050 (cents)
 */

/**
 * Convert a decimal amount to cents (integer)
 * @param amount - The decimal amount (e.g., 10.50)
 * @returns The amount in cents (e.g., 1050)
 */
export const toCents = (amount: number | string | null | undefined): number => {
  if (amount === null || amount === undefined) {
    return 0;
  }
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(numAmount)) {
    return 0;
  }
  return Math.round(numAmount * 100);
};

/**
 * Convert cents (integer) to a decimal amount
 * @param cents - The amount in cents (e.g., 1050)
 * @returns The decimal amount (e.g., 10.50)
 */
export const fromCents = (cents: number | null | undefined): number => {
  if (cents === null || cents === undefined) {
    return 0;
  }
  return cents / 100;
};

/**
 * Convert cents to a formatted currency string
 * @param cents - The amount in cents
 * @param currency - Currency code (default: USD)
 * @returns Formatted string (e.g., "$10.50")
 */
export const formatCents = (
  cents: number | null | undefined,
  currency: string = 'USD'
): string => {
  const amount = fromCents(cents);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount);
};

/**
 * Type guard to check if a value is a valid cents integer
 */
export const isValidCents = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isInteger(value);
};

/**
 * Safely add two cent values
 */
export const addCents = (a: number, b: number): number => {
  return Math.round(a + b);
};

/**
 * Safely subtract cent values
 */
export const subtractCents = (a: number, b: number): number => {
  return Math.round(a - b);
};

/**
 * Multiply cents by a factor (e.g., quantity)
 */
export const multiplyCents = (cents: number, factor: number): number => {
  return Math.round(cents * factor);
};

/**
 * Convert a Prisma Decimal (from PostgreSQL) to cents
 * Useful during migration or when handling mixed environments
 */
export const decimalToCents = (decimal: { toNumber(): number } | number | string | null): number => {
  if (decimal === null || decimal === undefined) {
    return 0;
  }
  if (typeof decimal === 'object' && 'toNumber' in decimal) {
    return toCents(decimal.toNumber());
  }
  return toCents(decimal);
};
