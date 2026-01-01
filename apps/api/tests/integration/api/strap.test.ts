/**
 * Integration Tests for Strap/Kanban Endpoints
 * Story 4.1: Kanban Board Interface - Task 2
 * Story 4.2: Strap Creation and Initialization
 */

import request from 'supertest';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('Strap/Kanban API', () => {
  let engineerUser: any;
  let technicianUser: any;
  let adminUser: any;
  let orderMgmtUser: any;
  let engineerToken: string;
  let technicianToken: string;
  let adminToken: string;
  let orderMgmtToken: string;
  let testWorkflow: any;
  let testStraps: any[];

  beforeAll(async () => {
    // Create test users (use upsert for idempotency)

    engineerUser = await prisma.user.upsert({
      username: 'engineer-strap-test',
      where: { username: 'engineer-strap-test' },
      update: {},
      create: {
        username: 'engineer-strap-test',
        email: 'engineer-strap-test@example.com',
        name: 'Engineer User',
        role: 'Engineer',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.upsert({
      username: 'technician-strap-test',
      where: { username: 'technician-strap-test' },
      update: {},
      create: {
        username: 'technician-strap-test',
        email: 'technician-strap-test@example.com',
        name: 'Technician User',
        role: 'Technician',
        isActive: true,
      },
    });

    adminUser = await prisma.user.upsert({
      username: 'admin-strap-test',
      where: { username: 'admin-strap-test' },
      update: {},
      create: {
        username: 'admin-strap-test',
        email: 'admin-strap-test@example.com',
        name: 'Admin User',
        role: 'Admin',
        isActive: true,
      },
    });

    orderMgmtUser = await prisma.user.upsert({
      username: 'ordermgmt-strap-test',
      where: { username: 'ordermgmt-strap-test' },
      update: {},
      create: {
        username: 'ordermgmt-strap-test',
        email: 'ordermgmt-strap-test@example.com',
        name: 'Order Management User',
        role: 'OrderManagement',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-strap-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-strap-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-strap-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const orderMgmtRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'ordermgmt-strap-test@example.com', password: 'Test123!' });
    orderMgmtToken = orderMgmtRes.body.token;
  });

  beforeEach(async () => {
    // Create test workflow
    testWorkflow = await prisma.workflow.create({
      data: {
        name: 'Test Kanban Workflow',
        version: 1,
        productLine: 'Respiration',
        description: 'Test workflow for kanban',
        isActive: true,
        isDefault: false,
        createdBy: engineerUser.username,
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Assembly',
            type: 'Action',
            requiredComponents: [],
            estimatedDuration: 30,
          },
          {
            id: 'step-2',
            order: 1,
            name: 'Testing',
            type: 'QualityGate',
            requiredComponents: [],
            estimatedDuration: 15,
          },
          {
            id: 'step-3',
            order: 2,
            name: 'Packaging',
            type: 'Action',
            requiredComponents: [],
            estimatedDuration: 10,
          },
        ],
      },
    });

    // Create test straps
    testStraps = await Promise.all([
      prisma.strap.create({
        data: {
          uid: 'TEST-STRAP-001',
          workflowId: testWorkflow.id,
          workflowVersion: testWorkflow.version,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflow,
          components: [],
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
          createdBy: technicianUser.username,
        },
      }),
      prisma.strap.create({
        data: {
          uid: 'TEST-STRAP-002',
          workflowId: testWorkflow.id,
          workflowVersion: testWorkflow.version,
          currentStepIndex: 1,
          status: 'InProgress',
          priority: 'High',
          workflowSnapshot: testWorkflow,
          components: [],
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(Date.now() - 3600000),
              completedAt: new Date(Date.now() - 1800000),
              completedBy: technicianUser.username,
              notes: null,
            },
            {
              stepIndex: 1,
              startedAt: new Date(Date.now() - 1800000),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
          startedAt: new Date(Date.now() - 3600000),
          createdBy: technicianUser.username,
        },
      }),
      prisma.strap.create({
        data: {
          uid: 'TEST-STRAP-003',
          workflowId: testWorkflow.id,
          workflowVersion: testWorkflow.version,
          currentStepIndex: 0,
          status: 'Blocked',
          priority: 'Urgent',
          workflowSnapshot: testWorkflow,
          components: [],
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
          createdBy: technicianUser.username,
        },
      }),
    ]);
  });

  afterEach(async () => {
    // Cleanup workflows and straps created in beforeEach (FK-safe order)
    await prisma.strap.deleteMany({
      where: { workflowId: testWorkflow?.id },
    });
    if (testWorkflow) {
      await prisma.workflow.delete({ where: { id: testWorkflow.id } }).catch(() => {});
    }
    // Cleanup any test components and their dependencies (FK-safe order: children first)
    // 1. Delete inventory adjustments first (child records with ON DELETE RESTRICT)
    await prisma.inventoryAdjustment.deleteMany({
      where: {
        component: { sku: { startsWith: 'TEST-COMP-' } },
      },
    });
    // 2. Delete PCBs (child records)
    await prisma.pCB.deleteMany({
      where: {
        component: { sku: { startsWith: 'TEST-COMP-' } },
      },
    });
    // 3. Now safe to delete components (parent records)
    await prisma.component.deleteMany({
      where: {
        sku: { startsWith: 'TEST-COMP-' },
      },
    });
  });

  afterAll(async () => {
    // Cleanup users
    if (engineerUser) await prisma.user.delete({ where: { username: engineerUser.username } }).catch(() => {});
    if (technicianUser) await prisma.user.delete({ where: { username: technicianUser.username } }).catch(() => {});
    if (adminUser) await prisma.user.delete({ where: { username: adminUser.username } }).catch(() => {});
    if (orderMgmtUser) await prisma.user.delete({ where: { username: orderMgmtUser.username } }).catch(() => {});

    await prisma.$disconnect();
  });

  describe('GET /api/v1/straps/kanban/:workflowId', () => {
    it('should return kanban data for authenticated engineer', async () => {
      const response = await request(app)
        .get(`/api/v1/straps/kanban/${testWorkflow.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('workflowId', testWorkflow.id);
      expect(response.body).toHaveProperty('workflowName', 'Test Kanban Workflow');
      expect(response.body.columns).toHaveLength(3);

      // Step 0 should have 2 straps
      expect(response.body.columns[0].stepIndex).toBe(0);
      expect(response.body.columns[0].stepName).toBe('Assembly');
      expect(response.body.columns[0].strapCount).toBe(2);

      // Step 1 should have 1 strap
      expect(response.body.columns[1].stepIndex).toBe(1);
      expect(response.body.columns[1].stepName).toBe('Testing');
      expect(response.body.columns[1].strapCount).toBe(1);

      // Step 2 should have 0 straps
      expect(response.body.columns[2].stepIndex).toBe(2);
      expect(response.body.columns[2].strapCount).toBe(0);
    });

    it('should allow technician to view kanban', async () => {
      await request(app)
        .get(`/api/v1/straps/kanban/${testWorkflow.id}`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(200);
    });

    it('should allow order management to view kanban', async () => {
      await request(app)
        .get(`/api/v1/straps/kanban/${testWorkflow.id}`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .expect(200);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get(`/api/v1/straps/kanban/${testWorkflow.id}`)
        .query({ status: ['Blocked'] })
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      const totalStraps = response.body.columns.reduce(
        (sum: number, col: any) => sum + col.strapCount,
        0
      );
      expect(totalStraps).toBe(1);
    });

    it('should filter by priority', async () => {
      const response = await request(app)
        .get(`/api/v1/straps/kanban/${testWorkflow.id}`)
        .query({ priority: ['Urgent', 'High'] })
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      const totalStraps = response.body.columns.reduce(
        (sum: number, col: any) => sum + col.strapCount,
        0
      );
      expect(totalStraps).toBe(2);
    });

    it('should return 401 without authentication', async () => {
      await request(app).get(`/api/v1/straps/kanban/${testWorkflow.id}`).expect(401);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      await request(app)
        .get(`/api/v1/straps/kanban/${fakeId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });

    it('should return 400 for invalid workflow ID format', async () => {
      await request(app)
        .get('/api/v1/straps/kanban/invalid-id')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(400);
    });
  });

  describe('POST /api/v1/straps/:uid/move', () => {
    it('should allow technician to move strap to next step', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStraps[0].uid}/move`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ toStep: 1, notes: 'Assembly complete' })
        .expect(200);

      expect(response.body.strap.uid).toBe(testStraps[0].uid);
      expect(response.body.strap.currentStepIndex).toBe(1);
      expect(response.body.requiresPCB).toBe(false);

      // Verify in database
      const updatedStrap = await prisma.strap.findUnique({
        where: { uid: testStraps[0].uid },
      });
      expect(updatedStrap?.currentStepIndex).toBe(1);
    });

    it('should allow engineer to move strap', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStraps[0].uid}/move`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ toStep: 2 })
        .expect(200);
    });

    it('should allow admin to move strap', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStraps[0].uid}/move`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ toStep: 1 })
        .expect(200);
    });

    it('should deny order management from moving straps', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStraps[0].uid}/move`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({ toStep: 1 })
        .expect(403);
    });

    it('should return 400 for invalid step index', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStraps[0].uid}/move`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ toStep: 99 })
        .expect(400);
    });

    it('should return 400 for negative step index', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStraps[0].uid}/move`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ toStep: -1 })
        .expect(400);
    });

    it('should return 404 for non-existent strap', async () => {
      await request(app)
        .post('/api/v1/straps/INVALID-UID/move')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ toStep: 1 })
        .expect(404);
    });

    it('should return 401 without authentication', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStraps[0].uid}/move`)
        .send({ toStep: 1 })
        .expect(401);
    });

    it('should accept optional notes parameter', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStraps[0].uid}/move`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ toStep: 1, notes: 'Quality check passed' })
        .expect(200);

      expect(response.body.strap.currentStepIndex).toBe(1);
    });
  });

  // Story 4.2 Tests
  describe('POST /api/v1/straps - Story 4.2', () => {
    let testComponent: any;

    beforeEach(async () => {
      // Create test component for strap creation
      testComponent = await prisma.component.create({
        data: {
          sku: 'TEST-COMP-STRAP',
          name: 'Test Component for Strap',
          category: 'Other',
          currentStock: 100,
          reorderThreshold: 10,
          unitOfMeasure: 'pcs',
          unitCost: 5.0,
          isActive: true,
          createdBy: engineerUser.username,
        },
      });

      // Update workflow with component requirements
      await prisma.workflow.update({
        where: { id: testWorkflow.id },
        data: {
          steps: [
            {
              id: 'step-1',
              order: 0,
              name: 'Assembly',
              type: 'Action',
              requiredComponents: [
                {
                  componentId: testComponent.id,
                  quantity: 2,
                  consumeOnComplete: true,
                },
              ],
              estimatedDuration: 30,
            },
            {
              id: 'step-2',
              order: 1,
              name: 'Testing',
              type: 'QualityGate',
              requiredComponents: [],
              estimatedDuration: 15,
            },
          ],
        },
      });
    });

    afterEach(async () => {
      if (testComponent) {
        // Delete inventory adjustments first (FK constraint)
        await prisma.inventoryAdjustment.deleteMany({
          where: { componentId: testComponent.id },
        }).catch(() => {});
        // Now safe to delete component
        await prisma.component.delete({ where: { id: testComponent.id } }).catch(() => {});
      }
    });

    it('should create strap with valid workflow (AC #1,#2,#3,#6,#7)', async () => {
      const response = await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          workflowId: testWorkflow.id,
          priority: 'Normal',
          notes: 'Test strap creation',
        })
        .expect(201);

      expect(response.body).toMatchObject({
        workflowId: testWorkflow.id,
        priority: 'Normal',
        status: 'Queued',
        currentStepIndex: 0,
        productionNotes: 'Test strap creation',
      });

      const year = new Date().getFullYear();
      expect(response.body.uid).toMatch(new RegExp(`^STR-${year}-\\d{3}$`));
      expect(response.body.components).toHaveLength(1);
      expect(response.body.createdBy).toBe(engineerUser.username);
    });

    it('should generate unique UIDs (AC #2)', async () => {
      const res1 = await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ workflowId: testWorkflow.id })
        .expect(201);

      const res2 = await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ workflowId: testWorkflow.id })
        .expect(201);

      expect(res1.body.uid).not.toBe(res2.body.uid);
    });

    it('should reject inactive workflow (AC #1)', async () => {
      await prisma.workflow.update({
        where: { id: testWorkflow.id },
        data: { isActive: false },
      });

      await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ workflowId: testWorkflow.id })
        .expect(400);

      await prisma.workflow.update({
        where: { id: testWorkflow.id },
        data: { isActive: true },
      });
    });

    it('should reject insufficient inventory (AC #5)', async () => {
      await prisma.component.update({
        where: { id: testComponent.id },
        data: { currentStock: 0 },
      });

      await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ workflowId: testWorkflow.id })
        .expect(400);

      await prisma.component.update({
        where: { id: testComponent.id },
        data: { currentStock: 100 },
      });
    });

    it('should deny unauthorized roles', async () => {
      await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .send({ workflowId: testWorkflow.id })
        .expect(403);
    });

    // Story 4.5.3: Prototype Size System Tests
    it('should create strap with size field (Story 4.5.3 - AC #1,#2)', async () => {
      const response = await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          workflowId: testWorkflow.id,
          priority: 'Normal',
          size: 'M',
        })
        .expect(201);

      expect(response.body).toMatchObject({
        workflowId: testWorkflow.id,
        size: 'M',
        status: 'Queued',
      });

      // Verify in database
      const strap = await prisma.strap.findUnique({
        where: { uid: response.body.uid },
      });
      expect(strap?.size).toBe('M');
    });

    it('should accept all valid size values (Story 4.5.3 - AC #1)', async () => {
      const sizes = ['S', 'M', 'L', 'N/A'];

      for (const size of sizes) {
        const response = await request(app)
          .post('/api/v1/straps')
          .set('Authorization', `Bearer ${engineerToken}`)
          .send({
            workflowId: testWorkflow.id,
            size,
          })
          .expect(201);

        expect(response.body.size).toBe(size);
      }
    });

    it('should create strap without size field for backward compatibility (Story 4.5.3 - AC #3)', async () => {
      const response = await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          workflowId: testWorkflow.id,
        })
        .expect(201);

      expect(response.body.size).toBeNull();

      // Verify in database
      const strap = await prisma.strap.findUnique({
        where: { uid: response.body.uid },
      });
      expect(strap?.size).toBeNull();
    });

    it('should reject invalid size values (Story 4.5.3 - Validation)', async () => {
      await request(app)
        .post('/api/v1/straps')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          workflowId: testWorkflow.id,
          size: 'XL', // Invalid size
        })
        .expect(400);
    });
  });

  describe('POST /api/v1/straps/batch - Story 4.2', () => {
    let testComponent: any;

    beforeEach(async () => {
      testComponent = await prisma.component.create({
        data: {
          sku: 'TEST-COMP-BATCH',
          name: 'Test Component Batch',
          category: 'Other',
          currentStock: 200,
          reorderThreshold: 10,
          unitOfMeasure: 'pcs',
          unitCost: 5.0,
          isActive: true,
          createdBy: engineerUser.username,
        },
      });

      await prisma.workflow.update({
        where: { id: testWorkflow.id },
        data: {
          steps: [
            {
              id: 'step-1',
              order: 0,
              name: 'Assembly',
              type: 'Action',
              requiredComponents: [
                { componentId: testComponent.id, quantity: 2, consumeOnComplete: true },
              ],
              estimatedDuration: 30,
            },
          ],
        },
      });
    });

    afterEach(async () => {
      if (testComponent) {
        // Delete inventory adjustments first (FK constraint)
        await prisma.inventoryAdjustment.deleteMany({
          where: { componentId: testComponent.id },
        }).catch(() => {});
        // Now safe to delete component
        await prisma.component.delete({ where: { id: testComponent.id } }).catch(() => {});
      }
    });

    it('should create batch straps (AC #4,#5)', async () => {
      const response = await request(app)
        .post('/api/v1/straps/batch')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          workflowId: testWorkflow.id,
          quantity: 5,
          priority: 'High',
        })
        .expect(201);

      expect(response.body.totalCreated).toBe(5);
      expect(response.body.successful).toHaveLength(5);
    });

    it('should validate batch quantity limits', async () => {
      await request(app)
        .post('/api/v1/straps/batch')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ workflowId: testWorkflow.id, quantity: 101 })
        .expect(400);
    });

    // Story 4.5.3: Batch creation with size
    it('should create batch straps with size field (Story 4.5.3 - AC #2)', async () => {
      const response = await request(app)
        .post('/api/v1/straps/batch')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          workflowId: testWorkflow.id,
          quantity: 3,
          size: 'L',
        })
        .expect(201);

      expect(response.body.totalCreated).toBe(3);
      expect(response.body.successful).toHaveLength(3);

      // Verify all straps have the size field
      for (const uid of response.body.successful) {
        const strap = await prisma.strap.findUnique({
          where: { uid },
        });
        expect(strap?.size).toBe('L');
      }
    });
  });

  // Story 4.4 Tests - Task 18: Backend Integration Tests for Step Execution
  describe('POST /api/v1/straps/:uid/complete-step - Story 4.4', () => {
    let testComponent: any;
    let testStrap: any;
    let testWorkflowStep: any;

    beforeEach(async () => {
      // Create test component
      testComponent = await prisma.component.create({
        data: {
          sku: 'TEST-COMP-STEP',
          name: 'Test Component for Step',
          category: 'Other',
          currentStock: 50,
          reorderThreshold: 10,
          unitOfMeasure: 'pcs',
          unitCost: 5.0,
          isActive: true,
          createdBy: engineerUser.username,
        },
      });

      // Create workflow with resource consumption step
      testWorkflowStep = await prisma.workflow.create({
        data: {
          name: 'Test Step Execution Workflow',
          version: 1,
          productLine: 'Respiration',
          description: 'Test workflow for step execution',
          isActive: true,
          isDefault: false,
          createdBy: engineerUser.username,
          steps: [
            {
              id: 'step-1',
              order: 0,
              name: 'Assembly with Resources',
              type: 'Action',
              requiredComponents: [
                {
                  componentId: testComponent.id,
                  quantity: 5,
                  consumeOnComplete: true,
                },
              ],
              estimatedDuration: 60,
            },
            {
              id: 'step-2',
              order: 1,
              name: 'Final Testing',
              type: 'QualityGate',
              requiredComponents: [],
              estimatedDuration: 30,
            },
          ],
        },
      });

      // Create test strap at step 0
      testStrap = await prisma.strap.create({
        data: {
          uid: 'TEST-STEP-001',
          workflowId: testWorkflowStep.id,
          workflowVersion: testWorkflowStep.version,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflowStep,
          components: [],
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(Date.now() - 300000), // 5 minutes ago
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
          startedAt: new Date(Date.now() - 300000),
          createdBy: technicianUser.username,
        },
      });
    });

    afterEach(async () => {
      // Clean up in FK-safe order
      if (testStrap) {
        await prisma.strap.delete({ where: { uid: testStrap.uid } }).catch(() => {});
      }
      if (testWorkflowStep) {
        await prisma.workflow.delete({ where: { id: testWorkflowStep.id } }).catch(() => {});
      }
      if (testComponent) {
        // Delete inventory adjustments first (FK constraint)
        await prisma.inventoryAdjustment.deleteMany({
          where: { componentId: testComponent.id },
        }).catch(() => {});
        // Now safe to delete component
        await prisma.component.delete({ where: { id: testComponent.id } }).catch(() => {});
      }
    });

    it('should complete step successfully with resource consumption (AC #1, #2, #3)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete-step`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ notes: 'Assembly completed successfully' })
        .expect(200);

      expect(response.body.uid).toBe(testStrap.uid);
      expect(response.body.currentStepIndex).toBe(1);
      expect(response.body.stepHistory).toHaveLength(2);

      // Verify step history includes duration
      const completedStep = response.body.stepHistory[0];
      expect(completedStep.completedAt).not.toBeNull();
      expect(completedStep.completedBy).toBe(technicianUser.username);
      expect(completedStep.notes).toBe('Assembly completed successfully');
      expect(completedStep.duration).toBeGreaterThan(0);

      // Verify inventory was consumed
      const component = await prisma.component.findUnique({
        where: { id: testComponent.id },
      });
      expect(Number(component?.currentStock)).toBe(45); // 50 - 5
    });

    it('should fail when strap is blocked', async () => {
      await prisma.strap.update({
        where: { uid: testStrap.uid },
        data: { status: 'Blocked' },
      });

      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete-step`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({})
        .expect(409);
    });

    it('should mark strap as Complete on final step', async () => {
      // Move to final step first
      await prisma.strap.update({
        where: { uid: testStrap.uid },
        data: { currentStepIndex: 1 },
      });

      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete-step`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({})
        .expect(200);

      expect(response.body.status).toBe('Complete');
      expect(response.body.completedAt).not.toBeNull();
    });

    it('should fail with insufficient inventory', async () => {
      await prisma.component.update({
        where: { id: testComponent.id },
        data: { currentStock: 2 }, // Less than required 5
      });

      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete-step`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({})
        .expect(422);
    });

    it('should require authentication', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete-step`)
        .send({})
        .expect(401);
    });
  });

  describe('POST /api/v1/straps/:uid/block - Story 4.4', () => {
    let testStrap: any;

    beforeEach(async () => {
      testStrap = await prisma.strap.create({
        data: {
          uid: 'TEST-BLOCK-001',
          workflowId: testWorkflow.id,
          workflowVersion: testWorkflow.version,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflow,
          components: [],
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
          createdBy: technicianUser.username,
        },
      });
    });

    it('should block strap with reason (AC #4)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/block`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ reason: 'Missing tool for assembly' })
        .expect(200);

      expect(response.body.uid).toBe(testStrap.uid);
      expect(response.body.status).toBe('Blocked');
      expect(response.body.productionNotes).toContain('Missing tool for assembly');

      // Verify step history has block event
      const stepHistory = response.body.stepHistory;
      const blockEvent = stepHistory[stepHistory.length - 1];
      expect(blockEvent.blockReason).toBe('Missing tool for assembly');
    });

    it('should require authentication', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/block`)
        .send({ reason: 'Test reason' })
        .expect(401);
    });

    it('should validate reason is required', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/block`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({})
        .expect(400);
    });
  });

  describe('POST /api/v1/straps/:uid/unblock - Story 4.4', () => {
    let blockedStrap: any;

    beforeEach(async () => {
      blockedStrap = await prisma.strap.create({
        data: {
          uid: 'TEST-UNBLOCK-001',
          workflowId: testWorkflow.id,
          workflowVersion: testWorkflow.version,
          currentStepIndex: 0,
          status: 'Blocked',
          priority: 'Normal',
          workflowSnapshot: testWorkflow,
          components: [],
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(),
              completedAt: null,
              completedBy: null,
              notes: null,
              blockReason: 'Missing component',
            },
          ],
          startedAt: new Date(),
          createdBy: technicianUser.username,
          productionNotes: 'Blocked: Missing component',
        },
      });
    });

    it('should unblock strap with notes (AC #4)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${blockedStrap.uid}/unblock`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ notes: 'Component received, resuming work' })
        .expect(200);

      expect(response.body.uid).toBe(blockedStrap.uid);
      expect(response.body.status).toBe('InProgress');

      // Verify unblock event in step history
      const stepHistory = response.body.stepHistory;
      const unblockEvent = stepHistory[stepHistory.length - 1];
      expect(unblockEvent.notes).toContain('Component received');
    });

    it('should fail if strap is not blocked', async () => {
      await prisma.strap.update({
        where: { uid: blockedStrap.uid },
        data: { status: 'InProgress' },
      });

      await request(app)
        .post(`/api/v1/straps/${blockedStrap.uid}/unblock`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ notes: 'Test' })
        .expect(400);
    });

    it('should require authentication', async () => {
      await request(app)
        .post(`/api/v1/straps/${blockedStrap.uid}/unblock`)
        .send({ notes: 'Test' })
        .expect(401);
    });
  });

  describe('POST /api/v1/straps/:uid/skip-step - Story 4.4', () => {
    let testStrap: any;

    beforeEach(async () => {
      testStrap = await prisma.strap.create({
        data: {
          uid: 'TEST-SKIP-001',
          workflowId: testWorkflow.id,
          workflowVersion: testWorkflow.version,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflow,
          components: [],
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
          createdBy: technicianUser.username,
        },
      });
    });

    it('should allow engineer to skip step with reason (AC #5)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/skip-step`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ reason: 'Step not applicable for this unit' })
        .expect(200);

      expect(response.body.uid).toBe(testStrap.uid);
      expect(response.body.currentStepIndex).toBe(1);

      // Verify skip flag in step history
      const stepHistory = response.body.stepHistory;
      const skippedStep = stepHistory[0];
      expect(skippedStep.skipped).toBe(true);
      expect(skippedStep.notes).toContain('Step not applicable');
    });

    it('should allow admin to skip step', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/skip-step`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Administrative override' })
        .expect(200);
    });

    it('should deny technician from skipping step (AC #5)', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/skip-step`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ reason: 'Test' })
        .expect(403);
    });

    it('should validate reason is required', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/skip-step`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({})
        .expect(400);
    });

    it('should require authentication', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/skip-step`)
        .send({ reason: 'Test' })
        .expect(401);
    });
  });

  describe('POST /api/v1/straps/:uid/undo-step - Story 4.4', () => {
    let testComponent: any;
    let testStrap: any;
    let testWorkflowUndo: any;

    beforeEach(async () => {
      // Create test component
      testComponent = await prisma.component.create({
        data: {
          sku: 'TEST-COMP-UNDO',
          name: 'Test Component for Undo',
          category: 'Other',
          currentStock: 50,
          reorderThreshold: 10,
          unitOfMeasure: 'pcs',
          unitCost: 5.0,
          isActive: true,
          createdBy: engineerUser.username,
        },
      });

      // Create workflow
      testWorkflowUndo = await prisma.workflow.create({
        data: {
          name: 'Test Undo Workflow',
          version: 1,
          productLine: 'Respiration',
          description: 'Test workflow for undo',
          isActive: true,
          isDefault: false,
          createdBy: engineerUser.username,
          steps: [
            {
              id: 'step-1',
              order: 0,
              name: 'Assembly',
              type: 'Action',
              requiredComponents: [
                {
                  componentId: testComponent.id,
                  quantity: 3,
                  consumeOnComplete: true,
                },
              ],
              estimatedDuration: 60,
            },
            {
              id: 'step-2',
              order: 1,
              name: 'Testing',
              type: 'QualityGate',
              requiredComponents: [],
              estimatedDuration: 30,
            },
          ],
        },
      });

      // Create strap at step 1 (just completed step 0)
      testStrap = await prisma.strap.create({
        data: {
          uid: 'TEST-UNDO-001',
          workflowId: testWorkflowUndo.id,
          workflowVersion: testWorkflowUndo.version,
          currentStepIndex: 1,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflowUndo,
          components: [],
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(Date.now() - 600000), // 10 minutes ago
              completedAt: new Date(Date.now() - 300000), // 5 minutes ago (within 30 min window)
              completedBy: technicianUser.username,
              notes: 'Step completed',
              duration: 300000,
            },
            {
              stepIndex: 1,
              startedAt: new Date(Date.now() - 300000),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
          startedAt: new Date(Date.now() - 600000),
          createdBy: technicianUser.username,
        },
      });

      // Simulate inventory consumption
      await prisma.component.update({
        where: { id: testComponent.id },
        data: { currentStock: 47 }, // 50 - 3
      });

      await prisma.inventoryAdjustment.create({
        data: {
          componentId: testComponent.id,
          adjustmentType: 'Consumption',
          previousQuantity: 50,
          newQuantity: 47,
          quantityChange: -3,
          reason: 'Step 0 completion',
          relatedStrapId: testStrap.uid,
          performedBy: technicianUser.username,
          performedAt: new Date(Date.now() - 300000),
        },
      });
    });

    afterEach(async () => {
      // Clean up in FK-safe order
      if (testStrap) {
        await prisma.strap.delete({ where: { uid: testStrap.uid } }).catch(() => {});
      }
      if (testWorkflowUndo) {
        await prisma.workflow.delete({ where: { id: testWorkflowUndo.id } }).catch(() => {});
      }
      if (testComponent) {
        // Delete inventory adjustments first (FK constraint)
        await prisma.inventoryAdjustment.deleteMany({
          where: { componentId: testComponent.id },
        }).catch(() => {});
        // Now safe to delete component
        await prisma.component.delete({ where: { id: testComponent.id } }).catch(() => {});
      }
    });

    it('should undo step within time window with inventory reversal (AC #6)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/undo-step`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ reason: 'Incorrect assembly, need to redo' })
        .expect(200);

      expect(response.body.uid).toBe(testStrap.uid);
      expect(response.body.currentStepIndex).toBe(0);

      // Verify undo event in step history
      const stepHistory = response.body.stepHistory;
      expect(stepHistory[stepHistory.length - 1].notes).toContain('Incorrect assembly');

      // Verify inventory was restored
      const component = await prisma.component.findUnique({
        where: { id: testComponent.id },
      });
      expect(Number(component?.currentStock)).toBe(50); // 47 + 3 restored
    });

    it('should fail when outside time window (AC #6)', async () => {
      // Update step history to be 45 minutes ago (outside 30 min default window)
      await prisma.strap.update({
        where: { uid: testStrap.uid },
        data: {
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(Date.now() - 3000000), // 50 minutes ago
              completedAt: new Date(Date.now() - 2700000), // 45 minutes ago (outside window)
              completedBy: technicianUser.username,
              notes: 'Step completed',
              duration: 300000,
            },
            {
              stepIndex: 1,
              startedAt: new Date(Date.now() - 2700000),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
        },
      });

      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/undo-step`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ reason: 'Too late to undo' })
        .expect(422);
    });

    it('should require authentication', async () => {
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/undo-step`)
        .send({ reason: 'Test' })
        .expect(401);
    });

    it('should accept empty body with default reason', async () => {
      // reason is optional with default 'Undo step' per undoStepSchema
      // Reset testStrap to be undoable (within time window with a completed step)
      await prisma.strap.update({
        where: { uid: testStrap.uid },
        data: {
          currentStepIndex: 1,
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(Date.now() - 60000), // 1 minute ago
              completedAt: new Date(Date.now() - 30000), // 30 seconds ago (within window)
              completedBy: technicianUser.username,
              notes: 'Step completed',
              duration: 30000,
            },
            {
              stepIndex: 1,
              startedAt: new Date(Date.now() - 30000),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
        },
      });

      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/undo-step`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({}) // Empty body - reason should default to 'Undo step'
        .expect(200);

      expect(response.body.uid).toBe(testStrap.uid);
      expect(response.body.currentStepIndex).toBe(0);
    });
  });

  describe('WebSocket Event Broadcasting - Story 4.4', () => {
    let testStrap: any;

    beforeEach(async () => {
      testStrap = await prisma.strap.create({
        data: {
          uid: 'TEST-WS-001',
          workflowId: testWorkflow.id,
          workflowVersion: testWorkflow.version,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflow,
          components: [],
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
          createdBy: technicianUser.username,
        },
      });
    });

    it('should broadcast step completion event (AC #7)', async () => {
      // Note: Full WebSocket testing would require socket.io-client
      // This test verifies the endpoint succeeds (broadcasting is tested in unit tests)
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/complete-step`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({})
        .expect(200);

      expect(response.body).toBeDefined();
    });

    it('should broadcast block event (AC #7)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/block`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ reason: 'Test block' })
        .expect(200);

      expect(response.body.status).toBe('Blocked');
    });

    it('should broadcast skip event (AC #7)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/skip-step`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ reason: 'Test skip' })
        .expect(200);

      expect(response.body.currentStepIndex).toBe(1);
    });
  });

  // Story 5.6: Kanban Enhancements - GET /straps/:uid/components Tests
  describe('GET /api/v1/straps/:uid/components - Story 5.6', () => {
    let testComponent: any;
    let testStrap: any;
    let testWorkflowComp: any;
    let testPCB: any;

    beforeEach(async () => {
      // Create test component
      testComponent = await prisma.component.create({
        data: {
          sku: 'TEST-COMP-56',
          name: 'Test Component for Story 5.6',
          category: 'Other',
          currentStock: 100,
          reorderThreshold: 10,
          unitOfMeasure: 'pcs',
          unitCost: 5.0,
          isActive: true,
          createdBy: engineerUser.username,
        },
      });

      // Create workflow with component requirements
      testWorkflowComp = await prisma.workflow.create({
        data: {
          name: 'Test Component Workflow',
          version: 1,
          productLine: 'Respiration',
          description: 'Test workflow for component popup',
          isActive: true,
          isDefault: false,
          createdBy: engineerUser.username,
          steps: [
            {
              id: 'step-1',
              order: 0,
              name: 'Assembly Step',
              type: 'Action',
              requiredComponents: [
                {
                  componentId: testComponent.id,
                  quantity: 2,
                  consumeOnComplete: true,
                },
              ],
              estimatedDuration: 30,
            },
            {
              id: 'step-2',
              order: 1,
              name: 'Testing Step',
              type: 'QualityGate',
              requiredComponents: [],
              estimatedDuration: 15,
            },
          ],
        },
      });

      // Create PCB for the test (serialNumber is Char(6))
      testPCB = await prisma.pCB.create({
        data: {
          serialNumber: '560001',
          componentId: testComponent.id,
          status: 'InUse',
          firmwareVersion: '1.0.0',
          testStatus: 'Pass',
          testResults: {},
          history: [],
          createdBy: engineerUser.username,
        },
      });

      // Create test strap with consumed and pre-allocated components
      testStrap = await prisma.strap.create({
        data: {
          uid: 'TEST-COMP-56-001',
          workflowId: testWorkflowComp.id,
          workflowVersion: testWorkflowComp.version,
          currentStepIndex: 1,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflowComp,
          pcbId: testPCB.id,
          components: [
            {
              componentId: testComponent.id,
              quantity: 2,
              consumedAt: new Date(Date.now() - 3600000), // Consumed 1 hour ago
            },
          ],
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(Date.now() - 7200000),
              completedAt: new Date(Date.now() - 3600000),
              completedBy: technicianUser.username,
              notes: 'Assembly completed',
            },
            {
              stepIndex: 1,
              startedAt: new Date(Date.now() - 3600000),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
          startedAt: new Date(Date.now() - 7200000),
          createdBy: technicianUser.username,
        },
      });

      // Update PCB to reference strap
      await prisma.pCB.update({
        where: { id: testPCB.id },
        data: { currentStrapId: testStrap.uid },
      });
    });

    afterEach(async () => {
      // Cleanup in FK-safe order
      if (testPCB) {
        await prisma.pCB.update({
          where: { id: testPCB.id },
          data: { currentStrapId: null },
        }).catch(() => {});
      }
      if (testStrap) {
        await prisma.strap.delete({ where: { uid: testStrap.uid } }).catch(() => {});
      }
      if (testPCB) {
        await prisma.pCB.delete({ where: { id: testPCB.id } }).catch(() => {});
      }
      if (testWorkflowComp) {
        await prisma.workflow.delete({ where: { id: testWorkflowComp.id } }).catch(() => {});
      }
      if (testComponent) {
        await prisma.inventoryAdjustment.deleteMany({
          where: { componentId: testComponent.id },
        }).catch(() => {});
        await prisma.component.delete({ where: { id: testComponent.id } }).catch(() => {});
      }
    });

    it('should return component details for valid strap (AC #4)', async () => {
      const response = await request(app)
        .get(`/api/v1/straps/${testStrap.uid}/components`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(200);

      expect(response.body).toMatchObject({
        strapUid: testStrap.uid,
        workflowName: 'Test Component Workflow',
        currentStep: 'Testing Step',
      });

      // Verify consumed components
      expect(response.body.consumed).toHaveLength(1);
      expect(response.body.consumed[0]).toMatchObject({
        componentName: 'Test Component for Story 5.6',
        quantity: 2,
        stepName: 'Assembly Step',
      });
      expect(response.body.consumed[0].consumedAt).toBeDefined();

      // Verify PCB data
      expect(response.body.pcb).toBeDefined();
      expect(response.body.pcb.serialNumber).toBe('560001');
      expect(response.body.pcb.status).toBe('InUse');
    });

    it('should return 404 for non-existent strap', async () => {
      const response = await request(app)
        .get('/api/v1/straps/INVALID-UID-999/components')
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(404);

      expect(response.body.error.message).toContain('STRAP_NOT_FOUND');
    });

    it('should allow all roles to access (authorization test)', async () => {
      // Technician
      await request(app)
        .get(`/api/v1/straps/${testStrap.uid}/components`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(200);

      // Engineer
      await request(app)
        .get(`/api/v1/straps/${testStrap.uid}/components`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      // OrderManagement
      await request(app)
        .get(`/api/v1/straps/${testStrap.uid}/components`)
        .set('Authorization', `Bearer ${orderMgmtToken}`)
        .expect(200);

      // Admin
      await request(app)
        .get(`/api/v1/straps/${testStrap.uid}/components`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });

    it('should return 401 without authentication', async () => {
      await request(app)
        .get(`/api/v1/straps/${testStrap.uid}/components`)
        .expect(401);
    });

    it('should handle strap without PCB', async () => {
      // Create strap without PCB
      const strapNoPCB = await prisma.strap.create({
        data: {
          uid: 'TEST-NO-PCB-001',
          workflowId: testWorkflowComp.id,
          workflowVersion: testWorkflowComp.version,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflowComp,
          components: [],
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
          createdBy: technicianUser.username,
        },
      });

      try {
        const response = await request(app)
          .get(`/api/v1/straps/${strapNoPCB.uid}/components`)
          .set('Authorization', `Bearer ${technicianToken}`)
          .expect(200);

        expect(response.body.strapUid).toBe(strapNoPCB.uid);
        expect(response.body.pcb).toBeUndefined();
      } finally {
        await prisma.strap.delete({ where: { uid: strapNoPCB.uid } }).catch(() => {});
      }
    });

    it('should return pre-allocated components for straps at first step', async () => {
      // Create strap at step 0 with pre-allocated components (not consumed yet)
      const strapPreAlloc = await prisma.strap.create({
        data: {
          uid: 'TEST-PREALLOC-001',
          workflowId: testWorkflowComp.id,
          workflowVersion: testWorkflowComp.version,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          workflowSnapshot: testWorkflowComp,
          components: [
            {
              componentId: testComponent.id,
              quantity: 2,
              consumedAt: null, // Pre-allocated, not consumed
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
          createdBy: technicianUser.username,
        },
      });

      try {
        const response = await request(app)
          .get(`/api/v1/straps/${strapPreAlloc.uid}/components`)
          .set('Authorization', `Bearer ${technicianToken}`)
          .expect(200);

        expect(response.body.strapUid).toBe(strapPreAlloc.uid);
        expect(response.body.consumed).toHaveLength(0);
        expect(response.body.preAllocated).toHaveLength(1);
        expect(response.body.preAllocated[0]).toMatchObject({
          componentName: 'Test Component for Story 5.6',
          quantity: 2,
          stepName: 'Assembly Step',
        });
      } finally {
        await prisma.strap.delete({ where: { uid: strapPreAlloc.uid } }).catch(() => {});
      }
    });
  });
});
