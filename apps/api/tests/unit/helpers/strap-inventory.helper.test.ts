/**
 * Unit Tests for Strap Inventory Helper
 * Story 6.7: Unit Test Suite Enhancement - Phase 3 AC 6
 */
import {
  checkInventoryAvailability,
  checkInventoryAvailabilityWithTx,
  allocateComponents,
  deallocateComponents,
  formatMissingComponents,
} from '../../../src/services/helpers/strap-inventory.helper';
import { prisma } from '../../../src/utils/prisma';

// Mock prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    component: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

describe('Strap Inventory Helper', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  describe('checkInventoryAvailability', () => {
    it('should return available true when stock sufficient', async () => {
      (prisma.component.findUnique as jest.Mock)
        .mockResolvedValueOnce({ currentStock: 100, allocatedQuantity: 0 })
        .mockResolvedValueOnce({ currentStock: 50, allocatedQuantity: 0 });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 10 },
        { componentId: 'comp-2', quantity: 20 },
      ]);

      expect(result.available).toBe(true);
      expect(result.missing).toBeUndefined();
    });

    it('should return missing components when stock insufficient', async () => {
      (prisma.component.findUnique as jest.Mock).mockResolvedValue({
        currentStock: 5,
        allocatedQuantity: 0
      });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 10 },
      ]);

      expect(result.available).toBe(false);
      expect(result.missing).toHaveLength(1);
      expect(result.missing![0].shortfall).toBe(5);
    });

    it('should account for allocated quantity', async () => {
      (prisma.component.findUnique as jest.Mock).mockResolvedValue({
        currentStock: 100,
        allocatedQuantity: 80
      });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 30 },
      ]);

      expect(result.available).toBe(false);
      expect(result.missing![0].shortfall).toBe(10);
    });

    it('should handle component not found', async () => {
      (prisma.component.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await checkInventoryAvailability([
        { componentId: 'nonexistent', quantity: 10 },
      ]);

      expect(result.available).toBe(false);
      expect(result.missing![0].componentId).toBe('nonexistent');
    });
  });

  describe('checkInventoryAvailabilityWithTx', () => {
    it('should check availability within transaction', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'comp-1',
            currentStock: 50,
            allocatedQuantity: 10
          }),
        },
      };

      const result = await checkInventoryAvailabilityWithTx(
        [{ componentId: 'comp-1', quantity: 20 }],
        mockTx as any
      );

      expect(result.available).toBe(true);
      expect(mockTx.component.findUnique).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        select: { id: true, currentStock: true, allocatedQuantity: true },
      });
    });

    it('should return missing when component not found in tx', async () => {
      const mockTx = {
        component: { findUnique: jest.fn().mockResolvedValue(null) },
      };

      const result = await checkInventoryAvailabilityWithTx(
        [{ componentId: 'comp-1', quantity: 10 }],
        mockTx as any
      );

      expect(result.available).toBe(false);
    });
  });

  describe('allocateComponents', () => {
    it('should increment allocated quantity', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue({ allocatedQuantity: 10 }),
          update: jest.fn().mockResolvedValue({ allocatedQuantity: 15 }),
        },
      };

      await allocateComponents(
        [{ componentId: 'comp-1', quantity: 5 }],
        mockTx as any
      );

      expect(mockTx.component.update).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        data: { allocatedQuantity: 15 },
      });
    });

    it('should handle multiple components', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue({ allocatedQuantity: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      await allocateComponents(
        [
          { componentId: 'comp-1', quantity: 5 },
          { componentId: 'comp-2', quantity: 10 },
        ],
        mockTx as any
      );

      expect(mockTx.component.update).toHaveBeenCalledTimes(2);
    });

    it('should skip if component not found', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue(null),
          update: jest.fn(),
        },
      };

      await allocateComponents(
        [{ componentId: 'comp-1', quantity: 5 }],
        mockTx as any
      );

      expect(mockTx.component.update).not.toHaveBeenCalled();
    });
  });

  describe('deallocateComponents', () => {
    it('should decrement allocated quantity', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue({ allocatedQuantity: 20 }),
          update: jest.fn().mockResolvedValue({ allocatedQuantity: 15 }),
        },
      };

      await deallocateComponents(
        [{ componentId: 'comp-1', quantity: 5 }],
        mockTx as any
      );

      expect(mockTx.component.update).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        data: { allocatedQuantity: 15 },
      });
    });

    it('should not go below zero', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue({ allocatedQuantity: 3 }),
          update: jest.fn().mockResolvedValue({ allocatedQuantity: 0 }),
        },
      };

      await deallocateComponents(
        [{ componentId: 'comp-1', quantity: 10 }],
        mockTx as any
      );

      expect(mockTx.component.update).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        data: { allocatedQuantity: 0 },
      });
    });
  });

  describe('formatMissingComponents', () => {
    it('should format component names from IDs', async () => {
      (prisma.component.findUnique as jest.Mock)
        .mockResolvedValueOnce({ name: 'Blue Housing' })
        .mockResolvedValueOnce({ name: 'Red Fiber' });

      const result = await formatMissingComponents([
        { componentId: 'comp-1', shortfall: 5 },
        { componentId: 'comp-2', shortfall: 10 },
      ]);

      expect(result).toBe('Blue Housing, Red Fiber');
    });

    it('should use componentId when name not found', async () => {
      (prisma.component.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await formatMissingComponents([
        { componentId: 'unknown-comp', shortfall: 5 },
      ]);

      expect(result).toBe('unknown-comp');
    });

    it('should work with transaction client', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue({ name: 'Test Component' }),
        },
      };

      const result = await formatMissingComponents(
        [{ componentId: 'comp-1', shortfall: 5 }],
        mockTx as any
      );

      expect(result).toBe('Test Component');
    });
  });
});
