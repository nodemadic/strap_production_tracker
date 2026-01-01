/**
 * Unit Tests for Production Metrics Service
 * Story 4.5.2: Dashboard & Production Page Enhancements
 */

import { prisma } from '../../../src/utils/prisma';
import {
  getProductionMetrics,
  getCompletedInventory,
} from '../../../src/services/production-metrics.service';
import { AppError } from '../../../src/utils/errors';

// Mock Prisma client
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    workflow: {
      findMany: jest.fn(),
    },
    strap: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('Production Metrics Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getProductionMetrics', () => {
    it('should return production metrics for all active workflows', async () => {
      // Mock workflows
      const mockWorkflows = [
        {
          id: 'workflow-1',
          name: 'Respiration Workflow',
          productLine: 'Respiration',
          status: 'Published',
        },
        {
          id: 'workflow-2',
          name: 'Blast Workflow',
          productLine: 'Blast',
          status: 'Published',
        },
      ];

      (prisma.workflow.findMany as jest.Mock).mockResolvedValue(mockWorkflows);

      // Mock strap counts based on query parameters
      (prisma.strap.count as jest.Mock).mockImplementation(({ where }: any) => {
        // Workflow 1
        if (where.workflowId === 'workflow-1') {
          if (where.status === 'Queued') return Promise.resolve(5);
          if (where.status?.in) return Promise.resolve(10); // InProgress, Blocked, Testing
          if (where.status === 'Complete') return Promise.resolve(3);
        }
        // Workflow 2
        if (where.workflowId === 'workflow-2') {
          if (where.status === 'Queued') return Promise.resolve(2);
          if (where.status?.in) return Promise.resolve(7);
          if (where.status === 'Complete') return Promise.resolve(1);
        }
        return Promise.resolve(0);
      });

      const result = await getProductionMetrics();

      // Verify response structure
      expect(result).toHaveProperty('metrics');
      expect(result).toHaveProperty('timestamp');
      expect(result.metrics).toHaveLength(2);

      // Verify workflow 1 metrics
      expect(result.metrics[0]).toMatchObject({
        workflowId: 'workflow-1',
        workflowName: 'Respiration Workflow',
        productLine: 'Respiration',
        planningBucketCount: 5,
        inProductionCount: 10,
        completedCount: 3,
      });

      // Verify workflow 2 metrics
      expect(result.metrics[1]).toMatchObject({
        workflowId: 'workflow-2',
        workflowName: 'Blast Workflow',
        productLine: 'Blast',
        planningBucketCount: 2,
        inProductionCount: 7,
        completedCount: 1,
      });

      // Verify prisma calls
      expect(prisma.workflow.findMany).toHaveBeenCalledWith({
        where: {
          isActive: true,
          status: 'Published',
        },
        select: {
          id: true,
          name: true,
          productLine: true,
          status: true,
        },
      });
    });

    it('should handle workflows with zero straps', async () => {
      const mockWorkflows = [
        {
          id: 'workflow-empty',
          name: 'Empty Workflow',
          productLine: 'Internal',
          status: 'Published',
        },
      ];

      (prisma.workflow.findMany as jest.Mock).mockResolvedValue(mockWorkflows);
      (prisma.strap.count as jest.Mock).mockResolvedValue(0);

      const result = await getProductionMetrics();

      expect(result.metrics).toHaveLength(1);
      expect(result.metrics[0]).toMatchObject({
        workflowId: 'workflow-empty',
        workflowName: 'Empty Workflow',
        productLine: 'Internal',
        planningBucketCount: 0,
        inProductionCount: 0,
        completedCount: 0,
      });
    });

    it('should return empty array when no active workflows exist', async () => {
      (prisma.workflow.findMany as jest.Mock).mockResolvedValue([]);

      const result = await getProductionMetrics();

      expect(result.metrics).toEqual([]);
      expect(result).toHaveProperty('timestamp');
    });

    it('should throw AppError on database failure', async () => {
      (prisma.workflow.findMany as jest.Mock).mockRejectedValue(
        new Error('Database connection failed')
      );

      await expect(getProductionMetrics()).rejects.toThrow(AppError);
      await expect(getProductionMetrics()).rejects.toThrow(
        'Failed to fetch production metrics'
      );
    });
  });

  describe('getCompletedInventory', () => {
    const mockCompletedStraps = [
      {
        uid: 'STRAP-001',
        workflowId: 'workflow-1',
        size: 'large',
        status: 'Complete',
        workflowVersion: 1,
        updatedAt: new Date('2024-01-15'),
        workflow: {
          name: 'Respiration Workflow',
          productLine: 'Respiration',
          version: 1,
        },
        finishedStrap: {
          completedAt: new Date('2024-01-15'),
          componentSnapshot: [
            { componentId: 'comp-1', quantity: 2, consumedAt: new Date() },
          ],
        },
        pcb: null,
        currentPCB: {
          serialNumber: 'PCB-123',
        },
      },
      {
        uid: 'STRAP-002',
        workflowId: 'workflow-1',
        size: 'small',
        status: 'Complete',
        workflowVersion: 2,
        updatedAt: new Date('2024-01-16'),
        workflow: {
          name: 'Respiration Workflow',
          productLine: 'Respiration',
          version: 2,
        },
        finishedStrap: {
          completedAt: new Date('2024-01-16'),
          componentSnapshot: [
            { componentId: 'comp-2', quantity: 1, consumedAt: new Date() },
          ],
        },
        pcb: null,
        currentPCB: null,
      },
    ];

    it('should return completed inventory with default pagination', async () => {
      (prisma.strap.findMany as jest.Mock).mockResolvedValue(mockCompletedStraps);
      (prisma.strap.count as jest.Mock).mockResolvedValue(2);

      const result = await getCompletedInventory();

      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(50);
      expect(result.items).toHaveLength(2);

      expect(result.items[0]).toMatchObject({
        uid: 'STRAP-001',
        productType: 'Respiration',
        workflowId: 'workflow-1',
        workflowName: 'Respiration Workflow',
        workflowVersion: 1,
        size: 'large',
      });

      expect(result.items[0].pcbSerialNumbers).toEqual(['PCB-123']);
      expect(result.items[1].pcbSerialNumbers).toBeUndefined();

      expect(prisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: 'Complete',
          },
          include: expect.objectContaining({
            workflow: true,
            finishedStrap: true,
            pcb: true,
            currentPCB: true,
          }),
        })
      );
    });

    it('should apply product type filter', async () => {
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([mockCompletedStraps[0]]);
      (prisma.strap.count as jest.Mock).mockResolvedValue(1);

      const result = await getCompletedInventory({
        productType: 'Respiration',
      });

      expect(result.items).toHaveLength(1);
      expect(result.items[0].productType).toBe('Respiration');

      expect(prisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'Complete',
            workflow: {
              productLine: 'Respiration',
            },
          }),
        })
      );
    });

    it('should apply date range filters', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      (prisma.strap.findMany as jest.Mock).mockResolvedValue(mockCompletedStraps);
      (prisma.strap.count as jest.Mock).mockResolvedValue(2);

      await getCompletedInventory({ startDate, endDate });

      expect(prisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'Complete',
            completedAt: {
              gte: startDate,
              lte: expect.any(Date),
            },
          }),
        })
      );
    });

    it('should apply search query filter', async () => {
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([mockCompletedStraps[0]]);
      (prisma.strap.count as jest.Mock).mockResolvedValue(1);

      await getCompletedInventory({ searchQuery: 'STRAP-001' });

      expect(prisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'Complete',
            uid: {
              contains: 'STRAP-001',
              mode: 'insensitive',
            },
          }),
        })
      );
    });

    it('should apply size filter', async () => {
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([mockCompletedStraps[0]]);
      (prisma.strap.count as jest.Mock).mockResolvedValue(1);

      await getCompletedInventory({ size: 'large' });

      expect(prisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'Complete',
            size: 'large',
          }),
        })
      );
    });

    it('should handle custom pagination', async () => {
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([mockCompletedStraps[0]]);
      (prisma.strap.count as jest.Mock).mockResolvedValue(50);

      const result = await getCompletedInventory({ page: 2, limit: 10 });

      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(result.total).toBe(50);

      expect(prisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10, // (page 2 - 1) * limit 10
          take: 10,
        })
      );
    });

    it('should combine multiple filters', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      (prisma.strap.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.strap.count as jest.Mock).mockResolvedValue(0);

      await getCompletedInventory({
        productType: 'Blast',
        startDate,
        endDate,
        searchQuery: 'TEST',
        page: 1,
        limit: 25,
      });

      expect(prisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'Complete',
            completedAt: {
              gte: startDate,
              lte: expect.any(Date),
            },
            workflow: {
              productLine: 'Blast',
            },
            uid: {
              contains: 'TEST',
              mode: 'insensitive',
            },
          }),
          skip: 0,
          take: 25,
        })
      );
    });

    it('should return empty results when no items found', async () => {
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.strap.count as jest.Mock).mockResolvedValue(0);

      const result = await getCompletedInventory();

      expect(result).toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 50,
      });
    });

    it('should throw AppError on database failure', async () => {
      (prisma.strap.findMany as jest.Mock).mockRejectedValue(
        new Error('Database query failed')
      );

      await expect(getCompletedInventory()).rejects.toThrow(AppError);
      await expect(getCompletedInventory()).rejects.toThrow(
        'Failed to fetch completed inventory'
      );
    });

    it('should handle pagination edge cases', async () => {
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.strap.count as jest.Mock).mockResolvedValue(100);

      // Test page beyond available data
      const result = await getCompletedInventory({ page: 10, limit: 20 });

      expect(result.items).toEqual([]);
      expect(result.total).toBe(100);
      expect(result.page).toBe(10);

      expect(prisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 180, // (page 10 - 1) * limit 20
          take: 20,
        })
      );
    });
  });
});
