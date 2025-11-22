/**
 * Unit Tests for Strap Inventory Allocation
 * Story 4.5.3 ISSUE 3: Component Over-Commitment Resolution
 */

import {
  checkInventoryAvailability,
  checkInventoryAvailabilityWithTx,
  allocateComponents,
  deallocateComponents,
} from '../../../src/services/helpers/strap-inventory.helper';
import { prisma } from '../../../src/utils/prisma';
import { Prisma } from '@prisma/client';

// Mock Prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    component: {
      findUnique: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  },
}));

describe('Strap Inventory Allocation Helper', () => {
  const mockPrisma = prisma as jest.Mocked<typeof prisma>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('checkInventoryAvailability with allocation', () => {
    it('should calculate available quantity as currentStock - allocatedQuantity', async () => {
      // Mock component with stock and allocation
      mockPrisma.component.findUnique = jest.fn().mockResolvedValue({
        currentStock: 100,
        allocatedQuantity: 30, // 30 already allocated
      });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 50 },
      ]);

      expect(result.available).toBe(true);
      expect(result.missing).toBeUndefined();
      expect(mockPrisma.component.findUnique).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        select: {
          currentStock: true,
          allocatedQuantity: true,
        },
      });
    });

    it('should report shortfall when requested quantity exceeds available', async () => {
      // Mock component with stock and allocation
      mockPrisma.component.findUnique = jest.fn().mockResolvedValue({
        currentStock: 100,
        allocatedQuantity: 80, // Only 20 available (100 - 80)
      });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 50 }, // Requesting 50, but only 20 available
      ]);

      expect(result.available).toBe(false);
      expect(result.missing).toEqual([
        { componentId: 'comp-1', shortfall: 30 }, // 50 requested - 20 available = 30 short
      ]);
    });

    it('should handle multiple components with mixed availability', async () => {
      mockPrisma.component.findUnique = jest
        .fn()
        .mockResolvedValueOnce({
          currentStock: 100,
          allocatedQuantity: 20, // 80 available
        })
        .mockResolvedValueOnce({
          currentStock: 50,
          allocatedQuantity: 45, // Only 5 available
        });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 70 }, // OK: 70 <= 80
        { componentId: 'comp-2', quantity: 10 }, // FAIL: 10 > 5
      ]);

      expect(result.available).toBe(false);
      expect(result.missing).toEqual([
        { componentId: 'comp-2', shortfall: 5 },
      ]);
    });

    it('should handle zero allocation correctly', async () => {
      mockPrisma.component.findUnique = jest.fn().mockResolvedValue({
        currentStock: 100,
        allocatedQuantity: 0, // No allocation
      });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 100 },
      ]);

      expect(result.available).toBe(true);
      expect(result.missing).toBeUndefined();
    });
  });

  describe('checkInventoryAvailabilityWithTx with allocation', () => {
    it('should use transaction and SELECT FOR UPDATE with allocated_quantity', async () => {
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            id: 'comp-1',
            current_stock: BigInt(100),
            allocated_quantity: BigInt(30),
          },
        ]),
      } as unknown as Prisma.TransactionClient;

      const result = await checkInventoryAvailabilityWithTx(
        [{ componentId: 'comp-1', quantity: 50 }],
        mockTx
      );

      expect(result.available).toBe(true);
      expect(result.missing).toBeUndefined();

      // Verify the query includes allocated_quantity and FOR UPDATE
      // Template literals split the query into an array at parameter positions
      const queryCall = (mockTx.$queryRaw as jest.Mock).mock.calls[0][0];
      const fullQuery = queryCall.join(' '); // Join all parts to check full query
      expect(fullQuery).toContain('allocated_quantity');
      expect(fullQuery).toContain('FOR UPDATE');
    });

    it('should calculate availability correctly in transaction', async () => {
      const mockTx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            id: 'comp-1',
            current_stock: BigInt(100),
            allocated_quantity: BigInt(95), // Only 5 available
          },
        ]),
      } as unknown as Prisma.TransactionClient;

      const result = await checkInventoryAvailabilityWithTx(
        [{ componentId: 'comp-1', quantity: 10 }],
        mockTx
      );

      expect(result.available).toBe(false);
      expect(result.missing).toEqual([
        { componentId: 'comp-1', shortfall: 5 },
      ]);
    });
  });

  describe('allocateComponents', () => {
    it('should increment allocated_quantity for each component', async () => {
      const mockTx = {
        $executeRaw: jest.fn().mockResolvedValue(1),
      } as unknown as Prisma.TransactionClient;

      await allocateComponents(
        [
          { componentId: 'comp-1', quantity: 10 },
          { componentId: 'comp-2', quantity: 5 },
        ],
        mockTx
      );

      expect(mockTx.$executeRaw).toHaveBeenCalledTimes(2);

      // Verify SQL for first component
      const firstCall = (mockTx.$executeRaw as jest.Mock).mock.calls[0][0];
      expect(firstCall[0]).toContain('UPDATE components');
      expect(firstCall[0]).toContain('allocated_quantity = allocated_quantity +');

      // Verify SQL for second component
      const secondCall = (mockTx.$executeRaw as jest.Mock).mock.calls[1][0];
      expect(secondCall[0]).toContain('UPDATE components');
      expect(secondCall[0]).toContain('allocated_quantity = allocated_quantity +');
    });

    it('should handle zero quantity allocation', async () => {
      const mockTx = {
        $executeRaw: jest.fn().mockResolvedValue(1),
      } as unknown as Prisma.TransactionClient;

      await allocateComponents(
        [{ componentId: 'comp-1', quantity: 0 }],
        mockTx
      );

      expect(mockTx.$executeRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('deallocateComponents', () => {
    it('should decrement allocated_quantity for each component', async () => {
      const mockTx = {
        $executeRaw: jest.fn().mockResolvedValue(1),
      } as unknown as Prisma.TransactionClient;

      await deallocateComponents(
        [
          { componentId: 'comp-1', quantity: 10 },
          { componentId: 'comp-2', quantity: 5 },
        ],
        mockTx
      );

      expect(mockTx.$executeRaw).toHaveBeenCalledTimes(2);

      // Verify SQL for first component
      const firstCall = (mockTx.$executeRaw as jest.Mock).mock.calls[0][0];
      expect(firstCall[0]).toContain('UPDATE components');
      expect(firstCall[0]).toContain('allocated_quantity = GREATEST(0, allocated_quantity -');

      // Verify SQL for second component
      const secondCall = (mockTx.$executeRaw as jest.Mock).mock.calls[1][0];
      expect(secondCall[0]).toContain('UPDATE components');
      expect(secondCall[0]).toContain('GREATEST(0,'); // Prevents negative allocation
    });

    it('should prevent negative allocation with GREATEST(0, ...)', async () => {
      const mockTx = {
        $executeRaw: jest.fn().mockResolvedValue(1),
      } as unknown as Prisma.TransactionClient;

      await deallocateComponents(
        [{ componentId: 'comp-1', quantity: 1000 }], // Large deallocation
        mockTx
      );

      const call = (mockTx.$executeRaw as jest.Mock).mock.calls[0][0];
      expect(call[0]).toContain('GREATEST(0,');
    });
  });

  describe('Integration scenarios', () => {
    it('should handle strap creation workflow correctly', async () => {
      // Step 1: Check availability (100 stock, 20 allocated = 80 available)
      mockPrisma.component.findUnique = jest.fn().mockResolvedValue({
        currentStock: 100,
        allocatedQuantity: 20,
      });

      const availabilityCheck = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 30 },
      ]);
      expect(availabilityCheck.available).toBe(true);

      // Step 2: Allocate components (would increase allocation to 50)
      const mockTx = {
        $executeRaw: jest.fn().mockResolvedValue(1),
      } as unknown as Prisma.TransactionClient;

      await allocateComponents(
        [{ componentId: 'comp-1', quantity: 30 }],
        mockTx
      );

      expect(mockTx.$executeRaw).toHaveBeenCalled();
    });

    it('should prevent over-commitment scenario', async () => {
      // Scenario from story: 12 enclosures, 10 already allocated
      mockPrisma.component.findUnique = jest.fn().mockResolvedValue({
        currentStock: 12,
        allocatedQuantity: 10, // 10 straps already queued
      });

      // Try to create 6 new straps (needs 6 enclosures)
      const result = await checkInventoryAvailability([
        { componentId: 'enclosure-1', quantity: 6 },
      ]);

      // Should fail: only 2 available (12 - 10), but need 6
      expect(result.available).toBe(false);
      expect(result.missing).toEqual([
        { componentId: 'enclosure-1', shortfall: 4 },
      ]);
    });
  });
});