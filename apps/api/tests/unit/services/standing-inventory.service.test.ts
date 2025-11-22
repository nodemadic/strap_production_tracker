/**
 * Unit Tests for StandingInventoryService
 * Story 4.5.4: Production Page Consolidation with Standing Inventory
 * AC #6: System supports configurable tracking (per size or total)
 * AC #7: Auto-increment on strap completion for Published workflows
 * AC #8, #10: CRUD operations with audit trail
 */

import standingInventoryService from '../../../src/services/standing-inventory.service';
import { prisma } from '../../../src/utils/prisma';
import { TrackingMode, WorkflowStatus } from '@prisma/client';

// Mock Prisma and logger
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    standingInventory: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    standingInventoryAdjustment: {
      create: jest.fn(),
    },
    workflow: {
      findUnique: jest.fn(),
    },
    strap: {
      count: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('StandingInventoryService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset the strap.count mock to return 0 by default
    (prisma.strap.count as jest.Mock).mockResolvedValue(0);
  });

  describe('getAll', () => {
    it('should return all active inventory items by default', async () => {
      const mockItems = [
        {
          id: 'inv-1',
          productLine: 'Respiration',
          targetCount: 10,
          currentCount: 5,
          trackingMode: 'TOTAL' as TrackingMode,
          size: null,
          isActive: true,
          adjustments: [],
        },
      ];

      (prisma.standingInventory.findMany as jest.Mock).mockResolvedValue(mockItems);
      // Mock the strap.count call for calculateActualCount
      (prisma.strap.count as jest.Mock).mockResolvedValue(5);

      const result = await standingInventoryService.getAll();

      expect(prisma.standingInventory.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        include: {
          adjustments: {
            take: 5,
            orderBy: { adjustedAt: 'desc' },
          },
        },
        orderBy: [{ productLine: 'asc' }, { size: 'asc' }],
      });

      // Verify strap.count was called to calculate actual count
      expect(prisma.strap.count).toHaveBeenCalledWith({
        where: {
          status: 'Complete',
          workflow: {
            productLine: 'Respiration',
            status: 'Published'
          }
        }
      });

      // Verify currentCount is calculated from database, not from mockItems
      expect(result[0].currentCount).toEqual(5);
    });

    it('should filter by productLine when provided', async () => {
      (prisma.standingInventory.findMany as jest.Mock).mockResolvedValue([]);

      await standingInventoryService.getAll({ productLine: 'Blast' });

      expect(prisma.standingInventory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { productLine: 'Blast', isActive: true },
        })
      );
    });

    it('should filter by isActive when explicitly provided', async () => {
      (prisma.standingInventory.findMany as jest.Mock).mockResolvedValue([]);

      await standingInventoryService.getAll({ isActive: false });

      expect(prisma.standingInventory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isActive: false },
        })
      );
    });
  });

  describe('create', () => {
    it('should create a new standing inventory item with TOTAL tracking mode', async () => {
      const data = {
        productLine: 'Respiration',
        targetCount: 12,
        trackingMode: 'TOTAL' as TrackingMode,
      };

      const mockCreated = {
        id: 'inv-1',
        ...data,
        currentCount: 0,
        size: null,
        isActive: true,
      };

      (prisma.standingInventory.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.standingInventory.create as jest.Mock).mockResolvedValue(mockCreated);

      const result = await standingInventoryService.create(data);

      expect(prisma.standingInventory.findFirst).toHaveBeenCalledWith({
        where: {
          productLine: 'Respiration',
          size: null,
          isActive: true,
        },
      });
      expect(prisma.standingInventory.create).toHaveBeenCalledWith({
        data: {
          productLine: 'Respiration',
          targetCount: 12,
          currentCount: 0,
          trackingMode: 'TOTAL',
          size: null,
        },
      });
      expect(result).toEqual(mockCreated);
    });

    it('should create a new standing inventory item with PER_SIZE tracking mode', async () => {
      const data = {
        productLine: 'Blast',
        targetCount: 8,
        trackingMode: 'PER_SIZE' as TrackingMode,
        size: 'M',
      };

      const mockCreated = {
        id: 'inv-2',
        ...data,
        currentCount: 0,
        isActive: true,
      };

      (prisma.standingInventory.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.standingInventory.create as jest.Mock).mockResolvedValue(mockCreated);

      const result = await standingInventoryService.create(data);

      expect(prisma.standingInventory.create).toHaveBeenCalledWith({
        data: {
          productLine: 'Blast',
          targetCount: 8,
          currentCount: 0,
          trackingMode: 'PER_SIZE',
          size: 'M',
        },
      });
      expect(result).toEqual(mockCreated);
    });

    it('should throw error if active inventory already exists for same product line and size', async () => {
      const data = {
        productLine: 'Respiration',
        targetCount: 10,
        trackingMode: 'TOTAL' as TrackingMode,
      };

      (prisma.standingInventory.findFirst as jest.Mock).mockResolvedValue({
        id: 'existing-1',
        productLine: 'Respiration',
        size: null,
        isActive: true,
      });

      await expect(standingInventoryService.create(data)).rejects.toThrow(
        'Active standing inventory already exists for product line Respiration'
      );
    });
  });

  describe('updateCounts', () => {
    const inventoryId = 'inv-1';
    const userId = 'user-123';

    it('should update current and target counts with audit trail', async () => {
      const existing = {
        id: inventoryId,
        currentCount: 5,
        targetCount: 10,
        isActive: true,
        adjustments: [],
      };

      const updated = {
        ...existing,
        currentCount: 8,
        targetCount: 12,
      };

      (prisma.standingInventory.findUnique as jest.Mock).mockResolvedValue(existing);
      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return callback({
          standingInventory: {
            update: jest.fn().mockResolvedValue(updated),
          },
          standingInventoryAdjustment: {
            create: jest.fn(),
          },
        });
      });

      const result = await standingInventoryService.updateCounts(inventoryId, 8, 12, userId, 'Manual adjustment');

      expect(result.currentCount).toBe(8);
      expect(result.targetCount).toBe(12);
    });

    it('should create audit trail entry when currentCount changes', async () => {
      const existing = {
        id: inventoryId,
        currentCount: 5,
        targetCount: 10,
        isActive: true,
        adjustments: [],
      };

      const mockTx = {
        standingInventory: {
          update: jest.fn().mockResolvedValue({ ...existing, currentCount: 8 }),
        },
        standingInventoryAdjustment: {
          create: jest.fn(),
        },
      };

      (prisma.standingInventory.findUnique as jest.Mock).mockResolvedValue(existing);
      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => callback(mockTx));

      await standingInventoryService.updateCounts(inventoryId, 8, undefined, userId, 'Test reason');

      expect(mockTx.standingInventoryAdjustment.create).toHaveBeenCalledWith({
        data: {
          inventoryId,
          previousCount: 5,
          newCount: 8,
          adjustedBy: userId,
          reason: 'Test reason',
        },
      });
    });

    it('should throw error if inventory item not found', async () => {
      (prisma.standingInventory.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(standingInventoryService.updateCounts(inventoryId, 8, 12, userId)).rejects.toThrow(
        `Standing inventory item ${inventoryId} not found`
      );
    });

    it('should throw error if inventory item is not active', async () => {
      const existing = {
        id: inventoryId,
        isActive: false,
        adjustments: [],
      };

      (prisma.standingInventory.findUnique as jest.Mock).mockResolvedValue(existing);

      await expect(standingInventoryService.updateCounts(inventoryId, 8, 12, userId)).rejects.toThrow(
        `Standing inventory item ${inventoryId} is not active`
      );
    });
  });

  describe('adjustCount', () => {
    const inventoryId = 'inv-1';
    const userId = 'user-123';

    it('should correctly increment currentCount with positive delta', async () => {
      const existing = {
        id: inventoryId,
        currentCount: 5,
        isActive: true,
        adjustments: [],
      };

      const mockTx = {
        standingInventory: {
          update: jest.fn().mockResolvedValue({ ...existing, currentCount: 8 }),
        },
        standingInventoryAdjustment: {
          create: jest.fn(),
        },
      };

      (prisma.standingInventory.findUnique as jest.Mock).mockResolvedValue(existing);
      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => callback(mockTx));

      await standingInventoryService.adjustCount(inventoryId, 3, userId, 'Received shipment');

      expect(mockTx.standingInventory.update).toHaveBeenCalledWith({
        where: { id: inventoryId },
        data: { currentCount: 8 },
      });
      expect(mockTx.standingInventoryAdjustment.create).toHaveBeenCalledWith({
        data: {
          inventoryId,
          previousCount: 5,
          newCount: 8,
          adjustedBy: userId,
          reason: 'Received shipment',
        },
      });
    });

    it('should correctly decrement currentCount with negative delta', async () => {
      const existing = {
        id: inventoryId,
        currentCount: 10,
        isActive: true,
        adjustments: [],
      };

      const mockTx = {
        standingInventory: {
          update: jest.fn().mockResolvedValue({ ...existing, currentCount: 7 }),
        },
        standingInventoryAdjustment: {
          create: jest.fn(),
        },
      };

      (prisma.standingInventory.findUnique as jest.Mock).mockResolvedValue(existing);
      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => callback(mockTx));

      await standingInventoryService.adjustCount(inventoryId, -3, userId, 'Removed damaged items');

      expect(mockTx.standingInventory.update).toHaveBeenCalledWith({
        where: { id: inventoryId },
        data: { currentCount: 7 },
      });
    });

    it('should throw error if adjustment would result in negative count', async () => {
      const existing = {
        id: inventoryId,
        currentCount: 5,
        isActive: true,
        adjustments: [],
      };

      (prisma.standingInventory.findUnique as jest.Mock).mockResolvedValue(existing);

      await expect(standingInventoryService.adjustCount(inventoryId, -10, userId, 'Test')).rejects.toThrow(
        'Adjustment would result in negative count: -5'
      );
    });
  });

  describe('autoIncrementOnCompletion', () => {
    const workflowId = 'workflow-123';
    const userId = 'user-123';

    it('should auto-increment for TOTAL tracking mode when workflow is Published', async () => {
      const workflow = {
        id: workflowId,
        productLine: 'Respiration',
        status: 'Published' as WorkflowStatus,
      };

      const inventoryItem = {
        id: 'inv-1',
        productLine: 'Respiration',
        trackingMode: 'TOTAL' as TrackingMode,
        size: null,
        currentCount: 10,
        isActive: true,
      };

      const mockTx = {
        standingInventory: {
          update: jest.fn().mockResolvedValue({ ...inventoryItem, currentCount: 11 }),
        },
        standingInventoryAdjustment: {
          create: jest.fn(),
        },
      };

      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(workflow);
      (prisma.standingInventory.findFirst as jest.Mock).mockResolvedValue(inventoryItem);
      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => callback(mockTx));

      await standingInventoryService.autoIncrementOnCompletion(workflowId, null, userId);

      expect(prisma.standingInventory.findFirst).toHaveBeenCalledWith({
        where: {
          productLine: 'Respiration',
          isActive: true,
          OR: [
            { trackingMode: 'TOTAL', size: null },
            { trackingMode: 'PER_SIZE', size: undefined },
          ],
        },
      });
      expect(mockTx.standingInventory.update).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        data: { currentCount: 11 },
      });
      expect(mockTx.standingInventoryAdjustment.create).toHaveBeenCalledWith({
        data: {
          inventoryId: 'inv-1',
          previousCount: 10,
          newCount: 11,
          adjustedBy: userId,
          reason: 'Auto-increment on strap completion',
        },
      });
    });

    it('should auto-increment for PER_SIZE tracking mode with matching size', async () => {
      const workflow = {
        id: workflowId,
        productLine: 'Blast',
        status: 'Published' as WorkflowStatus,
      };

      const inventoryItem = {
        id: 'inv-2',
        productLine: 'Blast',
        trackingMode: 'PER_SIZE' as TrackingMode,
        size: 'M',
        currentCount: 5,
        isActive: true,
      };

      const mockTx = {
        standingInventory: {
          update: jest.fn().mockResolvedValue({ ...inventoryItem, currentCount: 6 }),
        },
        standingInventoryAdjustment: {
          create: jest.fn(),
        },
      };

      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(workflow);
      (prisma.standingInventory.findFirst as jest.Mock).mockResolvedValue(inventoryItem);
      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => callback(mockTx));

      await standingInventoryService.autoIncrementOnCompletion(workflowId, 'M', userId);

      expect(prisma.standingInventory.findFirst).toHaveBeenCalledWith({
        where: {
          productLine: 'Blast',
          isActive: true,
          OR: [
            { trackingMode: 'TOTAL', size: null },
            { trackingMode: 'PER_SIZE', size: 'M' },
          ],
        },
      });
      expect(mockTx.standingInventory.update).toHaveBeenCalledWith({
        where: { id: 'inv-2' },
        data: { currentCount: 6 },
      });
    });

    it('should NOT auto-increment for Draft workflows', async () => {
      const workflow = {
        id: workflowId,
        productLine: 'Respiration',
        status: 'Draft' as WorkflowStatus,
      };

      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(workflow);

      await standingInventoryService.autoIncrementOnCompletion(workflowId, null, userId);

      expect(prisma.standingInventory.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should NOT auto-increment for Archived workflows', async () => {
      const workflow = {
        id: workflowId,
        productLine: 'Respiration',
        status: 'Archived' as WorkflowStatus,
      };

      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(workflow);

      await standingInventoryService.autoIncrementOnCompletion(workflowId, null, userId);

      expect(prisma.standingInventory.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should silently skip if no matching inventory item found', async () => {
      const workflow = {
        id: workflowId,
        productLine: 'Respiration',
        status: 'Published' as WorkflowStatus,
      };

      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(workflow);
      (prisma.standingInventory.findFirst as jest.Mock).mockResolvedValue(null);

      // Should not throw error
      await expect(standingInventoryService.autoIncrementOnCompletion(workflowId, null, userId)).resolves.not.toThrow();

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should silently skip if workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      // Should not throw error
      await expect(standingInventoryService.autoIncrementOnCompletion(workflowId, null, userId)).resolves.not.toThrow();

      expect(prisma.standingInventory.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('deactivate', () => {
    it('should set isActive to false', async () => {
      const inventoryId = 'inv-1';
      const mockUpdated = {
        id: inventoryId,
        isActive: false,
      };

      (prisma.standingInventory.update as jest.Mock).mockResolvedValue(mockUpdated);

      const result = await standingInventoryService.deactivate(inventoryId);

      expect(prisma.standingInventory.update).toHaveBeenCalledWith({
        where: { id: inventoryId },
        data: { isActive: false },
      });
      expect(result).toEqual(mockUpdated);
    });
  });
});
