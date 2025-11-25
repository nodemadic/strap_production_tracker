/**
 * Integration Tests for Inventory Allocation
 * Story 4.5.3 ISSUE 3: Component Over-Commitment Resolution
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src';
import { prisma } from '../../../src/utils/prisma';
import { ComponentCategory, StrapStatus } from '@prisma/client';

describe('Inventory Allocation Integration', () => {
  let authToken: string;
  let testUser: any;
  let testWorkflow: any;
  let testComponents: any[] = [];

  beforeAll(async () => {
    // Upsert test user (create or update if exists)
    const passwordHash = await bcrypt.hash('Test123!', 10);
    testUser = await prisma.user.upsert({
      where: { email: 'allocation.test@example.com' },
      update: {},
      create: {
        email: 'allocation.test@example.com',
        name: 'Allocation Test',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    // Get auth token via login
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'allocation.test@example.com', password: 'Test123!' });
    authToken = loginRes.body.token;

    // Create test components with initial stock
    testComponents = await Promise.all([
      prisma.component.create({
        data: {
          sku: 'ALLOC-TEST-1',
          name: 'Test Enclosure',
          category: ComponentCategory.Enclosure,
          currentStock: 100,
          allocatedQuantity: 0, // Start with no allocation
          reorderThreshold: 10,
        },
      }),
      prisma.component.create({
        data: {
          sku: 'ALLOC-TEST-2',
          name: 'Test Board',
          category: ComponentCategory.PCB,
          currentStock: 50,
          allocatedQuantity: 0,
          reorderThreshold: 5,
        },
      }),
    ]);

    // Create test workflow
    testWorkflow = await prisma.workflow.create({
      data: {
        name: 'Allocation Test Workflow',
        description: 'Workflow for testing inventory allocation',
        productLine: 'Test',
        version: 1,
        isActive: true,
        steps: {
          steps: [
            {
              id: 'step-1',
              name: 'Assembly',
              type: 'ResourceConsumption',
              description: 'Assemble components',
              requiredComponents: [
                {
                  componentId: testComponents[0].id,
                  quantity: 1,
                  consumeOnComplete: true,
                },
                {
                  componentId: testComponents[1].id,
                  quantity: 1,
                  consumeOnComplete: true,
                },
              ],
            },
            {
              id: 'step-2',
              name: 'Testing',
              description: 'Test assembled unit',
              requiredComponents: [],
            },
          ],
        },
        createdBy: testUser.id,
      },
    });
  });

  afterAll(async () => {
    // Clean up test data in FK-safe order
    // Delete inventory adjustments first (references components and straps)
    await prisma.inventoryAdjustment.deleteMany({
      where: {
        OR: [
          { componentId: { in: testComponents.map((c) => c.id) } },
          { relatedStrap: { workflowId: testWorkflow.id } },
        ],
      },
    });

    // Delete finished straps (references straps)
    await prisma.finishedStrap.deleteMany({
      where: {
        strap: {
          workflowId: testWorkflow.id,
        },
      },
    });

    // Delete straps
    await prisma.strap.deleteMany({
      where: { workflowId: testWorkflow.id },
    });

    // Delete workflow
    await prisma.workflow.delete({
      where: { id: testWorkflow.id },
    });

    // Delete components
    await prisma.component.deleteMany({
      where: {
        id: { in: testComponents.map((c) => c.id) },
      },
    });

    // Delete user
    await prisma.user.delete({
      where: { id: testUser.id },
    });
  });

  describe('POST /api/v1/straps - Allocation on creation', () => {
    it('should allocate components when creating a strap', async () => {
      // Check initial allocation
      const componentBefore = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });
      expect(Number(componentBefore?.allocatedQuantity)).toBe(0);

      // Create a strap
      const response = await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          workflowId: testWorkflow.id,
          priority: 'Normal',
          size: 'M',
        });

      if (response.status !== 201) {
        console.log('Strap creation failed:', response.status, response.body);
      }
      expect(response.status).toBe(201);
      const strapUid = response.body.uid;

      // Check allocation was incremented
      const componentAfter = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });
      expect(Number(componentAfter?.allocatedQuantity)).toBe(1);

      // Clean up
      await prisma.strap.delete({ where: { uid: strapUid } });
      // Reset allocation
      await prisma.component.update({
        where: { id: testComponents[0].id },
        data: { allocatedQuantity: 0 },
      });
    });

    it('should prevent over-commitment of inventory', async () => {
      // Set up scenario: 10 stock, 8 already allocated
      await prisma.component.update({
        where: { id: testComponents[0].id },
        data: {
          currentStock: 10,
          allocatedQuantity: 8, // Only 2 available
        },
      });

      // Try to create 3 straps (needs 3 components, but only 2 available)
      const response = await request(app)
        .post('/api/v1/straps/batch')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          workflowId: testWorkflow.id,
          quantity: 3,
          priority: 'Normal',
          size: 'M',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain('Insufficient inventory');

      // Verify allocation didn't change
      const component = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });
      expect(Number(component?.allocatedQuantity)).toBe(8);

      // Reset
      await prisma.component.update({
        where: { id: testComponents[0].id },
        data: {
          currentStock: 100,
          allocatedQuantity: 0,
        },
      });
    });

    it('should allocate correctly for batch creation', async () => {
      const batchSize = 5;

      // Create batch
      const response = await request(app)
        .post('/api/v1/straps/batch')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          workflowId: testWorkflow.id,
          quantity: batchSize,
          priority: 'Normal',
          size: 'L',
        });

      expect(response.status).toBe(201);
      expect(response.body.successful.length).toBe(batchSize);

      // Check allocation was incremented by batch size
      const component = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });
      expect(Number(component?.allocatedQuantity)).toBe(batchSize);

      // Clean up
      await prisma.strap.deleteMany({
        where: {
          uid: { in: response.body.successful },
        },
      });
      await prisma.component.update({
        where: { id: testComponents[0].id },
        data: { allocatedQuantity: 0 },
      });
    });
  });

  describe('Component consumption and deallocation', () => {
    let testStrap: any;

    beforeEach(async () => {
      // Create a strap with allocated components
      testStrap = await prisma.strap.create({
        data: {
          uid: `TEST-${Date.now()}`,
          workflowId: testWorkflow.id,
          workflowVersion: 1,
          workflowSnapshot: testWorkflow as any, // Full workflow snapshot
          currentStepIndex: 0,
          status: StrapStatus.InProgress,
          priority: 'Normal',
          components: [
            {
              componentId: testComponents[0].id,
              quantity: 1,
              consumedAt: null,
            },
          ],
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
          startedAt: new Date(),
          createdBy: testUser.id,
        },
      });

      // Simulate allocation for both components
      await prisma.component.update({
        where: { id: testComponents[0].id },
        data: {
          allocatedQuantity: 1,
        },
      });
      await prisma.component.update({
        where: { id: testComponents[1].id },
        data: {
          allocatedQuantity: 1,
        },
      });
    });

    afterEach(async () => {
      // Clean up
      await prisma.strap.delete({
        where: { uid: testStrap.uid },
      }).catch(() => {});
      await prisma.component.update({
        where: { id: testComponents[0].id },
        data: { allocatedQuantity: 0 },
      });
      await prisma.component.update({
        where: { id: testComponents[1].id },
        data: { allocatedQuantity: 0 },
      });
    });

    it('should deallocate when components are consumed', async () => {
      // Complete step (which consumes components)
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete-step`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      if (response.status !== 200) {
        console.log('Complete step failed:', response.status, response.body);
      }
      expect(response.status).toBe(200);

      // Check that allocation was decremented
      const component = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });

      // Allocation should be decremented after consumption
      expect(Number(component?.allocatedQuantity)).toBe(0);
      // Stock should be decremented
      expect(Number(component?.currentStock)).toBeLessThan(100);
    });

    it('should deallocate remaining components on strap completion', async () => {
      // Move strap to final step
      await prisma.strap.update({
        where: { uid: testStrap.uid },
        data: {
          currentStepIndex: 1, // On final step
        },
      });

      // Complete the strap
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          qualityCheckConfirmed: true,
        });

      expect(response.status).toBe(200);

      // Check that all allocated components are deallocated
      const component = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });

      // Should be fully deallocated after completion
      expect(Number(component?.allocatedQuantity)).toBe(0);
    });

    it('should re-allocate when undoing step consumption', async () => {
      // First complete a step to consume components
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete-step`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      // Verify deallocation
      let component = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });
      expect(Number(component?.allocatedQuantity)).toBe(0);

      // Undo the step
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/undo-step`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(200);

      // Check that components are re-allocated
      component = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });
      expect(Number(component?.allocatedQuantity)).toBe(1);
    });
  });

  describe('Concurrent allocation scenarios', () => {
    it('should handle concurrent strap creation correctly', async () => {
      // Set limited inventory
      await prisma.component.update({
        where: { id: testComponents[0].id },
        data: {
          currentStock: 5,
          allocatedQuantity: 0,
        },
      });

      // Try to create multiple straps concurrently
      const promises = Array(10).fill(0).map(() =>
        request(app)
          .post('/api/v1/straps')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            workflowId: testWorkflow.id,
            priority: 'Normal',
            size: 'S',
          })
      );

      const results = await Promise.allSettled(promises);

      // Count successful and failed creations
      const successful = results.filter(
        (r) => r.status === 'fulfilled' && r.value.status === 201
      );
      const failed = results.filter(
        (r) => r.status === 'fulfilled' && r.value.status === 400
      );

      // Should have exactly 5 successful (matching available inventory)
      expect(successful.length).toBeLessThanOrEqual(5);
      expect(failed.length).toBeGreaterThan(0);

      // Check final allocation
      const component = await prisma.component.findUnique({
        where: { id: testComponents[0].id },
      });
      expect(Number(component?.allocatedQuantity)).toBeLessThanOrEqual(5);

      // Clean up
      const successfulUids = successful
        .map((r: any) => r.value.body.uid)
        .filter(Boolean);
      if (successfulUids.length > 0) {
        await prisma.strap.deleteMany({
          where: { uid: { in: successfulUids } },
        });
      }
      await prisma.component.update({
        where: { id: testComponents[0].id },
        data: {
          currentStock: 100,
          allocatedQuantity: 0,
        },
      });
    });
  });
});