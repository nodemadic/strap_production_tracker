/**
 * Strap Validation Schemas
 * Story 4.1: Kanban Board Interface - Task 2
 */

import { z } from 'zod';

// Kanban Query Parameters Schema (AC #6)
export const kanbanFiltersSchema = z.object({
  productLine: z.enum(['Respiration', 'Blast', 'Internal']).optional(),
  dateRange: z
    .object({
      start: z.coerce.date(),
      end: z.coerce.date(),
    })
    .optional(),
  assignedTo: z.string().uuid().optional(),
  status: z
    .union([
      z.array(z.enum(['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped'])),
      z.enum(['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped']).transform(s => [s]),
    ])
    .optional(),
  priority: z.array(z.enum(['Low', 'Normal', 'High', 'Urgent'])).optional(),
});

// Move Strap Request Schema (AC #3) - Task 3
export const moveStrapSchema = z.object({
  toStep: z.number().int().min(0),
  notes: z.string().max(500).optional(),
});

// Create Strap Schema
export const createStrapSchema = z.object({
  workflowId: z.string().uuid(),
  orderId: z.string().uuid().optional(),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional(),
  productionNotes: z.string().max(1000).optional(),
});

// Update Strap Schema
export const updateStrapSchema = z.object({
  status: z.enum(['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped']).optional(),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional(),
  productionNotes: z.string().max(1000).optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  scrapReason: z.string().max(500).optional(),
});

// Advance Step Schema
export const advanceStepSchema = z.object({
  notes: z.string().max(500).optional(),
});
