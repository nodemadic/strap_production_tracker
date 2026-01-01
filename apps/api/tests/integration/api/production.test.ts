/**
 * Integration Tests for Production Endpoints
 * Story 4.5.2: Dashboard & Production Page Enhancements
 */

import request from 'supertest';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('Production API', () => {
  let engineerUser: any;
  let technicianUser: any;
  let engineerToken: string;
  let technicianToken: string;
  let testWorkflow1: any;
  let testWorkflow2: any;
  let completedStraps: any[];

  beforeAll(async () => {
    // Create test users (use upsert for idempotency)

    engineerUser = await prisma.user.upsert({
      username: 'engineer-production-test',
      where: { username: 'engineer-production-test' },
      update: {},
      create: {
        username: 'engineer-production-test',
        email: 'engineer-production-test@example.com',
        name: 'Engineer User',
        role: 'Engineer',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.upsert({
      username: 'technician-production-test',
      where: { username: 'technician-production-test' },
      update: {},
      create: {
        username: 'technician-production-test',
        email: 'technician-production-test@example.com',
        name: 'Technician User',
        role: 'Technician',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-production-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-production-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;
  });

  beforeEach(async () => {
    // Create test workflows with unique names to avoid constraint violations
    const timestamp = Date.now();
    testWorkflow1 = await prisma.workflow.create({
      data: {
        name: `Test Production Workflow 1 ${timestamp}`,
        version: 1,
        productLine: 'Respiration',
        description: 'Test workflow 1 for production metrics',
        status: 'Published',
        isActive: true,
        isDefault: false,
        createdBy: engineerUser.username,
        steps: [
          {
            id: 'step1',
            order: 0,
            name: 'Assembly',
            type: 'Action',
            requiredComponents: [],
            estimatedDuration: 30,
          },
          {
            id: 'step2',
            order: 1,
            name: 'Testing',
            type: 'QualityGate',
            requiredComponents: [],
            estimatedDuration: 15,
          },
        ],
      },
    });

    testWorkflow2 = await prisma.workflow.create({
      data: {
        name: `Test Production Workflow 2 ${timestamp}`,
        version: 1,
        productLine: 'Blast',
        description: 'Test workflow 2 for production metrics',
        status: 'Published',
        isActive: true,
        isDefault: false,
        createdBy: engineerUser.username,
        steps: [
          {
            id: 'step1',
            order: 0,
            name: 'Prep',
            type: 'Action',
            requiredComponents: [],
            estimatedDuration: 20,
          },
        ],
      },
    });

    // Create test straps in various states
    const strapsData = [
      // Planning bucket (Queued status) - Workflow 1
      {
        uid: 'PROD-TEST-QUEUED-001',
        workflowId: testWorkflow1.id,
        workflowVersion: testWorkflow1.version,
        workflowSnapshot: testWorkflow1,
        status: 'Queued',
        currentStepIndex: 0,
        createdBy: engineerUser.username,
      },
      {
        uid: 'PROD-TEST-QUEUED-002',
        workflowId: testWorkflow1.id,
        workflowVersion: testWorkflow1.version,
        workflowSnapshot: testWorkflow1,
        status: 'Queued',
        currentStepIndex: 0,
        createdBy: engineerUser.username,
      },
      // In-production (InProgress status) - Workflow 1
      {
        uid: 'PROD-TEST-INPROG-001',
        workflowId: testWorkflow1.id,
        workflowVersion: testWorkflow1.version,
        workflowSnapshot: testWorkflow1,
        status: 'InProgress',
        currentStepIndex: 1,
        startedAt: new Date(),
        createdBy: engineerUser.username,
      },
      {
        uid: 'PROD-TEST-INPROG-002',
        workflowId: testWorkflow1.id,
        workflowVersion: testWorkflow1.version,
        workflowSnapshot: testWorkflow1,
        status: 'InProgress',
        currentStepIndex: 1,
        startedAt: new Date(),
        createdBy: engineerUser.username,
      },
      {
        uid: 'PROD-TEST-INPROG-003',
        workflowId: testWorkflow1.id,
        workflowVersion: testWorkflow1.version,
        workflowSnapshot: testWorkflow1,
        status: 'InProgress',
        currentStepIndex: 1,
        startedAt: new Date(),
        createdBy: engineerUser.username,
      },
      // Blocked - Workflow 1
      {
        uid: 'PROD-TEST-BLOCKED-001',
        workflowId: testWorkflow1.id,
        workflowVersion: testWorkflow1.version,
        workflowSnapshot: testWorkflow1,
        status: 'Blocked',
        currentStepIndex: 1,
        startedAt: new Date(),
        createdBy: engineerUser.username,
      },
      // Workflow 2 - Planning
      {
        uid: 'PROD-TEST-QUEUED-003',
        workflowId: testWorkflow2.id,
        workflowVersion: testWorkflow2.version,
        workflowSnapshot: testWorkflow2,
        status: 'Queued',
        currentStepIndex: 0,
        createdBy: engineerUser.username,
      },
      // Completed straps for finished inventory
      {
        uid: 'PROD-TEST-COMPLETE-001',
        workflowId: testWorkflow1.id,
        workflowVersion: testWorkflow1.version,
        workflowSnapshot: testWorkflow1,
        status: 'Complete',
        currentStepIndex: 1,
        startedAt: new Date('2024-01-01'),
        completedAt: new Date('2024-01-02'),
        completedBy: engineerUser.username,
        createdBy: engineerUser.username,
        components: [
          { componentId: 'comp-123', quantity: 2, consumedAt: new Date() },
        ],
      },
      {
        uid: 'PROD-TEST-COMPLETE-002',
        workflowId: testWorkflow1.id,
        workflowVersion: testWorkflow1.version,
        workflowSnapshot: testWorkflow1,
        status: 'Complete',
        currentStepIndex: 1,
        startedAt: new Date('2024-01-03'),
        completedAt: new Date('2024-01-04'),
        completedBy: engineerUser.username,
        createdBy: engineerUser.username,
        components: [
          { componentId: 'comp-456', quantity: 1, consumedAt: new Date() },
        ],
      },
    ];

    completedStraps = [];
    for (const strapData of strapsData) {
      const strap = await prisma.strap.create({ data: strapData as any });

      // Create FinishedStrap entries for completed straps
      if (strapData.status === 'Complete') {
        await prisma.finishedStrap.upsert({
          where: { strapUid: strap.uid },
          update: {
            completedAt: strap.completedAt!,
            qualityVerifiedBy: engineerUser.username,
            completionMetrics: {
              totalDurationMs: 86400000,
              stepsCompleted: 2,
            },
            componentSnapshot: strap.components || [],
            isAvailableForOrders: true,
          },
          create: {
            strapUid: strap.uid,
            completedAt: strap.completedAt!,
            qualityVerifiedBy: engineerUser.username,
            completionMetrics: {
              totalDurationMs: 86400000,
              stepsCompleted: 2,
            },
            componentSnapshot: strap.components || [],
            isAvailableForOrders: true,
          },
        });
        completedStraps.push(strap);
      }
    }
  });

  afterEach(async () => {
    // Cleanup workflows and straps created in beforeEach
    // CRITICAL: Delete children before parents to avoid foreign key constraint violations

    // Step 1: Delete finishedStrap records (child of strap)
    await prisma.finishedStrap.deleteMany({
      where: {
        strap: {
          OR: [
            { workflowId: testWorkflow1?.id },
            { workflowId: testWorkflow2?.id },
          ],
        },
      },
    });

    // Step 2: Delete strap records (parent of finishedStrap, child of workflow)
    await prisma.strap.deleteMany({
      where: {
        OR: [
          { workflowId: testWorkflow1?.id },
          { workflowId: testWorkflow2?.id },
        ],
      },
    });

    // Step 3: Delete workflow records (parent of strap)
    if (testWorkflow1) await prisma.workflow.delete({ where: { id: testWorkflow1.id } }).catch(() => {});
    if (testWorkflow2) await prisma.workflow.delete({ where: { id: testWorkflow2.id } }).catch(() => {});
  });

  afterAll(async () => {
    // Cleanup users
    if (engineerUser) await prisma.user.delete({ where: { username: engineerUser.username } }).catch(() => {});
    if (technicianUser) await prisma.user.delete({ where: { username: technicianUser.username } }).catch(() => {});

    await prisma.$disconnect();
  });

  describe('GET /api/v1/production/metrics', () => {
    it('should return production metrics for all workflows', async () => {
      const response = await request(app)
        .get('/api/v1/production/metrics')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('metrics');
      expect(response.body).toHaveProperty('timestamp');
      expect(Array.isArray(response.body.metrics)).toBe(true);
      expect(response.body.metrics.length).toBeGreaterThanOrEqual(2);

      // Find workflow 1 metrics
      const workflow1Metrics = response.body.metrics.find(
        (m: any) => m.workflowId === testWorkflow1.id
      );
      expect(workflow1Metrics).toBeDefined();
      expect(workflow1Metrics.workflowName).toContain('Test Production Workflow 1');
      expect(workflow1Metrics.productLine).toBe('Respiration');
      expect(workflow1Metrics.planningBucketCount).toBe(2); // 2 Queued straps
      expect(workflow1Metrics.inProductionCount).toBe(4); // 3 InProgress + 1 Blocked

      // Find workflow 2 metrics
      const workflow2Metrics = response.body.metrics.find(
        (m: any) => m.workflowId === testWorkflow2.id
      );
      expect(workflow2Metrics).toBeDefined();
      expect(workflow2Metrics.planningBucketCount).toBe(1); // 1 Queued strap
      expect(workflow2Metrics.inProductionCount).toBe(0); // No active production
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/production/metrics')
        .expect(401);
    });

    it('should allow all authenticated user roles', async () => {
      const response = await request(app)
        .get('/api/v1/production/metrics')
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('metrics');
    });
  });

  describe('GET /api/v1/production/completed-inventory', () => {
    it('should return completed inventory with pagination', async () => {
      const response = await request(app)
        .get('/api/v1/production/completed-inventory')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('items');
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('page');
      expect(response.body).toHaveProperty('limit');
      expect(Array.isArray(response.body.items)).toBe(true);
      expect(response.body.total).toBe(2);
      expect(response.body.items.length).toBe(2);
    });

    it('should filter by product type', async () => {
      const response = await request(app)
        .get('/api/v1/production/completed-inventory')
        .query({ productType: 'Respiration' })
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.items.length).toBe(2);
      expect(response.body.items[0].productType).toBe('Respiration');
    });

    it('should filter by date range', async () => {
      const response = await request(app)
        .get('/api/v1/production/completed-inventory')
        .query({
          startDate: '2024-01-01',
          endDate: '2024-01-03',
        })
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.items.length).toBe(1);
      expect(response.body.items[0].uid).toBe('PROD-TEST-COMPLETE-001');
    });

    it('should search by UID', async () => {
      const response = await request(app)
        .get('/api/v1/production/completed-inventory')
        .query({ searchQuery: 'COMPLETE-002' })
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.items.length).toBe(1);
      expect(response.body.items[0].uid).toBe('PROD-TEST-COMPLETE-002');
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/v1/production/completed-inventory')
        .query({ page: 1, limit: 1 })
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.items.length).toBe(1);
      expect(response.body.total).toBe(2);
      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(1);
    });

    it('should include required fields in response', async () => {
      const response = await request(app)
        .get('/api/v1/production/completed-inventory')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      const item = response.body.items[0];
      expect(item).toHaveProperty('uid');
      expect(item).toHaveProperty('productType');
      expect(item).toHaveProperty('completedAt');
      expect(item).toHaveProperty('components');
      expect(item).toHaveProperty('workflowId');
      expect(item).toHaveProperty('workflowName');
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/production/completed-inventory')
        .expect(401);
    });

    it('should allow all authenticated user roles', async () => {
      const response = await request(app)
        .get('/api/v1/production/completed-inventory')
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('items');
    });
  });
});
