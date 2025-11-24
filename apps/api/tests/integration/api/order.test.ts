/**
 * Integration Tests for Order Management Endpoints
 * Story 5.1: Order Entry and Management
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';
import { OrderStatus } from '@prisma/client';

describe('Order Management API', () => {
  let orderMgmtUser: any;
  let adminUser: any;
  let engineerUser: any;
  let orderMgmtToken: string;
  let adminToken: string;
  let engineerToken: string;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test users with different roles
    const passwordHash = await bcrypt.hash('Test123!', 10);

    orderMgmtUser = await prisma.user.create({
      data: {
        email: 'ordermgmt-test@example.com',
        name: 'Order Management User',
        passwordHash,
        role: 'OrderManagement',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-order-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    engineerUser = await prisma.user.create({
      data: {
        email: 'engineer-order-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    // Get auth tokens
    const orderMgmtRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ordermgmt-test@example.com', password: 'Test123!' });
    orderMgmtToken = orderMgmtRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-order-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-order-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    // Create some test finished inventory
    const workflow = await prisma.workflow.create({
      data: {
        name: 'Test Workflow',
        description: 'Test',
        productLine: 'Standard',
        steps: [],
        status: 'Published',
        createdBy: adminUser.id,
        updatedBy: adminUser.id,
      },
    });

    // Create test straps in finished inventory
    for (let i = 0; i < 10; i++) {
      const strap = await prisma.strap.create({
        data: {
          uid: `TEST-STRAP-${i.toString().padStart(3, '0')}`,
          workflowId: workflow.id,
          workflowVersion: 1,
          workflowSnapshot: {},
          completedAt: new Date(),
          createdBy: adminUser.id,
        },
      });

      await prisma.finishedStrap.create({
        data: {
          strapUid: strap.uid,
          completedAt: new Date(),
          qualityVerifiedBy: adminUser.id,
          completionMetrics: {},
          componentSnapshot: {},
        },
      });
    }
  });

  afterEach(async () => {
    // Cleanup after each test
    await cleanupDatabase();
  });

  describe('POST /api/v1/orders - Create Order (AC #1)', () => {
    const validOrderData = {
      customer: {
        name: 'Test Customer',
        email: 'customer@example.com',
        company: 'Test Corp',
      },
      items: [
        {
          productType: 'Standard Strap',
          specifications: { size: 'M' },
          quantity: 5,
          allocatedQuantity: 0,
        },
      ],
      requestedDelivery: new Date('2025-12-31').toISOString(),
      notes: 'Test order notes',
    };

    it('should create order with OrderManagement role', async () => {
      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send(validOrderData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('orderNumber');
      expect(response.body.data.orderNumber).toMatch(/^ORD-\d{4}-\d{3}$/);
      expect(response.body.data.status).toBe('Draft');
      expect(response.body.data.customer.name).toBe('Test Customer');
      expect(response.body.data.items).toHaveLength(1);
      expect(response.body.data).toHaveProperty('estimatedDelivery');
    });

    it('should create order with Admin role', async () => {
      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validOrderData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
    });

    it('should reject order creation with Engineer role (unauthorized)', async () => {
      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validOrderData);

      expect(response.status).toBe(403);
    });

    it('should reject order with invalid data', async () => {
      const invalidData = {
        customer: {
          name: '',
          email: 'invalid-email',
        },
        items: [],
        requestedDelivery: 'invalid-date',
      };

      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send(invalidData);

      expect(response.status).toBe(400);
    });

    it('should reject order with past delivery date', async () => {
      const pastDateOrder = {
        ...validOrderData,
        requestedDelivery: new Date('2020-01-01').toISOString(),
      };

      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send(pastDateOrder);

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/v1/orders/check-availability - Inventory Check (AC #3)', () => {
    it('should return availability status for order items', async () => {
      const response = await request(app)
        .post('/api/v1/orders/check-availability')
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          items: [
            {
              productType: 'Standard Strap',
              specifications: {},
              quantity: 5,
              allocatedQuantity: 0,
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('available');
      expect(response.body.data).toHaveProperty('missingItems');
    });

    it('should indicate insufficient inventory when quantity exceeds available', async () => {
      const response = await request(app)
        .post('/api/v1/orders/check-availability')
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          items: [
            {
              productType: 'Standard Strap',
              specifications: {},
              quantity: 1000, // More than available
              allocatedQuantity: 0,
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.data.available).toBe(false);
      expect(response.body.data.missingItems.length).toBeGreaterThan(0);
      expect(response.body.data).toHaveProperty('estimatedLeadTime');
    });
  });

  describe('POST /api/v1/orders/calculate-lead-time - Lead Time Calculation (AC #4)', () => {
    it('should calculate lead time for order items', async () => {
      const response = await request(app)
        .post('/api/v1/orders/calculate-lead-time')
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          items: [
            {
              productType: 'Standard Strap',
              specifications: {},
              quantity: 50,
              allocatedQuantity: 0,
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('estimatedDeliveryDate');
      expect(response.body.data).toHaveProperty('productionTimeline');
      expect(response.body.data.productionTimeline).toHaveProperty('finishedInventory');
      expect(response.body.data.productionTimeline).toHaveProperty('inProduction');
      expect(response.body.data.productionTimeline).toHaveProperty('needsProduction');
      expect(response.body.data.productionTimeline).toHaveProperty('estimatedProductionDays');
    });
  });

  describe('GET /api/v1/orders/:id - Get Order Details (AC #2, #5)', () => {
    let testOrder: any;

    beforeEach(async () => {
      testOrder = await prisma.order.create({
        data: {
          orderNumber: 'ORD-2025-TEST',
          customer: {
            name: 'Test Customer',
            email: 'test@example.com',
          },
          items: [
            {
              productType: 'Standard Strap',
              specifications: {},
              quantity: 5,
              allocatedQuantity: 0,
            },
          ],
          allocatedStraps: [],
          status: OrderStatus.Draft,
          requestedDelivery: new Date('2025-12-31'),
          estimatedDelivery: new Date('2025-12-15'),
          changeHistory: [],
          createdBy: orderMgmtUser.id,
          updatedBy: orderMgmtUser.id,
        },
      });
    });

    it('should return order details with change history', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(testOrder.id);
      expect(response.body.data.orderNumber).toBe('ORD-2025-TEST');
      expect(response.body.data).toHaveProperty('creator');
      expect(response.body.data).toHaveProperty('straps');
    });

    it('should return 404 for non-existent order', async () => {
      const response = await request(app)
        .get('/api/v1/orders/nonexistent-id')
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('PUT /api/v1/orders/:id - Update Order (AC #5)', () => {
    let testOrder: any;

    beforeEach(async () => {
      testOrder = await prisma.order.create({
        data: {
          orderNumber: 'ORD-2025-UPDATE',
          customer: {
            name: 'Original Customer',
            email: 'original@example.com',
          },
          items: [
            {
              productType: 'Standard Strap',
              specifications: {},
              quantity: 5,
              allocatedQuantity: 0,
            },
          ],
          allocatedStraps: [],
          status: OrderStatus.Draft,
          requestedDelivery: new Date('2025-12-31'),
          changeHistory: [],
          createdBy: orderMgmtUser.id,
          updatedBy: orderMgmtUser.id,
        },
      });
    });

    it('should update order and track changes in history', async () => {
      const updates = {
        customer: {
          name: 'Updated Customer',
          email: 'updated@example.com',
          company: 'Updated Corp',
        },
        status: 'Confirmed',
      };

      const response = await request(app)
        .put(`/api/v1/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send(updates);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.customer.name).toBe('Updated Customer');
      expect(response.body.data.status).toBe('Confirmed');

      // Verify change history was created
      const updatedOrder = await prisma.order.findUnique({
        where: { id: testOrder.id },
      });
      expect(Array.isArray(updatedOrder?.changeHistory)).toBe(true);
      const history = updatedOrder?.changeHistory as any[];
      expect(history.length).toBeGreaterThan(0);
    });

    it('should return 404 for non-existent order', async () => {
      const response = await request(app)
        .put('/api/v1/orders/nonexistent-id')
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({ notes: 'Update test' });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/orders/:id - Cancel Order (AC #6)', () => {
    let testOrder: any;
    let allocatedStrap: any;

    beforeEach(async () => {
      // Create order with allocated strap
      const workflow = await prisma.workflow.findFirst({
        where: { name: 'Test Workflow' },
      });

      allocatedStrap = await prisma.strap.create({
        data: {
          uid: 'ALLOCATED-STRAP-001',
          workflowId: workflow!.id,
          workflowVersion: 1,
          workflowSnapshot: {},
          completedAt: new Date(),
          createdBy: adminUser.id,
        },
      });

      await prisma.finishedStrap.create({
        data: {
          strapUid: allocatedStrap.uid,
          completedAt: new Date(),
          qualityVerifiedBy: adminUser.id,
          completionMetrics: {},
          componentSnapshot: {},
        },
      });

      testOrder = await prisma.order.create({
        data: {
          orderNumber: 'ORD-2025-CANCEL',
          customer: {
            name: 'Cancel Test',
            email: 'cancel@example.com',
          },
          items: [
            {
              productType: 'Standard Strap',
              specifications: {},
              quantity: 1,
              allocatedQuantity: 1,
            },
          ],
          allocatedStraps: [allocatedStrap.uid],
          status: OrderStatus.Confirmed,
          requestedDelivery: new Date('2025-12-31'),
          changeHistory: [],
          createdBy: orderMgmtUser.id,
          updatedBy: orderMgmtUser.id,
        },
      });

      // Allocate the strap to the order
      await prisma.strap.update({
        where: { uid: allocatedStrap.uid },
        data: { orderId: testOrder.id },
      });
    });

    it('should cancel order and release allocated inventory', async () => {
      const response = await request(app)
        .delete(`/api/v1/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({ reason: 'Customer requested cancellation' });

      expect(response.status).toBe(204);

      // Verify order status changed to Cancelled
      const cancelledOrder = await prisma.order.findUnique({
        where: { id: testOrder.id },
      });
      expect(cancelledOrder?.status).toBe(OrderStatus.Cancelled);
      expect(cancelledOrder?.allocatedStraps).toHaveLength(0);

      // Verify strap was deallocated
      const deallocatedStrap = await prisma.strap.findUnique({
        where: { uid: allocatedStrap.uid },
      });
      expect(deallocatedStrap?.orderId).toBeNull();
    });

    it('should reject cancellation with missing reason', async () => {
      const response = await request(app)
        .delete(`/api/v1/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({});

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/v1/orders - List Orders with Filtering (AC #7)', () => {
    beforeEach(async () => {
      // Create multiple test orders
      await prisma.order.createMany({
        data: [
          {
            orderNumber: 'ORD-2025-LIST-1',
            customer: {
              name: 'Customer A',
              email: 'customera@example.com',
            },
            items: [],
            allocatedStraps: [],
            status: OrderStatus.Draft,
            requestedDelivery: new Date('2025-11-30'),
            changeHistory: [],
            createdBy: orderMgmtUser.id,
            updatedBy: orderMgmtUser.id,
          },
          {
            orderNumber: 'ORD-2025-LIST-2',
            customer: {
              name: 'Customer B',
              email: 'customerb@example.com',
            },
            items: [],
            allocatedStraps: [],
            status: OrderStatus.Confirmed,
            requestedDelivery: new Date('2025-12-15'),
            changeHistory: [],
            createdBy: orderMgmtUser.id,
            updatedBy: orderMgmtUser.id,
          },
          {
            orderNumber: 'ORD-2025-LIST-3',
            customer: {
              name: 'Customer C',
              email: 'customerc@example.com',
            },
            items: [],
            allocatedStraps: [],
            status: OrderStatus.Shipped,
            requestedDelivery: new Date('2025-12-31'),
            changeHistory: [],
            createdBy: orderMgmtUser.id,
            updatedBy: orderMgmtUser.id,
          },
        ],
      });
    });

    it('should list all orders without filters', async () => {
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(3);
      expect(response.body.pagination).toHaveProperty('total');
      expect(response.body.pagination).toHaveProperty('page');
      expect(response.body.pagination).toHaveProperty('limit');
    });

    it('should filter orders by status', async () => {
      const response = await request(app)
        .get('/api/v1/orders')
        .query({ status: 'Confirmed' })
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.every((order: any) => order.status === 'Confirmed')).toBe(true);
    });

    it('should filter orders by customer name', async () => {
      const response = await request(app)
        .get('/api/v1/orders')
        .query({ customer: 'Customer A' })
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('should paginate results', async () => {
      const response = await request(app)
        .get('/api/v1/orders')
        .query({ page: 1, limit: 2 })
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeLessThanOrEqual(2);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(2);
    });
  });
});
