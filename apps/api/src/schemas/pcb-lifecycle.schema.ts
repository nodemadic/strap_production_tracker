import { z } from 'zod';
import { PCBStatus } from '@prisma/client';

/**
 * Schema for transitioning a single PCB state
 */
export const transitionStateSchema = z.object({
  newState: z.nativeEnum(PCBStatus, {
    errorMap: () => ({ message: 'Invalid PCB status' }),
  }),
  notes: z.string().optional(),
});

/**
 * Schema for bulk PCB state transitions
 */
export const bulkTransitionSchema = z.object({
  pcbIds: z
    .array(z.string().uuid('Invalid PCB ID'))
    .min(1, 'At least one PCB ID is required')
    .max(100, 'Cannot transition more than 100 PCBs at once'),
  newState: z.nativeEnum(PCBStatus, {
    errorMap: () => ({ message: 'Invalid PCB status' }),
  }),
  notes: z.string().optional(),
});

/**
 * Schema for quarantining a PCB
 */
export const quarantineSchema = z.object({
  reason: z
    .string()
    .min(1, 'Quarantine reason is required')
    .max(500, 'Quarantine reason must not exceed 500 characters'),
});

/**
 * Schema for querying PCBs by state (query parameters)
 */
export const pcbStateQuerySchema = z.object({
  status: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        return Object.values(PCBStatus).includes(val as PCBStatus);
      },
      { message: 'Invalid PCB status' }
    ),
  statuses: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        const statusArray = val.split(',');
        return statusArray.every((s) =>
          Object.values(PCBStatus).includes(s as PCBStatus)
        );
      },
      { message: 'Invalid PCB statuses' }
    ),
  // Pagination
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
  // Sorting
  sortBy: z.enum(['createdAt', 'serialNumber', 'status', 'firmwareVersion', 'testStatus']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  // Filtering
  search: z.string().optional(),
  componentId: z.string().uuid().optional(),
  testStatus: z.enum(['Pending', 'Pass', 'Fail']).optional(),
});

/**
 * Schema for quarantined PCB search query
 */
export const quarantinedSearchSchema = z.object({
  search: z.string().optional(),
});

/**
 * Story 2.6: Schema for recording PCB test result
 */
export const testResultSchema = z.object({
  result: z.enum(['Pass', 'Fail'], {
    errorMap: () => ({ message: 'Result must be Pass or Fail' }),
  }),
  notes: z.string().max(500, 'Notes must not exceed 500 characters').optional(),
});

/**
 * Type exports for use in controllers
 */
export type TransitionStateInput = z.infer<typeof transitionStateSchema>;
export type BulkTransitionInput = z.infer<typeof bulkTransitionSchema>;
export type QuarantineInput = z.infer<typeof quarantineSchema>;
export type PCBStateQuery = z.infer<typeof pcbStateQuerySchema>;
export type QuarantinedSearchQuery = z.infer<typeof quarantinedSearchSchema>;
export type TestResultInput = z.infer<typeof testResultSchema>;
