/**
 * Unit Tests for PCB Lifecycle Validation Schemas
 * Story 2.5: PCB Lifecycle State Management
 */

import {
  transitionStateSchema,
  bulkTransitionSchema,
  quarantineSchema,
  pcbStateQuerySchema,
  quarantinedSearchSchema,
} from '../../../src/schemas/pcb-lifecycle.schema';
import { PCBStatus } from '@prisma/client';

describe('PCB Lifecycle Schemas', () => {
  describe('transitionStateSchema', () => {
    it('should validate valid transition request', () => {
      const validData = {
        newState: PCBStatus.Available,
        notes: 'Test notes',
      };

      const result = transitionStateSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.newState).toBe(PCBStatus.Available);
        expect(result.data.notes).toBe('Test notes');
      }
    });

    it('should validate transition request without notes', () => {
      const validData = {
        newState: PCBStatus.Flashed,
      };

      const result = transitionStateSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.notes).toBeUndefined();
      }
    });

    it('should reject invalid PCB status', () => {
      const invalidData = {
        newState: 'InvalidStatus',
      };

      const result = transitionStateSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('Invalid');
      }
    });

    it('should reject missing newState', () => {
      const invalidData = {
        notes: 'Test notes',
      };

      const result = transitionStateSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
    });
  });

  describe('bulkTransitionSchema', () => {
    it('should validate valid bulk transition request', () => {
      const validData = {
        pcbIds: ['00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'],
        newState: PCBStatus.Available,
        notes: 'Batch update',
      };

      const result = bulkTransitionSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.pcbIds).toHaveLength(2);
      }
    });

    it('should reject empty pcbIds array', () => {
      const invalidData = {
        pcbIds: [],
        newState: PCBStatus.Available,
      };

      const result = bulkTransitionSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('At least one');
      }
    });

    it('should reject more than 100 PCB IDs', () => {
      const invalidData = {
        pcbIds: Array(101).fill('00000000-0000-0000-0000-000000000001'),
        newState: PCBStatus.Available,
      };

      const result = bulkTransitionSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('100');
      }
    });

    it('should reject invalid UUID format', () => {
      const invalidData = {
        pcbIds: ['not-a-uuid', 'also-not-uuid'],
        newState: PCBStatus.Available,
      };

      const result = bulkTransitionSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('Invalid');
      }
    });
  });

  describe('quarantineSchema', () => {
    it('should validate valid quarantine request', () => {
      const validData = {
        reason: 'Failed QA inspection',
      };

      const result = quarantineSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.reason).toBe('Failed QA inspection');
      }
    });

    it('should reject empty reason', () => {
      const invalidData = {
        reason: '',
      };

      const result = quarantineSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('required');
      }
    });

    it('should reject reason exceeding 500 characters', () => {
      const invalidData = {
        reason: 'a'.repeat(501),
      };

      const result = quarantineSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('500');
      }
    });

    it('should reject missing reason field', () => {
      const invalidData = {};

      const result = quarantineSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
    });
  });

  describe('pcbStateQuerySchema', () => {
    it('should validate query with single status', () => {
      const validData = {
        status: 'Available',
      };

      const result = pcbStateQuerySchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe('Available');
      }
    });

    it('should validate query with multiple statuses', () => {
      const validData = {
        statuses: 'Available,Assigned,InUse',
      };

      const result = pcbStateQuerySchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.statuses).toBe('Available,Assigned,InUse');
      }
    });

    it('should validate empty query', () => {
      const validData = {};

      const result = pcbStateQuerySchema.safeParse(validData);

      expect(result.success).toBe(true);
    });

    it('should reject invalid status value', () => {
      const invalidData = {
        status: 'InvalidStatus',
      };

      const result = pcbStateQuerySchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('Invalid');
      }
    });

    it('should reject invalid statuses array', () => {
      const invalidData = {
        statuses: 'Available,InvalidStatus,Assigned',
      };

      const result = pcbStateQuerySchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.errors[0].message).toContain('Invalid');
      }
    });
  });

  describe('quarantinedSearchSchema', () => {
    it('should validate query with search term', () => {
      const validData = {
        search: 'failed qa',
      };

      const result = quarantinedSearchSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.search).toBe('failed qa');
      }
    });

    it('should validate empty search query', () => {
      const validData = {};

      const result = quarantinedSearchSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.search).toBeUndefined();
      }
    });
  });
});
