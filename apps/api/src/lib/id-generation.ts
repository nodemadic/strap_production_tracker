/**
 * ID Generation Utilities for SQLite Support
 * Story 6.1: Serverless deployment with SQLite on S3
 *
 * Provides helper functions for generating IDs in the application layer.
 * The SQLite schema uses @default(cuid()) for automatic ID generation,
 * but these utilities can be used when specific ID formats are needed.
 */

import crypto from 'crypto';

/**
 * Generate a UUID v4
 * Use when you need UUID format specifically (e.g., for external API compatibility)
 */
export function generateUUID(): string {
  return crypto.randomUUID();
}

/**
 * Generate a CUID (Collision-resistant Unique Identifier)
 * Matches Prisma's @default(cuid()) format
 *
 * Note: This is a simplified implementation. In production, consider using
 * the 'cuid2' package for proper CUID generation.
 */
export function generateCUID(): string {
  // Simple CUID-like format using crypto
  const timestamp = Date.now().toString(36);
  const randomPart = crypto.randomBytes(8).toString('hex');
  return `c${timestamp}${randomPart}`;
}

/**
 * Check if a string is a valid UUID v4
 */
export function isValidUUID(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

/**
 * Check if a string is a valid CUID
 */
export function isValidCUID(id: string): boolean {
  // CUIDs start with 'c' and are 25 characters long (Prisma's format)
  return /^c[a-z0-9]{24}$/i.test(id);
}
