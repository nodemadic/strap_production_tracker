/**
 * Unit Tests for OrderService
 * Story 5.1: Order Entry and Management
 */

import { OrderService } from '../../../src/services/order.service';
import { PrismaClient, OrderStatus } from '@prisma/client';
import { OrderItem, Customer } from '@shared/types';

// Mock Prisma Client
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    finishedStrap: {
      count: jest.fn(),
      updateMany: jest.fn(),
    },
    strap: {
      count: jest.fn(),
      updateMany: jest.fn(),
    },
    order: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn((callback: any) => callback({
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      strap: {
        updateMany: jest.fn(),
      },
    })),
  },
}));

describe('OrderService', () => {
  let orderService: OrderService;
  let mockPrisma: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma = require('../../../src/utils/prisma').prisma;
    orderService = new OrderService(mockPrisma as PrismaClient);
  });

  describe('checkOrderInventoryAvailability', () => {
    const testItems: OrderItem[] = [
      {
        productType: 'Standard Strap',
        specifications: { size: 'M' },
        quantity: 50,
        allocatedQuantity: 0,
      },
    ];

    it('should return available true when sufficient inventory exists', async () => {
      mockPrisma.finishedStrap.count.mockResolvedValue(100);
      mockPrisma.strap.count.mockResolvedValue(0);

      const result = await orderService.checkOrderInventoryAvailability(testItems);

      expect(result.available).toBe(true);
      expect(result.missingItems).toHaveLength(0);
      expect(result.estimatedLeadTime).toBeUndefined();
    });

    it('should return available false with missing items when insufficient inventory', async () => {
      mockPrisma.finishedStrap.count.mockResolvedValue(20);
      mockPrisma.strap.count.mockResolvedValue(10);

      const result = await orderService.checkOrderInventoryAvailability(testItems);

      expect(result.available).toBe(false);
      expect(result.missingItems).toHaveLength(1);
      expect(result.missingItems[0]).toEqual({
        productType: 'Standard Strap',
        requested: 50,
        available: 20,
        shortfall: 30,
      });
      expect(result.estimatedLeadTime).toBeDefined();
    });
  });

  describe('calculateLeadTime', () => {
    const testItems: OrderItem[] = [
      {
        productType: 'Standard Strap',
        specifications: {},
        quantity: 100,
        allocatedQuantity: 0,
      },
    ];

    it('should calculate lead time correctly with finished inventory', async () => {
      mockPrisma.finishedStrap.count.mockResolvedValue(50);
      mockPrisma.strap.count
        .mockResolvedValueOnce(30) // in-production
        .mockResolvedValueOnce(100); // recent completions

      const result = await orderService.calculateLeadTime(testItems);

      expect(result.productionTimeline.finishedInventory).toBe(50);
      expect(result.productionTimeline.inProduction).toBe(30);
      expect(result.productionTimeline.needsProduction).toBe(20); // 100 - 50 - 30
      expect(result.productionTimeline.estimatedProductionDays).toBeGreaterThan(0);
      expect(result.estimatedDeliveryDate).toBeInstanceOf(Date);
    });

    it('should handle zero production needs when inventory is sufficient', async () => {
      mockPrisma.finishedStrap.count.mockResolvedValue(100);
      mockPrisma.strap.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(50);

      const result = await orderService.calculateLeadTime(testItems);

      expect(result.productionTimeline.needsProduction).toBe(0);
      expect(result.productionTimeline.estimatedProductionDays).toBe(0);
    });
  });

  describe('generateOrderNumber', () => {
    it('should generate first order number for the year', async () => {
      mockPrisma.order.findFirst.mockResolvedValue(null);

      const orderNumber = await orderService.generateOrderNumber();

      const year = new Date().getFullYear();
      expect(orderNumber).toBe(`ORD-${year}-001`);
    });

    it('should increment order number based on latest order', async () => {
      const year = new Date().getFullYear();
      mockPrisma.order.findFirst.mockResolvedValue({
        orderNumber: `ORD-${year}-005`,
      });

      const orderNumber = await orderService.generateOrderNumber();

      expect(orderNumber).toBe(`ORD-${year}-006`);
    });

    it('should pad order number to 3 digits', async () => {
      const year = new Date().getFullYear();
      mockPrisma.order.findFirst.mockResolvedValue({
        orderNumber: `ORD-${year}-099`,
      });

      const orderNumber = await orderService.generateOrderNumber();

      expect(orderNumber).toBe(`ORD-${year}-100`);
    });
  });

  describe('createOrder', () => {
    const customer: Customer = {
      name: 'Test Customer',
      email: 'test@example.com',
      company: 'Test Corp',
    };

    const items: OrderItem[] = [
      {
        productType: 'Standard Strap',
        specifications: { size: 'M' },
        quantity: 50,
        allocatedQuantity: 0,
      },
    ];

    const requestedDelivery = new Date('2025-12-31');

    it('should create order with correct data', async () => {
      const year = new Date().getFullYear();
      mockPrisma.order.findFirst.mockResolvedValue(null);
      mockPrisma.finishedStrap.count.mockResolvedValue(100);
      mockPrisma.strap.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(50);

      const mockCreatedOrder = {
        id: 'order-123',
        orderNumber: `ORD-${year}-001`,
        customer,
        items,
        status: OrderStatus.Draft,
        requestedDelivery,
        estimatedDelivery: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.order.create.mockResolvedValue(mockCreatedOrder);

      const result = await orderService.createOrder(
        customer,
        items,
        requestedDelivery,
        'Test notes',
        'user-123'
      );

      expect(mockPrisma.order.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderNumber: `ORD-${year}-001`,
          customer,
          items,
          status: OrderStatus.Draft,
          requestedDelivery,
          notes: 'Test notes',
          createdBy: 'user-123',
          updatedBy: 'user-123',
        }),
      });
      expect(result).toEqual(mockCreatedOrder);
    });
  });

  describe('updateOrder', () => {
    const orderId = 'order-123';
    const userId = 'user-123';
    const userName = 'Test User';

    it('should update order and track changes in history', async () => {
      const existingOrder = {
        id: orderId,
        orderNumber: 'ORD-2025-001',
        customer: {
          name: 'Old Customer',
          email: 'old@example.com',
        },
        items: [],
        status: OrderStatus.Draft,
        requestedDelivery: new Date('2025-11-30'),
        estimatedDelivery: null,
        shippingInfo: null,
        changeHistory: [],
        notes: null,
      };

      const updates = {
        customer: {
          name: 'New Customer',
          email: 'new@example.com',
        },
        status: OrderStatus.Confirmed,
      };

      const mockTx = {
        order: {
          findUnique: jest.fn().mockResolvedValue(existingOrder),
          update: jest.fn().mockResolvedValue({
            ...existingOrder,
            ...updates,
            changeHistory: [
              {
                timestamp: expect.any(Date),
                userId,
                userName,
                changedFields: ['customer', 'status'],
                oldValues: {
                  customer: existingOrder.customer,
                  status: existingOrder.status,
                },
                newValues: updates,
              },
            ],
          }),
        },
      };

      mockPrisma.$transaction.mockImplementation((callback: any) => callback(mockTx));

      const result = await orderService.updateOrder(
        orderId,
        updates,
        userId,
        userName,
        'Status change'
      );

      expect(mockTx.order.findUnique).toHaveBeenCalledWith({
        where: { id: orderId },
      });
      expect(mockTx.order.update).toHaveBeenCalled();
    });

    it('should throw error if order not found', async () => {
      const mockTx = {
        order: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
      };

      mockPrisma.$transaction.mockImplementation((callback: any) => callback(mockTx));

      await expect(
        orderService.updateOrder(orderId, {}, userId, userName)
      ).rejects.toThrow('Order not found');
    });
  });

  describe('cancelOrder', () => {
    const orderId = 'order-123';
    const userId = 'user-123';
    const userName = 'Test User';
    const reason = 'Customer requested cancellation';

    it('should cancel order and release allocated straps', async () => {
      const order = {
        id: orderId,
        orderNumber: 'ORD-2025-001',
        status: OrderStatus.Confirmed,
        allocatedStraps: ['STRAP-001', 'STRAP-002'],
        changeHistory: [],
      };

      const mockTx = {
        order: {
          findUnique: jest.fn().mockResolvedValue(order),
          update: jest.fn().mockResolvedValue({
            ...order,
            status: OrderStatus.Cancelled,
            allocatedStraps: [],
          }),
        },
        strap: {
          updateMany: jest.fn(),
        },
        finishedStrap: {
          updateMany: jest.fn(),
        },
      };

      mockPrisma.$transaction.mockImplementation((callback: any) => callback(mockTx));

      await orderService.cancelOrder(orderId, reason, userId, userName);

      expect(mockTx.strap.updateMany).toHaveBeenCalledWith({
        where: {
          uid: {
            in: ['STRAP-001', 'STRAP-002'],
          },
        },
        data: {
          orderId: null,
        },
      });

      expect(mockTx.order.update).toHaveBeenCalledWith({
        where: { id: orderId },
        data: expect.objectContaining({
          status: OrderStatus.Cancelled,
          allocatedStraps: [],
        }),
      });
    });

    it('should throw error if order already cancelled', async () => {
      const mockTx = {
        order: {
          findUnique: jest.fn().mockResolvedValue({
            id: orderId,
            status: OrderStatus.Cancelled,
          }),
        },
      };

      mockPrisma.$transaction.mockImplementation((callback: any) => callback(mockTx));

      await expect(
        orderService.cancelOrder(orderId, reason, userId, userName)
      ).rejects.toThrow('Order is already cancelled');
    });
  });

  describe('getOrderById', () => {
    it('should return order with relations', async () => {
      const mockOrder = {
        id: 'order-123',
        orderNumber: 'ORD-2025-001',
        status: OrderStatus.Draft,
        creator: {
          id: 'user-123',
          name: 'Test User',
          email: 'test@example.com',
        },
        straps: [],
      };

      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      const result = await orderService.getOrderById('order-123');

      expect(result).toEqual(mockOrder);
      expect(mockPrisma.order.findUnique).toHaveBeenCalledWith({
        where: { id: 'order-123' },
        include: expect.objectContaining({
          creator: expect.any(Object),
          updater: expect.any(Object),
          straps: expect.any(Object),
        }),
      });
    });

    it('should return null if order not found', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      const result = await orderService.getOrderById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getOrders', () => {
    it('should return paginated orders with filters', async () => {
      const mockOrders = [
        {
          id: 'order-1',
          orderNumber: 'ORD-2025-001',
          status: OrderStatus.Draft,
        },
        {
          id: 'order-2',
          orderNumber: 'ORD-2025-002',
          status: OrderStatus.Confirmed,
        },
      ];

      mockPrisma.order.findMany.mockResolvedValue(mockOrders);
      mockPrisma.order.count.mockResolvedValue(2);

      const result = await orderService.getOrders({
        status: OrderStatus.Draft,
        page: 1,
        limit: 20,
      });

      expect(result.orders).toEqual(mockOrders);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 2,
        totalPages: 1,
      });
    });

    it('should filter by customer search', async () => {
      mockPrisma.order.findMany.mockResolvedValue([]);
      mockPrisma.order.count.mockResolvedValue(0);

      await orderService.getOrders({
        customer: 'Test Customer',
      });

      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.any(Array),
          }),
        })
      );
    });

    it('should filter by date range', async () => {
      const fromDate = new Date('2025-01-01');
      const toDate = new Date('2025-12-31');

      mockPrisma.order.findMany.mockResolvedValue([]);
      mockPrisma.order.count.mockResolvedValue(0);

      await orderService.getOrders({
        fromDate,
        toDate,
      });

      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            requestedDelivery: {
              gte: fromDate,
              lte: toDate,
            },
          }),
        })
      );
    });
  });
});
