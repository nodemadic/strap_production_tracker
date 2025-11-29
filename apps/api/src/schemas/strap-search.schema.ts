/**
 * Strap Search Validation Schemas
 * Story 5.3: Advanced Component Search
 */

import { z } from 'zod';

// Valid strap status values for search
const strapStatusEnum = z.enum([
  'Queued',
  'InProgress',
  'Blocked',
  'Testing',
  'Complete',
  'Scrapped',
  'Shipped',
]);

/**
 * POST /api/v1/straps/search
 * Search straps by component combinations
 */
export const strapSearchSchema = z.object({
  componentFilters: z
    .array(z.string().uuid('Invalid component ID format'))
    .min(0, 'Component filters must be an array')
    .max(20, 'Cannot filter by more than 20 components'),
  statusFilters: z
    .array(strapStatusEnum)
    .optional()
    .default([]),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .default(50),
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .default(0),
});

export type StrapSearchInput = z.infer<typeof strapSearchSchema>;
