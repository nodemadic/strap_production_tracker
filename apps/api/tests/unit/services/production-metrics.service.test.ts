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
      count: jest.fn(),
    },
    finishedStrap: {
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
        },
        {
          id: 'workflow-2',
          name: 'Blast Workflow',
          productLine: 'Blast',
        },
      ];

      (prisma.workflow.findMany as jest.Mock).mockResolvedValue(mockWorkflows);

      // Mock strap counts
      (prisma.strap.count as jest.Mock)
        .mockResolvedValueOnce(5) // Planning count for workflow-1
        .mockResolvedValueOnce(10) // In-production count for workflow-1
        .mockResolvedValueOnce(3) // Completed count for workflow-1
        .mockResolvedValueOnce(2) // Planning count for workflow-2
        .mockResolvedValueOnce(7) // In-production count for workflow-2
        .mockResolvedValueOnce(1); // Completed count for workflow-2

      const result = await getProductionMetrics();

      // Verify response structure
      expect(result).toHaveProperty('metrics');
      expect(result).toHaveProperty('timestamp');
      expect(result.metrics).toHaveLength(2);

      // Verify workflow 1 metrics
      expect(result.metrics[0]).toEqual({
        workflowId: 'workflow-1',
        workflowName: 'Respiration Workflow',
        productLine: 'Respiration',
        planningBucketCount: 5,
        inProductionCount: 10,
        completedCount: 3,
      });

      // Verify workflow 2 metrics
      expect(result.metrics[1]).toEqual({
        workflowId: 'workflow-2',
        workflowName: 'Blast Workflow',
        productLine: 'Blast',
        planningBucketCount: 2,
        inProductionCount: 7,
        completedCount: 1,
      });

      // Verify prisma calls
      expect(prisma.workflow.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          productLine: true,
        },
      });

      // Verify planning bucket count calls (Queued status)
      expect(prisma.strap.count).toHaveBeenCalledWith({
        where: {
          workflowId: 'workflow-1',
          status: 'Queued',
        },
      });

      // Verify in-production count calls (InProgress, Blocked, Testing)
      expect(prisma.strap.count).toHaveBeenCalledWith({
        where: {
          workflowId: 'workflow-1',
          status: {
            in: ['InProgress', 'Blocked', 'Testing'],
          },
        },
      });

      // Verify completed count calls
      expect(prisma.strap.count).toHaveBeenCalledWith({
        where: {
          workflowId: 'workflow-1',
          status: 'Complete',
        },
      });
    });

    it('should handle workflows with zero straps', async () => {
      const mockWorkflows = [
        {
          id: 'workflow-empty',
          name: 'Empty Workflow',
          productLine: 'Internal',
        },
      ];

      (prisma.workflow.findMany as jest.Mock).mockResolvedValue(mockWorkflows);
      (prisma.strap.count as jest.Mock).mockResolvedValue(0);

      const result = await getProductionMetrics();

      expect(result.metrics).toHaveLength(1);
      expect(result.metrics[0]).toEqual({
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
    const mockFinishedStraps = [
      {
        strapUid: 'STRAP-001',
        completedAt: new Date('2024-01-15'),
        componentSnapshot: [
          { componentId: 'comp-1', quantity: 2, consumedAt: new Date() },
        ],
        strap: {
          uid: 'STRAP-001',
          workflowId: 'workflow-1',
          workflow: {
            name: 'Respiration Workflow',
            productLine: 'Respiration',
          },
        },
      },
      {
        strapUid: 'STRAP-002',
        completedAt: new Date('2024-01-16'),
        componentSnapshot: [
          { componentId: 'comp-2', quantity: 1, consumedAt: new Date() },
        ],
        strap: {
          uid: 'STRAP-002',
          workflowId: 'workflow-1',
          workflow: {
            name: 'Respiration Workflow',
            productLine: 'Respiration',
          },
        },
      },
    ];

    it('should return completed inventory with default pagination', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue(
        mockFinishedStraps
      );
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(2);

      const result = await getCompletedInventory();

      expect(result).toEqual({
        items: [
          {
            uid: 'STRAP-001',
            productType: 'Respiration',
            completedAt: mockFinishedStraps[0].completedAt,
            components: mockFinishedStraps[0].componentSnapshot,
            size: undefined,
            workflowId: 'workflow-1',
            workflowName: 'Respiration Workflow',
          },
          {
            uid: 'STRAP-002',
            productType: 'Respiration',
            completedAt: mockFinishedStraps[1].completedAt,
            components: mockFinishedStraps[1].componentSnapshot,
            size: undefined,
            workflowId: 'workflow-1',
            workflowName: 'Respiration Workflow',
          },
        ],
        total: 2,
        page: 1,
        limit: 50,
      });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith({
        where: {},
        include: {
          strap: {
            include: {
              workflow: true,
            },
          },
        },
        orderBy: {
          completedAt: 'desc',
        },
        skip: 0,
        take: 50,
      });
    });

    it('should apply product type filter', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([
        mockFinishedStraps[0],
      ]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(1);

      const result = await getCompletedInventory({
        productType: 'Respiration',
      });

      expect(result.items).toHaveLength(1);
      expect(result.items[0].productType).toBe('Respiration');

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            strap: {
              workflow: {
                productLine: 'Respiration',
              },
            },
          },
        })
      );
    });

    it('should apply date range filters', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue(
        mockFinishedStraps
      );
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(2);

      await getCompletedInventory({ startDate, endDate });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            completedAt: {
              gte: startDate,
              lte: endDate,
            },
          },
        })
      );
    });

    it('should apply search query filter', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([
        mockFinishedStraps[0],
      ]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(1);

      await getCompletedInventory({ searchQuery: 'STRAP-001' });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            strap: {
              uid: {
                contains: 'STRAP-001',
                mode: 'insensitive',
              },
            },
          },
        })
      );
    });

    it('should handle custom pagination', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([
        mockFinishedStraps[0],
      ]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(50);

      const result = await getCompletedInventory({ page: 2, limit: 10 });

      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(result.total).toBe(50);

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10, // (page 2 - 1) * limit 10
          take: 10,
        })
      );
    });

    it('should combine multiple filters', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(0);

      await getCompletedInventory({
        productType: 'Blast',
        startDate,
        endDate,
        searchQuery: 'TEST',
        page: 1,
        limit: 25,
      });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            completedAt: {
              gte: startDate,
              lte: endDate,
            },
            strap: {
              workflow: {
                productLine: 'Blast',
              },
              uid: {
                contains: 'TEST',
                mode: 'insensitive',
              },
            },
          },
          skip: 0,
          take: 25,
        })
      );
    });

    it('should return empty results when no items found', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(0);

      const result = await getCompletedInventory();

      expect(result).toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 50,
      });
    });

    it('should throw AppError on database failure', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockRejectedValue(
        new Error('Database query failed')
      );

      await expect(getCompletedInventory()).rejects.toThrow(AppError);
      await expect(getCompletedInventory()).rejects.toThrow(
        'Failed to fetch completed inventory'
      );
    });

    it('should handle pagination edge cases', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(100);

      // Test page beyond available data
      const result = await getCompletedInventory({ page: 10, limit: 20 });

      expect(result.items).toEqual([]);
      expect(result.total).toBe(100);
      expect(result.page).toBe(10);

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 180, // (page 10 - 1) * limit 20
          take: 20,
        })
      );
    });
  });
});
