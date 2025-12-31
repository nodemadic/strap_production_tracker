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
    it('should use transaction client to query component with allocated_quantity', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'comp-1',
            currentStock: 100,
            allocatedQuantity: 30,
          }),
        },
      } as unknown as Prisma.TransactionClient;

      const result = await checkInventoryAvailabilityWithTx(
        [{ componentId: 'comp-1', quantity: 50 }],
        mockTx
      );

      expect(result.available).toBe(true);
      expect(result.missing).toBeUndefined();

      // Verify the query uses findUnique with allocatedQuantity
      expect(mockTx.component.findUnique).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        select: { id: true, currentStock: true, allocatedQuantity: true },
      });
    });

    it('should calculate availability correctly in transaction', async () => {
      const mockTx = {
        component: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'comp-1',
            currentStock: 100,
            allocatedQuantity: 95, // Only 5 available
          }),
        },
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
      const mockFindUnique = jest.fn()
        .mockResolvedValueOnce({ allocatedQuantity: 20 })
        .mockResolvedValueOnce({ allocatedQuantity: 10 });
      const mockUpdate = jest.fn().mockResolvedValue({});

      const mockTx = {
        component: {
          findUnique: mockFindUnique,
          update: mockUpdate,
        },
      } as unknown as Prisma.TransactionClient;

      await allocateComponents(
        [
          { componentId: 'comp-1', quantity: 10 },
          { componentId: 'comp-2', quantity: 5 },
        ],
        mockTx
      );

      expect(mockFindUnique).toHaveBeenCalledTimes(2);
      expect(mockUpdate).toHaveBeenCalledTimes(2);

      // Verify update for first component (20 + 10 = 30)
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        data: { allocatedQuantity: 30 },
      });

      // Verify update for second component (10 + 5 = 15)
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'comp-2' },
        data: { allocatedQuantity: 15 },
      });
    });

    it('should handle zero quantity allocation', async () => {
      const mockFindUnique = jest.fn().mockResolvedValue({ allocatedQuantity: 10 });
      const mockUpdate = jest.fn().mockResolvedValue({});

      const mockTx = {
        component: {
          findUnique: mockFindUnique,
          update: mockUpdate,
        },
      } as unknown as Prisma.TransactionClient;

      await allocateComponents(
        [{ componentId: 'comp-1', quantity: 0 }],
        mockTx
      );

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        data: { allocatedQuantity: 10 }, // 10 + 0 = 10
      });
    });
  });

  describe('deallocateComponents', () => {
    it('should decrement allocated_quantity for each component', async () => {
      const mockFindUnique = jest.fn()
        .mockResolvedValueOnce({ allocatedQuantity: 30 })
        .mockResolvedValueOnce({ allocatedQuantity: 20 });
      const mockUpdate = jest.fn().mockResolvedValue({});

      const mockTx = {
        component: {
          findUnique: mockFindUnique,
          update: mockUpdate,
        },
      } as unknown as Prisma.TransactionClient;

      await deallocateComponents(
        [
          { componentId: 'comp-1', quantity: 10 },
          { componentId: 'comp-2', quantity: 5 },
        ],
        mockTx
      );

      expect(mockFindUnique).toHaveBeenCalledTimes(2);
      expect(mockUpdate).toHaveBeenCalledTimes(2);

      // Verify update for first component (30 - 10 = 20)
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        data: { allocatedQuantity: 20 },
      });

      // Verify update for second component (20 - 5 = 15)
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'comp-2' },
        data: { allocatedQuantity: 15 },
      });
    });

    it('should prevent negative allocation with Math.max(0, ...)', async () => {
      const mockFindUnique = jest.fn().mockResolvedValue({ allocatedQuantity: 50 });
      const mockUpdate = jest.fn().mockResolvedValue({});

      const mockTx = {
        component: {
          findUnique: mockFindUnique,
          update: mockUpdate,
        },
      } as unknown as Prisma.TransactionClient;

      await deallocateComponents(
        [{ componentId: 'comp-1', quantity: 1000 }], // Large deallocation
        mockTx
      );

      // Should clamp to 0, not go negative (max(0, 50 - 1000) = 0)
      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        data: { allocatedQuantity: 0 },
      });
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

      // Step 2: Allocate components (would increase allocation from 20 to 50)
      const mockFindUnique = jest.fn().mockResolvedValue({ allocatedQuantity: 20 });
      const mockUpdate = jest.fn().mockResolvedValue({});

      const mockTx = {
        component: {
          findUnique: mockFindUnique,
          update: mockUpdate,
        },
      } as unknown as Prisma.TransactionClient;

      await allocateComponents(
        [{ componentId: 'comp-1', quantity: 30 }],
        mockTx
      );

      expect(mockUpdate).toHaveBeenCalledWith({
        where: { id: 'comp-1' },
        data: { allocatedQuantity: 50 }, // 20 + 30 = 50
      });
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