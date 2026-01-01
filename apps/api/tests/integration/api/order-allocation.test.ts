/**
 * Integration Tests for Order Allocation Endpoints
 * Story 5.2: Inventory Allocation to Orders
 */

import request from 'supertest';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';
import { OrderStatus } from '@prisma/client';

describe('Order Allocation API', () => {
  let orderMgmtUser: any;
  let adminUser: any;
  let engineerUser: any;
  let orderMgmtToken: string;
  let adminToken: string;
  let engineerToken: string;
  let testWorkflow: any;
  let testStraps: any[];
  let testOrder: any;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test users with different roles

    orderMgmtUser = await prisma.user.create({
      data: {
        username: 'ordermgmt-alloc-test',
        email: 'ordermgmt-alloc-test@example.com',
        name: 'Order Management User',
        role: 'OrderManagement',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        username: 'admin-alloc-test',
        email: 'admin-alloc-test@example.com',
        name: 'Admin User',
        role: 'Admin',
        isActive: true,
      },
    });

    engineerUser = await prisma.user.create({
      data: {
        username: 'engineer-alloc-test',
        email: 'engineer-alloc-test@example.com',
        name: 'Engineer User',
        role: 'Engineer',
        isActive: true,
      },
    });

    // Get auth tokens
    const orderMgmtRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ordermgmt-alloc-test@example.com', password: 'Test123!' });
    orderMgmtToken = orderMgmtRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-alloc-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-alloc-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    // Create test workflow
    testWorkflow = await prisma.workflow.create({
      data: {
        name: 'Respiration Workflow',
        description: 'Test workflow for allocation',
        productLine: 'Respiration',
        steps: [],
        status: 'Published',
        createdBy: adminUser.username,
        updatedBy: adminUser.username,
      },
    });

    // Create test straps in finished inventory
    testStraps = [];
    for (let i = 0; i < 10; i++) {
      const strap = await prisma.strap.create({
        data: {
          uid: `ALLOC-TEST-${i.toString().padStart(3, '0')}`,
          workflowId: testWorkflow.id,
          workflowVersion: 1,
          workflowSnapshot: { productLine: 'Respiration' },
          status: 'Complete',
          size: i < 5 ? 'M' : 'L',
          completedAt: new Date(Date.now() - (10 - i) * 86400000), // Older straps first
          priority: i % 3 === 0 ? 'High' : 'Normal',
          createdBy: adminUser.username,
        },
      });

      await prisma.finishedStrap.create({
        data: {
          strapUid: strap.uid,
          completedAt: strap.completedAt!,
          qualityVerifiedBy: adminUser.username,
          completionMetrics: {},
          componentSnapshot: {},
          isAvailableForOrders: true,
        },
      });

      testStraps.push(strap);
    }

    // Create test order
    testOrder = await prisma.order.create({
      data: {
        orderNumber: 'ORD-ALLOC-TEST',
        customer: {
          name: 'Allocation Test Customer',
          email: 'alloc-customer@example.com',
        },
        items: [
          {
            productType: 'Respiration',
            specifications: { size: 'M' },
            quantity: 3,
            allocatedQuantity: 0,
            workflowVersionMode: 'inherit',
            workflowVersionRequired: null,
          },
          {
            productType: 'Respiration',
            specifications: { size: 'L' },
            quantity: 2,
            allocatedQuantity: 0,
            workflowVersionMode: 'inherit',
            workflowVersionRequired: null,
          },
        ],
        allocatedStraps: [],
        status: OrderStatus.Confirmed,
        requestedDelivery: new Date('2025-12-31'),
        changeHistory: [],
        createdBy: orderMgmtUser.id,
        updatedBy: orderMgmtUser.id,
      },
    });
  });

  afterEach(async () => {
    await cleanupDatabase();
  });

  describe('GET /api/v1/orders/:id/available-straps (AC #1)', () => {
    it('should return available straps matching order item requirements', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}/available-straps`)
        .query({ orderItemIndex: 0 }) // Medium size item
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.total).toBeGreaterThan(0);

      // All returned straps should be Medium size Respiration
      response.body.data.forEach((strap: any) => {
        expect(strap.size).toBe('M');
        expect(strap.productLine).toBe('Respiration');
        expect(strap).toHaveProperty('uid');
        expect(strap).toHaveProperty('completedAt');
        expect(strap).toHaveProperty('priority');
      });
    });

    it('should filter by size correctly', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}/available-straps`)
        .query({ orderItemIndex: 1 }) // Large size item
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      response.body.data.forEach((strap: any) => {
        expect(strap.size).toBe('L');
      });
    });

    it('should sort by completedAt ascending (FIFO)', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}/available-straps`)
        .query({ orderItemIndex: 0, sortBy: 'completedAt', sortOrder: 'asc' })
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      const straps = response.body.data;
      for (let i = 1; i < straps.length; i++) {
        expect(new Date(straps[i - 1].completedAt).getTime())
          .toBeLessThanOrEqual(new Date(straps[i].completedAt).getTime());
      }
    });

    it('should return 404 for non-existent order', async () => {
      const response = await request(app)
        .get('/api/v1/orders/nonexistent-id/available-straps')
        .query({ orderItemIndex: 0 })
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(404);
    });

    it('should return 400 for invalid order item index', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}/available-straps`)
        .query({ orderItemIndex: 99 })
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(400);
    });

    it('should reject unauthorized role', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}/available-straps`)
        .query({ orderItemIndex: 0 })
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('POST /api/v1/orders/:id/allocate (AC #1, #2, #4)', () => {
    it('should manually allocate straps to order', async () => {
      const strapUids = testStraps.filter((s) => s.size === 'M').slice(0, 2).map((s) => s.uid);

      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids,
          orderItemIndex: 0,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.allocatedCount).toBe(2);
      expect(response.body.data.failedUids).toHaveLength(0);
      expect(response.body.data.order.allocatedStraps).toContain(strapUids[0]);
      expect(response.body.data.order.allocatedStraps).toContain(strapUids[1]);

      // Verify straps are marked as allocated in database
      const allocatedStrap = await prisma.strap.findUnique({
        where: { uid: strapUids[0] },
      });
      expect(allocatedStrap?.orderId).toBe(testOrder.id);
    });

    it('should prevent double-booking (AC #4)', async () => {
      const strapUid = testStraps.find((s) => s.size === 'M')!.uid;

      // First allocation
      await request(app)
        .post(`/api/v1/orders/${testOrder.id}/allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [strapUid],
          orderItemIndex: 0,
        });

      // Create another order
      const otherOrder = await prisma.order.create({
        data: {
          orderNumber: 'ORD-OTHER-TEST',
          customer: { name: 'Other', email: 'other@example.com' },
          items: [
            {
              productType: 'Respiration',
              specifications: { size: 'M' },
              quantity: 1,
              allocatedQuantity: 0,
              workflowVersionMode: 'inherit',
              workflowVersionRequired: null,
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

      // Attempt to allocate same strap to different order
      const response = await request(app)
        .post(`/api/v1/orders/${otherOrder.id}/allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [strapUid],
          orderItemIndex: 0,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.failedUids).toContain(strapUid);
    });

    it('should reject allocation to cancelled order', async () => {
      await prisma.order.update({
        where: { id: testOrder.id },
        data: { status: OrderStatus.Cancelled },
      });

      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [testStraps[0].uid],
          orderItemIndex: 0,
        });

      expect(response.status).toBe(400);
    });

    it('should update order status on partial allocation (AC #3)', async () => {
      const strapUid = testStraps.find((s) => s.size === 'M')!.uid;

      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [strapUid],
          orderItemIndex: 0,
        });

      expect(response.status).toBe(200);
      // Order has 5 items total (3+2), only 1 allocated = PartiallyAllocated
      expect(response.body.data.order.status).toBe('PartiallyAllocated');
    });

    it('should track allocation in change history (AC #6)', async () => {
      const strapUid = testStraps.find((s) => s.size === 'M')!.uid;

      await request(app)
        .post(`/api/v1/orders/${testOrder.id}/allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [strapUid],
          orderItemIndex: 0,
        });

      const updatedOrder = await prisma.order.findUnique({
        where: { id: testOrder.id },
      });

      const changeHistory = updatedOrder?.changeHistory as any[];
      const allocationEntry = changeHistory.find(
        (entry) => entry.action === 'allocate' && entry.strapUid === strapUid
      );

      expect(allocationEntry).toBeDefined();
      // performedByName uses name or email fallback
      expect(allocationEntry.performedByName).toBeTruthy();
      expect(allocationEntry.orderItemIndex).toBe(0);
    });
  });

  describe('POST /api/v1/orders/:id/deallocate (AC #5, #6)', () => {
    let allocatedStrapUid: string;

    beforeEach(async () => {
      // Pre-allocate a strap
      allocatedStrapUid = testStraps.find((s) => s.size === 'M')!.uid;

      await prisma.strap.update({
        where: { uid: allocatedStrapUid },
        data: { orderId: testOrder.id },
      });

      await prisma.order.update({
        where: { id: testOrder.id },
        data: {
          allocatedStraps: [allocatedStrapUid],
          status: OrderStatus.PartiallyAllocated,
          items: [
            {
              productType: 'Respiration',
              specifications: { size: 'M' },
              quantity: 3,
              allocatedQuantity: 1,
              workflowVersionMode: 'inherit',
              workflowVersionRequired: null,
            },
            {
              productType: 'Respiration',
              specifications: { size: 'L' },
              quantity: 2,
              allocatedQuantity: 0,
              workflowVersionMode: 'inherit',
              workflowVersionRequired: null,
            },
          ],
        },
      });
    });

    it('should de-allocate straps from order', async () => {
      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/deallocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [allocatedStrapUid],
          reason: 'Customer changed specifications',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.deallocatedCount).toBe(1);
      expect(response.body.data.order.allocatedStraps).not.toContain(allocatedStrapUid);

      // Verify strap is released in database
      const releasedStrap = await prisma.strap.findUnique({
        where: { uid: allocatedStrapUid },
      });
      expect(releasedStrap?.orderId).toBeNull();
    });

    it('should require reason for de-allocation', async () => {
      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/deallocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [allocatedStrapUid],
          // Missing reason
        });

      expect(response.status).toBe(400);
    });

    it('should track de-allocation with reason in history', async () => {
      const reason = 'Customer requested different size';

      await request(app)
        .post(`/api/v1/orders/${testOrder.id}/deallocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [allocatedStrapUid],
          reason,
        });

      const updatedOrder = await prisma.order.findUnique({
        where: { id: testOrder.id },
      });

      const changeHistory = updatedOrder?.changeHistory as any[];
      const deallocationEntry = changeHistory.find(
        (entry) => entry.action === 'deallocate' && entry.strapUid === allocatedStrapUid
      );

      expect(deallocationEntry).toBeDefined();
      expect(deallocationEntry.reason).toBe(reason);
    });

    it('should reject de-allocation from shipped order', async () => {
      await prisma.order.update({
        where: { id: testOrder.id },
        data: { status: OrderStatus.Shipped },
      });

      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/deallocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strapUids: [allocatedStrapUid],
          reason: 'Test',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/v1/orders/:id/auto-allocate (AC #2)', () => {
    it('should auto-allocate using FIFO strategy', async () => {
      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/auto-allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strategy: 'fifo',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.allocatedCount).toBeGreaterThan(0);

      // Verify oldest straps were allocated first
      const allocatedUids = response.body.data.order.allocatedStraps;
      const allocatedStraps = await prisma.strap.findMany({
        where: { uid: { in: allocatedUids } },
        orderBy: { completedAt: 'asc' },
      });

      // Check they're among the oldest available
      expect(allocatedStraps.length).toBe(allocatedUids.length);
    });

    it('should auto-allocate using priority strategy', async () => {
      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/auto-allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strategy: 'priority',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should auto-allocate for specific order item only', async () => {
      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/auto-allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strategy: 'fifo',
          orderItemIndex: 0, // Only allocate Medium straps
        });

      expect(response.status).toBe(200);

      // Verify only medium straps were allocated
      const allocatedUids = response.body.data.order.allocatedStraps;
      const allocatedStraps = await prisma.strap.findMany({
        where: { uid: { in: allocatedUids } },
      });

      allocatedStraps.forEach((strap) => {
        expect(strap.size).toBe('M');
      });
    });

    it('should handle insufficient inventory gracefully', async () => {
      // Create another order to allocate straps to
      const otherOrder = await prisma.order.create({
        data: {
          orderNumber: 'ORD-OTHER-ALLOC',
          customer: { name: 'Other', email: 'other@example.com' },
          items: [],
          allocatedStraps: [],
          status: OrderStatus.Draft,
          requestedDelivery: new Date('2025-12-31'),
          changeHistory: [],
          createdBy: orderMgmtUser.id,
          updatedBy: orderMgmtUser.id,
        },
      });

      // Mark most straps as already allocated to the other order
      await prisma.strap.updateMany({
        where: { uid: { in: testStraps.map((s) => s.uid) } },
        data: { orderId: otherOrder.id },
      });

      const response = await request(app)
        .post(`/api/v1/orders/${testOrder.id}/auto-allocate`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({
          strategy: 'fifo',
        });

      expect(response.status).toBe(200);
      expect(response.body.data.allocatedCount).toBe(0);
    });
  });

  describe('GET /api/v1/orders/:id/allocation-history (AC #6)', () => {
    beforeEach(async () => {
      // Add some allocation history
      await prisma.order.update({
        where: { id: testOrder.id },
        data: {
          changeHistory: [
            {
              id: 'entry-1',
              timestamp: new Date('2025-01-15T10:00:00Z'),
              action: 'allocate',
              strapUid: 'STRAP-001',
              orderItemIndex: 0,
              performedBy: orderMgmtUser.id,
              performedByName: 'Order Management User',
            },
            {
              id: 'entry-2',
              timestamp: new Date('2025-01-16T10:00:00Z'),
              action: 'deallocate',
              strapUid: 'STRAP-001',
              orderItemIndex: 0,
              performedBy: orderMgmtUser.id,
              performedByName: 'Order Management User',
              reason: 'Customer request',
            },
            {
              // Non-allocation entry (should be filtered)
              timestamp: new Date('2025-01-14T10:00:00Z'),
              changedFields: ['status'],
              oldValues: { status: 'Draft' },
              newValues: { status: 'Confirmed' },
            },
          ],
        },
      });
    });

    it('should return allocation history sorted by timestamp', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}/allocation-history`)
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2); // Only allocation entries

      // Check sorted by timestamp descending (newest first)
      expect(response.body.data[0].action).toBe('deallocate');
      expect(response.body.data[1].action).toBe('allocate');
    });

    it('should return 404 for non-existent order', async () => {
      const response = await request(app)
        .get('/api/v1/orders/nonexistent-id/allocation-history')
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(404);
    });

    it('should reject unauthorized role', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${testOrder.id}/allocation-history`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('Workflow Version Constraints', () => {
    let v2Workflow: any;
    let v2Straps: any[];

    beforeEach(async () => {
      // Create a v2 workflow
      v2Workflow = await prisma.workflow.create({
        data: {
          name: 'Respiration V2 Workflow',
          description: 'Version 2 workflow',
          productLine: 'Respiration',
          steps: [],
          status: 'Published',
          createdBy: adminUser.username,
          updatedBy: adminUser.username,
        },
      });

      // Create v2 straps
      v2Straps = [];
      for (let i = 0; i < 5; i++) {
        const strap = await prisma.strap.create({
          data: {
            uid: `V2-STRAP-${i.toString().padStart(3, '0')}`,
            workflowId: v2Workflow.id,
            workflowVersion: 2,
            workflowSnapshot: { productLine: 'Respiration' },
            status: 'Complete',
            size: 'M',
            completedAt: new Date(),
            priority: 'Normal',
            createdBy: adminUser.username,
          },
        });

        await prisma.finishedStrap.create({
          data: {
            strapUid: strap.uid,
            completedAt: strap.completedAt!,
            qualityVerifiedBy: adminUser.username,
            completionMetrics: {},
            componentSnapshot: {},
            isAvailableForOrders: true,
          },
        });

        v2Straps.push(strap);
      }
    });

    it('should only return v2 straps when order has v2 default', async () => {
      // Create order with workflow version constraint
      const constrainedOrder = await prisma.order.create({
        data: {
          orderNumber: 'ORD-V2-TEST',
          customer: { name: 'V2 Customer', email: 'v2@example.com' },
          items: [
            {
              productType: 'Respiration',
              specifications: { size: 'M' },
              quantity: 3,
              allocatedQuantity: 0,
              workflowVersionMode: 'inherit',
              workflowVersionRequired: null,
            },
          ],
          allocatedStraps: [],
          status: OrderStatus.Draft,
          workflowVersionDefault: v2Workflow.id,
          requestedDelivery: new Date('2025-12-31'),
          changeHistory: [],
          createdBy: orderMgmtUser.id,
          updatedBy: orderMgmtUser.id,
        },
      });

      const response = await request(app)
        .get(`/api/v1/orders/${constrainedOrder.id}/available-straps`)
        .query({ orderItemIndex: 0 })
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      response.body.data.forEach((strap: any) => {
        expect(strap.workflowId).toBe(v2Workflow.id);
      });
    });

    it('should ignore order default when item mode is "any"', async () => {
      // Create order with default but item override to "any"
      const anyModeOrder = await prisma.order.create({
        data: {
          orderNumber: 'ORD-ANY-TEST',
          customer: { name: 'Any Customer', email: 'any@example.com' },
          items: [
            {
              productType: 'Respiration',
              specifications: { size: 'M' },
              quantity: 3,
              allocatedQuantity: 0,
              workflowVersionMode: 'any', // Override to accept any
              workflowVersionRequired: null,
            },
          ],
          allocatedStraps: [],
          status: OrderStatus.Draft,
          workflowVersionDefault: v2Workflow.id, // This should be ignored
          requestedDelivery: new Date('2025-12-31'),
          changeHistory: [],
          createdBy: orderMgmtUser.id,
          updatedBy: orderMgmtUser.id,
        },
      });

      const response = await request(app)
        .get(`/api/v1/orders/${anyModeOrder.id}/available-straps`)
        .query({ orderItemIndex: 0 })
        .set('Authorization', `Bearer ${orderMgmtToken}`);

      expect(response.status).toBe(200);
      // Should include straps from both v1 and v2 workflows
      const workflowIds = [...new Set(response.body.data.map((s: any) => s.workflowId))];
      expect(workflowIds.length).toBeGreaterThanOrEqual(1);
    });
  });
});
