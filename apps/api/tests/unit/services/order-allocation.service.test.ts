/**
 * Unit Tests for OrderAllocationService
 * Story 5.2: Inventory Allocation to Orders
 */

import { OrderAllocationService } from '../../../src/services/order-allocation.service';
import { PrismaClient, OrderStatus } from '@prisma/client';

// Mock Prisma Client
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    order: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    strap: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  },
}));

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('OrderAllocationService', () => {
  let allocationService: OrderAllocationService;
  let mockPrisma: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma = require('../../../src/utils/prisma').prisma;
    allocationService = new OrderAllocationService(mockPrisma as PrismaClient);
  });

  describe('getAvailableStraps', () => {
    const mockOrder = {
      id: 'order-123',
      orderNumber: 'ORD-2025-001',
      status: OrderStatus.Draft,
      workflowVersionDefault: null,
      items: [
        {
          productType: 'Respiration',
          specifications: { size: 'M' },
          quantity: 10,
          allocatedQuantity: 0,
          workflowVersionMode: 'inherit',
          workflowVersionRequired: null,
        },
      ],
    };

    const mockStraps = [
      {
        uid: 'STRAP-001',
        size: 'M',
        workflowId: 'wf-123',
        workflowVersion: 1,
        workflowSnapshot: { productLine: 'Respiration' },
        completedAt: new Date('2025-01-15'),
        priority: 'Normal',
        pcb: { serialNumber: 'ABC123' },
      },
      {
        uid: 'STRAP-002',
        size: 'M',
        workflowId: 'wf-123',
        workflowVersion: 1,
        workflowSnapshot: { productLine: 'Respiration' },
        completedAt: new Date('2025-01-16'),
        priority: 'High',
        pcb: { serialNumber: 'DEF456' },
      },
    ];

    it('should return available straps matching order requirements', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);
      mockPrisma.strap.findMany.mockResolvedValue(mockStraps);
      mockPrisma.strap.count.mockResolvedValue(2);

      const result = await allocationService.getAvailableStraps('order-123', 0);

      expect(result.straps).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.straps[0].uid).toBe('STRAP-001');
      expect(result.straps[0].productLine).toBe('Respiration');
      expect(result.straps[0].pcbSerialNumber).toBe('ABC123');
    });

    it('should throw error if order not found', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(
        allocationService.getAvailableStraps('nonexistent', 0)
      ).rejects.toThrow('Order not found');
    });

    it('should throw error for invalid order item index', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      await expect(
        allocationService.getAvailableStraps('order-123', 99)
      ).rejects.toThrow('Invalid order item index');
    });

    it('should apply workflow version constraint when specified', async () => {
      const orderWithVersionConstraint = {
        ...mockOrder,
        items: [
          {
            ...mockOrder.items[0],
            workflowVersionMode: 'specific',
            workflowVersionRequired: 'wf-v2',
          },
        ],
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderWithVersionConstraint);
      mockPrisma.strap.findMany.mockResolvedValue([]);
      mockPrisma.strap.count.mockResolvedValue(0);

      await allocationService.getAvailableStraps('order-123', 0);

      expect(mockPrisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            workflowId: 'wf-v2',
          }),
        })
      );
    });

    it('should not apply workflow constraint when mode is "any"', async () => {
      const orderWithAnyMode = {
        ...mockOrder,
        workflowVersionDefault: 'wf-default',
        items: [
          {
            ...mockOrder.items[0],
            workflowVersionMode: 'any',
          },
        ],
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderWithAnyMode);
      mockPrisma.strap.findMany.mockResolvedValue(mockStraps);
      mockPrisma.strap.count.mockResolvedValue(2);

      await allocationService.getAvailableStraps('order-123', 0);

      expect(mockPrisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.not.objectContaining({
            workflowId: expect.anything(),
          }),
        })
      );
    });

    it('should sort by completedAt for FIFO', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);
      mockPrisma.strap.findMany.mockResolvedValue(mockStraps);
      mockPrisma.strap.count.mockResolvedValue(2);

      await allocationService.getAvailableStraps('order-123', 0, {
        sortBy: 'completedAt',
        sortOrder: 'asc',
      });

      expect(mockPrisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { completedAt: 'asc' },
        })
      );
    });

    it('should sort by priority for priority-based allocation', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);
      mockPrisma.strap.findMany.mockResolvedValue(mockStraps);
      mockPrisma.strap.count.mockResolvedValue(2);

      await allocationService.getAvailableStraps('order-123', 0, {
        sortBy: 'priority',
        sortOrder: 'desc',
      });

      expect(mockPrisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { priority: 'desc' },
        })
      );
    });
  });

  describe('allocateStraps', () => {
    const mockOrder = {
      id: 'order-123',
      orderNumber: 'ORD-2025-001',
      status: OrderStatus.Draft,
      workflowVersionDefault: null,
      allocatedStraps: [],
      changeHistory: [],
      items: [
        {
          productType: 'Respiration',
          specifications: { size: 'M' },
          quantity: 10,
          allocatedQuantity: 0,
          workflowVersionMode: 'inherit',
          workflowVersionRequired: null,
        },
      ],
    };

    it('should allocate valid straps to order', async () => {
      // Use camelCase field names (Prisma returns camelCase)
      const lockedStraps = [
        {
          uid: 'STRAP-001',
          status: 'Complete',
          orderId: null,
          size: 'M',
          workflowId: 'wf-123',
          workflowSnapshot: { productLine: 'Respiration' },
        },
      ];

      const updatedOrder = {
        ...mockOrder,
        allocatedStraps: ['STRAP-001'],
        status: OrderStatus.PartiallyAllocated,
      };

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockResolvedValue(updatedOrder),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue(lockedStraps),
          },
        };
        return callback(mockTx);
      });

      const result = await allocationService.allocateStraps(
        'order-123',
        ['STRAP-001'],
        0,
        'user-123',
        'Test User'
      );

      expect(result.success).toBe(true);
      expect(result.allocatedCount).toBe(1);
      expect(result.failedUids).toHaveLength(0);
    });

    it('should reject allocation to shipped order', async () => {
      const shippedOrder = { ...mockOrder, status: OrderStatus.Shipped };

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(shippedOrder),
          },
        };
        return callback(mockTx);
      });

      await expect(
        allocationService.allocateStraps('order-123', ['STRAP-001'], 0, 'user-123', 'Test User')
      ).rejects.toThrow('Cannot allocate straps to order with status Shipped');
    });

    it('should handle already allocated straps', async () => {
      // Use camelCase field names (Prisma returns camelCase)
      const lockedStraps = [
        {
          uid: 'STRAP-001',
          status: 'Complete',
          orderId: 'other-order', // Already allocated
          size: 'M',
          workflowId: 'wf-123',
          workflowSnapshot: { productLine: 'Respiration' },
        },
      ];

      const updatedOrder = { ...mockOrder };

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockResolvedValue(updatedOrder),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue(lockedStraps),
          },
        };
        return callback(mockTx);
      });

      const result = await allocationService.allocateStraps(
        'order-123',
        ['STRAP-001'],
        0,
        'user-123',
        'Test User'
      );

      expect(result.success).toBe(false);
      expect(result.allocatedCount).toBe(0);
      expect(result.failedUids).toContain('STRAP-001');
    });

    it('should handle straps with wrong status', async () => {
      // Use camelCase field names (Prisma returns camelCase)
      const lockedStraps = [
        {
          uid: 'STRAP-001',
          status: 'InProgress', // Not Complete
          orderId: null,
          size: 'M',
          workflowId: 'wf-123',
          workflowSnapshot: { productLine: 'Respiration' },
        },
      ];

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockResolvedValue(mockOrder),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue(lockedStraps),
          },
        };
        return callback(mockTx);
      });

      const result = await allocationService.allocateStraps(
        'order-123',
        ['STRAP-001'],
        0,
        'user-123',
        'Test User'
      );

      expect(result.failedUids).toContain('STRAP-001');
    });

    it('should handle product type mismatch', async () => {
      // Use camelCase field names (Prisma returns camelCase)
      const lockedStraps = [
        {
          uid: 'STRAP-001',
          status: 'Complete',
          orderId: null,
          size: 'M',
          workflowId: 'wf-123',
          workflowSnapshot: { productLine: 'Blast' }, // Wrong type
        },
      ];

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockResolvedValue(mockOrder),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue(lockedStraps),
          },
        };
        return callback(mockTx);
      });

      const result = await allocationService.allocateStraps(
        'order-123',
        ['STRAP-001'],
        0,
        'user-123',
        'Test User'
      );

      expect(result.failedUids).toContain('STRAP-001');
    });

    it('should handle size mismatch', async () => {
      // Use camelCase field names (Prisma returns camelCase)
      const lockedStraps = [
        {
          uid: 'STRAP-001',
          status: 'Complete',
          orderId: null,
          size: 'L', // Wrong size
          workflowId: 'wf-123',
          workflowSnapshot: { productLine: 'Respiration' },
        },
      ];

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockResolvedValue(mockOrder),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue(lockedStraps),
          },
        };
        return callback(mockTx);
      });

      const result = await allocationService.allocateStraps(
        'order-123',
        ['STRAP-001'],
        0,
        'user-123',
        'Test User'
      );

      expect(result.failedUids).toContain('STRAP-001');
    });
  });

  describe('deallocateStraps', () => {
    const mockOrder = {
      id: 'order-123',
      orderNumber: 'ORD-2025-001',
      status: OrderStatus.PartiallyAllocated,
      workflowVersionDefault: null,
      allocatedStraps: ['STRAP-001', 'STRAP-002'],
      changeHistory: [],
      items: [
        {
          productType: 'Respiration',
          specifications: { size: 'M' },
          quantity: 10,
          allocatedQuantity: 2,
          workflowVersionMode: 'inherit',
          workflowVersionRequired: null,
        },
      ],
    };

    it('should deallocate straps from order', async () => {
      const updatedOrder = {
        ...mockOrder,
        allocatedStraps: ['STRAP-002'],
        items: [
          {
            ...mockOrder.items[0],
            allocatedQuantity: 1,
          },
        ],
      };

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockResolvedValue(updatedOrder),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue([
              {
                uid: 'STRAP-001',
                workflowSnapshot: { productLine: 'Respiration' },
                size: 'M',
              },
            ]),
          },
        };
        return callback(mockTx);
      });

      const result = await allocationService.deallocateStraps(
        'order-123',
        ['STRAP-001'],
        'Customer changed order',
        'user-123',
        'Test User'
      );

      expect(result.success).toBe(true);
      expect(result.allocatedCount).toBe(1);
    });

    it('should reject de-allocation from shipped order', async () => {
      const shippedOrder = { ...mockOrder, status: OrderStatus.Shipped };

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(shippedOrder),
          },
        };
        return callback(mockTx);
      });

      await expect(
        allocationService.deallocateStraps(
          'order-123',
          ['STRAP-001'],
          'Test reason',
          'user-123',
          'Test User'
        )
      ).rejects.toThrow('Cannot de-allocate straps from order with status Shipped');
    });

    it('should handle straps not allocated to this order', async () => {
      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockResolvedValue(mockOrder),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue([]),
          },
        };
        return callback(mockTx);
      });

      const result = await allocationService.deallocateStraps(
        'order-123',
        ['NOT-ALLOCATED'],
        'Test reason',
        'user-123',
        'Test User'
      );

      expect(result.failedUids).toContain('NOT-ALLOCATED');
    });
  });

  describe('autoAllocate', () => {
    const mockOrder = {
      id: 'order-123',
      orderNumber: 'ORD-2025-001',
      status: OrderStatus.Draft,
      workflowVersionDefault: null,
      allocatedStraps: [],
      changeHistory: [],
      items: [
        {
          productType: 'Respiration',
          specifications: { size: 'M' },
          quantity: 2,
          allocatedQuantity: 0,
          workflowVersionMode: 'inherit',
          workflowVersionRequired: null,
        },
      ],
    };

    const mockStraps = [
      {
        uid: 'STRAP-001',
        size: 'M',
        workflowId: 'wf-123',
        workflowVersion: 1,
        workflowSnapshot: { productLine: 'Respiration' },
        completedAt: new Date('2025-01-15'),
        priority: 'Normal',
        pcb: { serialNumber: 'ABC123' },
      },
      {
        uid: 'STRAP-002',
        size: 'M',
        workflowId: 'wf-123',
        workflowVersion: 1,
        workflowSnapshot: { productLine: 'Respiration' },
        completedAt: new Date('2025-01-16'),
        priority: 'High',
        pcb: { serialNumber: 'DEF456' },
      },
    ];

    it('should auto-allocate using FIFO strategy', async () => {
      // Mock getAvailableStraps
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);
      mockPrisma.strap.findMany.mockResolvedValue(mockStraps);
      mockPrisma.strap.count.mockResolvedValue(2);

      // Mock allocateStraps transaction
      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        // Use camelCase field names (Prisma returns camelCase)
        const lockedStraps = mockStraps.map((s) => ({
          uid: s.uid,
          status: 'Complete',
          orderId: null,
          size: s.size,
          workflowId: s.workflowId,
          workflowSnapshot: s.workflowSnapshot,
        }));

        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockResolvedValue({
              ...mockOrder,
              allocatedStraps: ['STRAP-001', 'STRAP-002'],
              status: OrderStatus.ReadyToShip,
            }),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue(lockedStraps),
          },
        };
        return callback(mockTx);
      });

      const result = await allocationService.autoAllocate(
        'order-123',
        'fifo',
        'user-123',
        'Test User'
      );

      expect(result.success).toBe(true);
      expect(result.allocatedCount).toBe(2);
    });
  });

  describe('getAllocationHistory', () => {
    it('should return allocation history entries', async () => {
      const mockOrder = {
        id: 'order-123',
        changeHistory: [
          {
            id: 'entry-1',
            timestamp: new Date('2025-01-15'),
            action: 'allocate',
            strapUid: 'STRAP-001',
            orderItemIndex: 0,
            performedBy: 'user-123',
            performedByName: 'Test User',
          },
          {
            id: 'entry-2',
            timestamp: new Date('2025-01-16'),
            action: 'deallocate',
            strapUid: 'STRAP-001',
            orderItemIndex: 0,
            performedBy: 'user-123',
            performedByName: 'Test User',
            reason: 'Customer changed order',
          },
          {
            // Non-allocation entry - should be filtered out
            timestamp: new Date('2025-01-14'),
            changedFields: ['status'],
          },
        ],
      };

      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      const result = await allocationService.getAllocationHistory('order-123');

      expect(result).toHaveLength(2);
      expect(result[0].action).toBe('deallocate'); // Sorted by timestamp desc
      expect(result[1].action).toBe('allocate');
    });

    it('should throw error if order not found', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(
        allocationService.getAllocationHistory('nonexistent')
      ).rejects.toThrow('Order not found');
    });
  });

  describe('Order Status Transitions', () => {
    it('should transition from Draft to PartiallyAllocated on first allocation', async () => {
      const mockOrder = {
        id: 'order-123',
        status: OrderStatus.Draft,
        allocatedStraps: [],
        changeHistory: [],
        items: [
          {
            productType: 'Respiration',
            specifications: { size: 'M' },
            quantity: 10,
            allocatedQuantity: 0,
            workflowVersionMode: 'inherit',
            workflowVersionRequired: null,
          },
        ],
      };

      // Use camelCase field names (Prisma returns camelCase)
      const lockedStraps = [
        {
          uid: 'STRAP-001',
          status: 'Complete',
          orderId: null,
          size: 'M',
          workflowId: 'wf-123',
          workflowSnapshot: { productLine: 'Respiration' },
        },
      ];

      let capturedStatus: OrderStatus | undefined;

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockImplementation((args: any) => {
              capturedStatus = args.data.status;
              return Promise.resolve({
                ...mockOrder,
                allocatedStraps: ['STRAP-001'],
                status: args.data.status,
              });
            }),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue(lockedStraps),
          },
        };
        return callback(mockTx);
      });

      await allocationService.allocateStraps(
        'order-123',
        ['STRAP-001'],
        0,
        'user-123',
        'Test User'
      );

      expect(capturedStatus).toBe(OrderStatus.PartiallyAllocated);
    });

    it('should transition to ReadyToShip when fully allocated', async () => {
      const mockOrder = {
        id: 'order-123',
        status: OrderStatus.PartiallyAllocated,
        allocatedStraps: ['STRAP-001'],
        changeHistory: [],
        items: [
          {
            productType: 'Respiration',
            specifications: { size: 'M' },
            quantity: 2,
            allocatedQuantity: 1,
            workflowVersionMode: 'inherit',
            workflowVersionRequired: null,
          },
        ],
      };

      // Use camelCase field names (Prisma returns camelCase)
      const lockedStraps = [
        {
          uid: 'STRAP-002',
          status: 'Complete',
          orderId: null,
          size: 'M',
          workflowId: 'wf-123',
          workflowSnapshot: { productLine: 'Respiration' },
        },
      ];

      let capturedStatus: OrderStatus | undefined;

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const mockTx = {
          order: {
            findUnique: jest.fn().mockResolvedValue(mockOrder),
            update: jest.fn().mockImplementation((args: any) => {
              capturedStatus = args.data.status;
              return Promise.resolve({
                ...mockOrder,
                allocatedStraps: ['STRAP-001', 'STRAP-002'],
                status: args.data.status,
              });
            }),
          },
          strap: {
            updateMany: jest.fn(),
            findMany: jest.fn().mockResolvedValue(lockedStraps),
          },
        };
        return callback(mockTx);
      });

      await allocationService.allocateStraps(
        'order-123',
        ['STRAP-002'],
        0,
        'user-123',
        'Test User'
      );

      expect(capturedStatus).toBe(OrderStatus.ReadyToShip);
    });
  });
});
