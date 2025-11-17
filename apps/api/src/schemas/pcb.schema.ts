import { z } from 'zod';

export const createPCBSchema = z.object({
  serialNumber: z
    .string()
    .regex(/^[0-9]{6}$/, 'Serial number must be exactly 6 digits'),
  firmwareVersion: z.string().min(1, 'Firmware version is required'),
  componentId: z.string().uuid('Invalid component ID'),
});

export const bulkCreatePCBSchema = z
  .array(createPCBSchema)
  .max(100, 'Batch size cannot exceed 100 PCBs');

export type CreatePCBInput = z.infer<typeof createPCBSchema>;
export type BulkCreatePCBInput = z.infer<typeof bulkCreatePCBSchema>;
