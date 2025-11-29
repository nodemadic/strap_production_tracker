/**
 * Saved Search Validation Schemas
 * Story 5.3: Advanced Component Search - AC #5
 */

import { z } from 'zod';

// Valid strap status values for search filters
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
 * Filters schema used in saved searches
 */
const searchFiltersSchema = z.object({
  componentFilters: z
    .array(z.string().uuid('Invalid component ID format'))
    .max(20, 'Cannot filter by more than 20 components'),
  statusFilters: z
    .array(strapStatusEnum)
    .optional()
    .default([]),
});

/**
 * POST /api/v1/saved-searches
 * Create a new saved search
 */
export const createSavedSearchSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name cannot exceed 100 characters'),
  filters: searchFiltersSchema,
});

/**
 * PUT /api/v1/saved-searches/:id
 * Update an existing saved search
 */
export const updateSavedSearchSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name cannot exceed 100 characters')
    .optional(),
  filters: searchFiltersSchema.optional(),
});

export type CreateSavedSearchInput = z.infer<typeof createSavedSearchSchema>;
export type UpdateSavedSearchInput = z.infer<typeof updateSavedSearchSchema>;
