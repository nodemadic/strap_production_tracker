/**
 * User Schema Validation
 * Story 4.1, Task 5: User Preferences
 */

import { z } from 'zod';

/**
 * Kanban board preferences schema
 * AC #7: Board layout customization
 */
export const kanbanBoardPreferencesSchema = z.object({
  columnWidths: z.record(z.string(), z.number().int().positive()).optional(),
  collapsedColumns: z.array(z.number().int().min(0)).optional(),
  defaultFilters: z
    .object({
      productLine: z.enum(['Respiration', 'Blast', 'Internal']).optional(),
      dateRange: z
        .object({
          start: z.coerce.date(),
          end: z.coerce.date(),
        })
        .optional(),
      assignedTo: z.string().optional(), // Username string (not UUID)
      status: z
        .array(z.enum(['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped']))
        .optional(),
      priority: z.array(z.enum(['Low', 'Normal', 'High', 'Urgent'])).optional(),
    })
    .optional(),
  sortOrder: z.enum(['priority', 'duration', 'uid']).optional(),
});

/**
 * User preferences schema
 * Validates entire preferences object
 */
export const userPreferencesSchema = z.object({
  kanbanBoard: kanbanBoardPreferencesSchema.optional(),
});

/**
 * Update user preferences request body
 */
export const updateUserPreferencesBodySchema = z.object({
  preferences: userPreferencesSchema,
});

export type UserPreferences = z.infer<typeof userPreferencesSchema>;
export type UpdateUserPreferencesBody = z.infer<typeof updateUserPreferencesBodySchema>;
