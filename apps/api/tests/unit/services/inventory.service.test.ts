/**
 * Unit Tests for InventoryService
 * Story 2.3: Inventory Tracking and Adjustments
 */

import { InventoryService } from '../../../src/services/inventory.service';
import { InventoryRepository } from '../../../src/repositories/inventory.repository';
import { ComponentRepository } from '../../../src/repositories/component.repository';
import { SnapshotRepository } from '../../../src/repositories/snapshot.repository';
import { AppError } from '../../../src/utils/errors';
import { Component, ComponentCategory, InventorySnapshot, Prisma } from '@prisma/client';
import { AdjustmentType } from '@shared/types';

// Mock the repositories and logger
jest.mock('../../../src/repositories/inventory.repository');
jest.mock('../../../src/repositories/component.repository');
jest.mock('../../../src/repositories/snapshot.repository');
jest.mock('../../../src/utils/logger');

describe('InventoryService', () => {
  let inventoryService: InventoryService;
  let mockPrisma: any;
  let mockInventoryRepo: jest.Mocked<InventoryRepository>;
  let mockComponentRepo: jest.Mocked<ComponentRepository>;
  let mockSnapshotRepo: jest.Mocked<SnapshotRepository>;

  // Mock transaction function
  const mockTransaction = async (callback: (tx: any) => Promise<any>) => {
    return callback(mockPrisma);
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Create mock Prisma client
    mockPrisma = {
      $transaction: jest.fn(mockTransaction),
      $queryRaw: jest.fn(),
    };

    // Create mock repositories
    mockInventoryRepo = new InventoryRepository(mockPrisma as any) as jest.Mocked<InventoryRepository>;
    mockComponentRepo = new ComponentRepository(mockPrisma as any) as jest.Mocked<ComponentRepository>;
    mockSnapshotRepo = new SnapshotRepository(mockPrisma as any) as jest.Mocked<SnapshotRepository>;

    // Create service instance
    inventoryService = new InventoryService(
      mockPrisma,
      mockInventoryRepo,
      mockComponentRepo,
      mockSnapshotRepo
    );
  });

  describe('adjustInventory', () => {
    const componentId = 'comp-123';
    const userId = 'user-123';
    const mockComponent: Partial<Component> = {
      id: componentId,
      sku: 'ENC-001',
      name: 'Test Enclosure',
      category: ComponentCategory.Enclosure,
      currentStock: new Prisma.Decimal(100),
      reorderThreshold: new Prisma.Decimal(20),
      isActive: true,
      unitOfMeasure: 'ea',
    };

    describe('Increment adjustment', () => {
      it('should increment stock by specified quantity', async () => {
        const updatedComponent = { ...mockComponent, currentStock: new Prisma.Decimal(110) };

        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);
        mockInventoryRepo.create = jest.fn().mockResolvedValue({});
        mockComponentRepo.update = jest.fn().mockResolvedValue(updatedComponent);

        const result = await inventoryService.adjustInventory(
          componentId,
          'Increment',
          10,
          'Restocking',
          userId
        );

        expect(mockComponentRepo.findByIdForUpdate).toHaveBeenCalledWith(componentId, mockPrisma);
        expect(mockInventoryRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({
            componentId,
            adjustmentType: 'Increment',
            previousQuantity: 100,
            newQuantity: 110,
            quantityChange: 10,
            reason: 'Restocking',
            performedBy: userId,
          }),
          mockPrisma
        );
        expect(mockComponentRepo.update).toHaveBeenCalledWith(
          componentId,
          { currentStock: 110 },
          mockPrisma
        );
        expect(result).toEqual(updatedComponent);
      });
    });

    describe('Decrement adjustment', () => {
      it('should decrement stock by specified quantity', async () => {
        const updatedComponent = { ...mockComponent, currentStock: new Prisma.Decimal(90) };

        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);
        mockInventoryRepo.create = jest.fn().mockResolvedValue({});
        mockComponentRepo.update = jest.fn().mockResolvedValue(updatedComponent);

        const result = await inventoryService.adjustInventory(
          componentId,
          'Decrement',
          10,
          'Damaged units removed',
          userId
        );

        expect(mockInventoryRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({
            previousQuantity: 100,
            newQuantity: 90,
            quantityChange: -10,
          }),
          mockPrisma
        );
        expect(Number(result.currentStock)).toBe(90);
      });

      it('should throw error when decrement would result in negative stock', async () => {
        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);

        await expect(
          inventoryService.adjustInventory(componentId, 'Decrement', 150, 'Too much', userId)
        ).rejects.toThrow(AppError);

        await expect(
          inventoryService.adjustInventory(componentId, 'Decrement', 150, 'Too much', userId)
        ).rejects.toThrow('Cannot reduce stock below zero');

        expect(mockInventoryRepo.create).not.toHaveBeenCalled();
        expect(mockComponentRepo.update).not.toHaveBeenCalled();
      });
    });

    describe('Recount adjustment', () => {
      it('should set stock to exact quantity specified', async () => {
        const updatedComponent = { ...mockComponent, currentStock: new Prisma.Decimal(75) };

        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);
        mockInventoryRepo.create = jest.fn().mockResolvedValue({});
        mockComponentRepo.update = jest.fn().mockResolvedValue(updatedComponent);

        const result = await inventoryService.adjustInventory(
          componentId,
          'Recount',
          75,
          'Physical count correction',
          userId
        );

        expect(mockInventoryRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({
            previousQuantity: 100,
            newQuantity: 75,
            quantityChange: -25,
            adjustmentType: 'Recount',
          }),
          mockPrisma
        );
        expect(Number(result.currentStock)).toBe(75);
      });
    });

    describe('Consumption adjustment', () => {
      it('should decrement stock for consumption', async () => {
        const updatedComponent = { ...mockComponent, currentStock: new Prisma.Decimal(95) };

        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);
        mockInventoryRepo.create = jest.fn().mockResolvedValue({});
        mockComponentRepo.update = jest.fn().mockResolvedValue(updatedComponent);

        const result = await inventoryService.adjustInventory(
          componentId,
          'Consumption',
          5,
          'Used in production',
          userId
        );

        expect(mockInventoryRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({
            previousQuantity: 100,
            newQuantity: 95,
            quantityChange: -5,
            adjustmentType: 'Consumption',
          }),
          mockPrisma
        );
        expect(Number(result.currentStock)).toBe(95);
      });

      it('should throw error when consumption exceeds available stock', async () => {
        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);

        await expect(
          inventoryService.adjustInventory(componentId, 'Consumption', 150, 'Too much', userId)
        ).rejects.toThrow('Insufficient stock for consumption');

        expect(mockInventoryRepo.create).not.toHaveBeenCalled();
      });
    });

    describe('Error handling', () => {
      it('should throw error when component is not found', async () => {
        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(null);

        await expect(
          inventoryService.adjustInventory(componentId, 'Increment', 10, 'Test', userId)
        ).rejects.toThrow('Component not found');

        expect(mockInventoryRepo.create).not.toHaveBeenCalled();
      });

      it('should throw error when component is inactive', async () => {
        const inactiveComponent = { ...mockComponent, isActive: false };
        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(inactiveComponent);

        await expect(
          inventoryService.adjustInventory(componentId, 'Increment', 10, 'Test', userId)
        ).rejects.toThrow('Cannot adjust inventory for inactive component');

        expect(mockInventoryRepo.create).not.toHaveBeenCalled();
      });

      it('should throw error for invalid adjustment type', async () => {
        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);

        await expect(
          inventoryService.adjustInventory(componentId, 'Invalid' as AdjustmentType, 10, 'Test', userId)
        ).rejects.toThrow('Invalid adjustment type');
      });
    });

    describe('Transaction behavior', () => {
      it('should use database transaction for atomic updates', async () => {
        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);
        mockInventoryRepo.create = jest.fn().mockResolvedValue({});
        mockComponentRepo.update = jest.fn().mockResolvedValue({ ...mockComponent, currentStock: new Prisma.Decimal(110) });

        await inventoryService.adjustInventory(componentId, 'Increment', 10, 'Test', userId);

        // Verify transaction was called
        expect(mockPrisma.$transaction).toHaveBeenCalled();

        // Verify all operations received transaction client
        expect(mockComponentRepo.findByIdForUpdate).toHaveBeenCalledWith(componentId, mockPrisma);
        expect(mockInventoryRepo.create).toHaveBeenCalledWith(expect.anything(), mockPrisma);
        expect(mockComponentRepo.update).toHaveBeenCalledWith(
          componentId,
          expect.anything(),
          mockPrisma
        );
      });

      it('should rollback transaction on error', async () => {
        mockComponentRepo.findByIdForUpdate = jest.fn().mockResolvedValue(mockComponent);
        mockInventoryRepo.create = jest.fn().mockRejectedValue(new Error('Database error'));

        await expect(
          inventoryService.adjustInventory(componentId, 'Increment', 10, 'Test', userId)
        ).rejects.toThrow('Database error');

        // Update should not be called if create fails
        expect(mockComponentRepo.update).not.toHaveBeenCalled();
      });
    });
  });

  describe('bulkAdjustInventory', () => {
    const userId = 'user-123';
    const adjustments = [
      {
        componentId: 'comp-1',
        adjustmentType: 'Increment' as AdjustmentType,
        quantity: 10,
        reason: 'Restock comp-1',
      },
      {
        componentId: 'comp-2',
        adjustmentType: 'Decrement' as AdjustmentType,
        quantity: 5,
        reason: 'Damaged comp-2',
      },
      {
        componentId: 'comp-3',
        adjustmentType: 'Recount' as AdjustmentType,
        quantity: 50,
        reason: 'Physical count comp-3',
      },
    ];

    it('should successfully adjust all components', async () => {
      const mockComponents = [
        { id: 'comp-1', currentStock: new Prisma.Decimal(110) },
        { id: 'comp-2', currentStock: new Prisma.Decimal(95) },
        { id: 'comp-3', currentStock: new Prisma.Decimal(50) },
      ];

      // Mock successful adjustments
      jest.spyOn(inventoryService, 'adjustInventory')
        .mockResolvedValueOnce(mockComponents[0] as any)
        .mockResolvedValueOnce(mockComponents[1] as any)
        .mockResolvedValueOnce(mockComponents[2] as any);

      const results = await inventoryService.bulkAdjustInventory(adjustments, userId);

      expect(results).toHaveLength(3);
      expect(results.every(r => r.success)).toBe(true);
      expect(results[0].data).toEqual(mockComponents[0]);
      expect(results[1].data).toEqual(mockComponents[1]);
      expect(results[2].data).toEqual(mockComponents[2]);
    });

    it('should handle partial success (some succeed, some fail)', async () => {
      // First succeeds, second fails, third succeeds
      jest.spyOn(inventoryService, 'adjustInventory')
        .mockResolvedValueOnce({ id: 'comp-1', currentStock: new Prisma.Decimal(110) } as any)
        .mockRejectedValueOnce(new AppError('Component not found', 404))
        .mockResolvedValueOnce({ id: 'comp-3', currentStock: new Prisma.Decimal(50) } as any);

      const results = await inventoryService.bulkAdjustInventory(adjustments, userId);

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[1].error).toBe('Component not found');
      expect(results[2].success).toBe(true);
    });

    it('should continue processing after individual failures', async () => {
      jest.spyOn(inventoryService, 'adjustInventory')
        .mockRejectedValueOnce(new Error('First failed'))
        .mockRejectedValueOnce(new Error('Second failed'))
        .mockRejectedValueOnce(new Error('Third failed'));

      const results = await inventoryService.bulkAdjustInventory(adjustments, userId);

      // All should be processed despite failures
      expect(results).toHaveLength(3);
      expect(results.every(r => !r.success)).toBe(true);
      expect(inventoryService.adjustInventory).toHaveBeenCalledTimes(3);
    });

    it('should return empty array for empty input', async () => {
      const results = await inventoryService.bulkAdjustInventory([], userId);
      expect(results).toEqual([]);
    });
  });

  describe('createSnapshot', () => {
    const userId = 'user-123';
    const snapshotName = 'January 2025 Month-End';
    const snapshotDescription = 'End of month inventory snapshot';

    it('should create snapshot with all active components', async () => {
      const mockComponents = [
        {
          id: 'comp-1',
          sku: 'ENC-001',
          name: 'Enclosure A',
          currentStock: new Prisma.Decimal(100),
          reorderThreshold: new Prisma.Decimal(20),
          isActive: true,
        },
        {
          id: 'comp-2',
          sku: 'PCB-001',
          name: 'PCB A',
          currentStock: new Prisma.Decimal(50),
          reorderThreshold: new Prisma.Decimal(10),
          isActive: true,
        },
      ];

      const mockSnapshot: InventorySnapshot = {
        id: 'snapshot-123',
        name: snapshotName,
        description: snapshotDescription,
        snapshotData: {
          snapshotDate: new Date(),
          components: mockComponents.map(c => ({
            componentId: c.id,
            sku: c.sku,
            name: c.name,
            currentStock: c.currentStock,
            reorderThreshold: c.reorderThreshold,
          })),
        } as any,
        createdAt: new Date(),
        createdBy: userId,
      };

      mockComponentRepo.findMany = jest.fn().mockResolvedValue(mockComponents);
      mockSnapshotRepo.createSnapshot = jest.fn().mockResolvedValue(mockSnapshot);

      const result = await inventoryService.createSnapshot(snapshotName, snapshotDescription, userId);

      expect(mockComponentRepo.findMany).toHaveBeenCalledWith(
        { isActive: true } // First parameter is where clause directly
      );
      expect(mockSnapshotRepo.createSnapshot).toHaveBeenCalledWith(
        snapshotName,
        snapshotDescription,
        expect.objectContaining({
          components: expect.arrayContaining([
            expect.objectContaining({
              componentId: 'comp-1',
              sku: 'ENC-001',
              currentStock: 100,
            }),
            expect.objectContaining({
              componentId: 'comp-2',
              sku: 'PCB-001',
              currentStock: 50,
            }),
          ]),
        }),
        userId
      );
      expect(result).toEqual(mockSnapshot);
    });

    it('should create snapshot with empty components array when no active components', async () => {
      mockComponentRepo.findMany = jest.fn().mockResolvedValue([]);
      mockSnapshotRepo.createSnapshot = jest.fn().mockResolvedValue({
        id: 'snapshot-123',
        name: snapshotName,
        snapshotData: { snapshotDate: new Date(), components: [] },
      } as any);

      const result = await inventoryService.createSnapshot(snapshotName, undefined, userId);

      expect(mockSnapshotRepo.createSnapshot).toHaveBeenCalledWith(
        snapshotName,
        undefined,
        expect.objectContaining({
          components: [],
        }),
        userId
      );
      expect((result.snapshotData as any).components).toEqual([]);
    });
  });

  describe('getAdjustmentHistory', () => {
    it('should return adjustment history with filters', async () => {
      const mockAdjustments = {
        adjustments: [
          { id: 'adj-1', componentId: 'comp-1', adjustmentType: 'Increment' },
          { id: 'adj-2', componentId: 'comp-1', adjustmentType: 'Decrement' },
        ],
        total: 2,
      };

      mockInventoryRepo.findAdjustments = jest.fn().mockResolvedValue(mockAdjustments);

      const filters = {
        componentId: 'comp-1',
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-01-31'),
        page: 1,
        limit: 50,
      };

      const result = await inventoryService.getAdjustmentHistory(filters);

      expect(mockInventoryRepo.findAdjustments).toHaveBeenCalledWith(filters);
      expect(result).toEqual(mockAdjustments);
    });

    it('should return history without filters', async () => {
      const mockAdjustments = { adjustments: [], total: 0 };
      mockInventoryRepo.findAdjustments = jest.fn().mockResolvedValue(mockAdjustments);

      const result = await inventoryService.getAdjustmentHistory();

      expect(mockInventoryRepo.findAdjustments).toHaveBeenCalledWith({});
      expect(result).toEqual(mockAdjustments);
    });
  });

  describe('getInventoryLevels', () => {
    it('should return low stock components when lowStock filter is true', async () => {
      const mockLowStock = [
        { id: 'comp-1', sku: 'ENC-001', currentStock: new Prisma.Decimal(5), reorderThreshold: new Prisma.Decimal(20) },
        { id: 'comp-2', sku: 'PCB-001', currentStock: new Prisma.Decimal(3), reorderThreshold: new Prisma.Decimal(10) },
      ];

      mockInventoryRepo.getLowStockComponents = jest.fn().mockResolvedValue(mockLowStock);

      const result = await inventoryService.getInventoryLevels({ lowStock: true });

      expect(mockInventoryRepo.getLowStockComponents).toHaveBeenCalled();
      expect(result).toEqual(mockLowStock);
    });

    it('should return all components with calculated stock variance', async () => {
      const mockComponents = [
        {
          id: 'comp-1',
          sku: 'ENC-001',
          name: 'Enclosure A',
          category: ComponentCategory.Enclosure,
          currentStock: new Prisma.Decimal(100),
          reorderThreshold: new Prisma.Decimal(20),
          unitOfMeasure: 'ea',
          isActive: true,
        },
        {
          id: 'comp-2',
          sku: 'PCB-001',
          name: 'PCB A',
          category: ComponentCategory.PCB,
          currentStock: new Prisma.Decimal(15),
          reorderThreshold: new Prisma.Decimal(20),
          unitOfMeasure: 'ea',
          isActive: true,
        },
      ];

      mockComponentRepo.findAll = jest.fn().mockResolvedValue({
        components: mockComponents,
        total: 2,
      });

      const result = await inventoryService.getInventoryLevels({
        category: 'Enclosure',
        includeInactive: false,
      });

      expect(mockComponentRepo.findAll).toHaveBeenCalledWith({
        category: 'Enclosure',
        includeInactive: false,
      });
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        id: 'comp-1',
        sku: 'ENC-001',
        currentStock: 100,
        reorderThreshold: 20,
        stockVariance: 80, // 100 - 20
      });
      expect(result[1].stockVariance).toBe(-5); // 15 - 20
    });
  });
});
