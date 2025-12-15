/**
 * Strap Sign-Out Validation Schemas
 * Story 5.7: Engineer Sign-Out System
 */

import { z } from 'zod';

/**
 * POST /api/v1/straps/:uid/sign-out
 * Sign out a strap for borrowing
 */
export const signOutStrapSchema = z.object({
  reason: z
    .string()
    .min(1, 'Reason is required')
    .max(500, 'Reason cannot exceed 500 characters'),
  expectedReturnDate: z
    .string()
    .datetime({ message: 'Invalid date format' })
    .optional(),
});

/**
 * POST /api/v1/straps/:uid/sign-in
 * Sign in a previously signed-out strap
 */
export const signInStrapSchema = z.object({
  notes: z
    .string()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional(),
});

/**
 * GET /api/v1/straps/signed-out
 * Query parameters for filtering signed-out straps
 */
export const signedOutStrapsQuerySchema = z.object({
  engineerUsername: z
    .string()
    .optional(), // Username string (not UUID) - renamed from engineerId
  fromDate: z
    .string()
    .datetime({ message: 'Invalid date format' })
    .optional(),
  toDate: z
    .string()
    .datetime({ message: 'Invalid date format' })
    .optional(),
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .refine((val) => val > 0, 'Page must be positive'),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 50))
    .refine((val) => val > 0 && val <= 100, 'Limit must be between 1 and 100'),
});

export type SignOutStrapInput = z.infer<typeof signOutStrapSchema>;
export type SignInStrapInput = z.infer<typeof signInStrapSchema>;
export type SignedOutStrapsQueryInput = z.infer<typeof signedOutStrapsQuerySchema>;
