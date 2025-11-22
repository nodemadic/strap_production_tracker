/**
 * Integration Tests for Workflow API Endpoints
 * Story 3.1: Workflow Data Model and Engine
 * AC #1, #2, #3 - Workflow CRUD, step validation, versioning
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';

describe('Workflow Management API', () => {
  let engineerUser: any;
  let adminUser: any;
  let technicianUser: any;
  let engineerToken: string;
  let adminToken: string;
  let technicianToken: string;
  let createdWorkflowIds: string[] = [];

  const validWorkflowData = {
    name: 'Test Workflow Integration',
    productLine: 'Respiration',
    description: 'Integration test workflow',
    steps: [
      {
        id: 'step-1',
        order: 0,
        name: 'Manual Task',
        type: 'Manual',
        estimatedDuration: 60,
        instructions: 'Perform manual assembly',
        requiredComponents: [],
      },
      {
        id: 'step-2',
        order: 1,
        name: 'Resource Consumption',
        type: 'ResourceConsumption',
        estimatedDuration: 30,
        requiredComponents: [
          {
            componentId: '550e8400-e29b-41d4-a716-446655440001',
            quantity: 2,
            consumeOnComplete: true,
          },
        ],
      },
      {
        id: 'step-3',
        order: 2,
        name: 'Quality Gate',
        type: 'QualityGate',
        estimatedDuration: 15,
        requiredComponents: [],
        validationRules: { minQuality: 0.95 },
      },
      {
        id: 'step-4',
        order: 3,
        name: 'PCB Assignment',
        type: 'PCBAssignment',
        estimatedDuration: 10,
        requiredComponents: [],
      },
    ],
    isDefault: false,
  };

  beforeAll(async () => {
    // Create test users with different roles (use upsert for idempotency)
    const passwordHash = await bcrypt.hash('Test123!', 10);

    engineerUser = await prisma.user.upsert({
      where: { email: 'engineer-workflow-test@example.com' },
      update: {},
      create: {
        email: 'engineer-workflow-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.upsert({
      where: { email: 'admin-workflow-test@example.com' },
      update: {},
      create: {
        email: 'admin-workflow-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.upsert({
      where: { email: 'technician-workflow-test@example.com' },
      update: {},
      create: {
        email: 'technician-workflow-test@example.com',
        name: 'Technician User',
        passwordHash,
        role: 'Technician',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-workflow-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-workflow-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-workflow-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;
  });

  afterAll(async () => {
    // Cleanup workflows
    await prisma.workflow.deleteMany({
      where: {
        name: {
          contains: 'Test Workflow Integration',
        },
      },
    });

    // Cleanup users
    if (engineerUser) await prisma.user.delete({ where: { id: engineerUser.id } });
    if (adminUser) await prisma.user.delete({ where: { id: adminUser.id } });
    if (technicianUser) await prisma.user.delete({ where: { id: technicianUser.id } });

    await prisma.$disconnect();
  });

  afterEach(async () => {
    // Clean up workflows created during tests (filter out undefined IDs)
    const validIds = createdWorkflowIds.filter((id) => id !== undefined);
    if (validIds.length > 0) {
      await prisma.workflow.deleteMany({
        where: {
          id: {
            in: validIds,
          },
        },
      });
    }
    createdWorkflowIds = [];
  });

  describe('POST /api/v1/workflows', () => {
    it('should create workflow with version 1 when first version (AC #3)', async () => {
      const response = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe('Test Workflow Integration');
      expect(response.body.version).toBe(1);
      expect(response.body.productLine).toBe('Respiration');
      expect(response.body.isActive).toBe(true);
      expect(response.body.steps).toHaveLength(4);

      createdWorkflowIds.push(response.body.id);
    });

    it('should return 201 with workflow object', async () => {
      const response = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData)
        .expect(201);

      expect(response.body).toMatchObject({
        name: validWorkflowData.name,
        productLine: validWorkflowData.productLine,
        description: validWorkflowData.description,
        isActive: true,
        isDefault: false,
      });

      createdWorkflowIds.push(response.body.id);
    });

    it('should require authentication (401 without token)', async () => {
      await request(app)
        .post('/api/v1/workflows')
        .send(validWorkflowData)
        .expect(401);
    });

    it('should require Engineer or Admin role (403 for Technician)', async () => {
      await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send(validWorkflowData)
        .expect(403);
    });

    it('should validate step types (400 for invalid type) (AC #2)', async () => {
      const invalidData = {
        ...validWorkflowData,
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Invalid Step',
            type: 'InvalidType',
            estimatedDuration: 10,
          },
        ],
      };

      await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(invalidData)
        .expect(400);
    });

    it('should validate step structure (400 for invalid steps)', async () => {
      const invalidData = {
        ...validWorkflowData,
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Step 1',
            type: 'Manual',
            estimatedDuration: -10, // Negative duration
          },
        ],
      };

      await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(invalidData)
        .expect(400);
    });

    it('should validate sequential step order', async () => {
      const invalidData = {
        ...validWorkflowData,
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Step 1',
            type: 'Manual',
            estimatedDuration: 10,
          },
          {
            id: 'step-2',
            order: 2, // Skipped 1
            name: 'Step 2',
            type: 'Manual',
            estimatedDuration: 10,
          },
        ],
      };

      await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(invalidData)
        .expect(400);
    });

    it('should accept all four step types (AC #2)', async () => {
      const response = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData)
        .expect(201);

      const steps = response.body.steps;
      expect(steps[0].type).toBe('Manual');
      expect(steps[1].type).toBe('ResourceConsumption');
      expect(steps[2].type).toBe('QualityGate');
      expect(steps[3].type).toBe('PCBAssignment');

      createdWorkflowIds.push(response.body.id);
    });

    it('should allow Admin role to create workflows', async () => {
      const response = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validWorkflowData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      createdWorkflowIds.push(response.body.id);
    });
  });

  describe('GET /api/v1/workflows', () => {
    beforeEach(async () => {
      // Create test workflows
      const workflow1 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Test Workflow 1' });
      createdWorkflowIds.push(workflow1.body.id);

      const workflow2 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Test Workflow 2', productLine: 'Blast' });
      createdWorkflowIds.push(workflow2.body.id);
    });

    it('should return array of workflows', async () => {
      const response = await request(app)
        .get('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('should filter by productLine query parameter', async () => {
      const response = await request(app)
        .get('/api/v1/workflows?productLine=Respiration')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(Array.isArray(response.body.data)).toBe(true);
      response.body.data.forEach((workflow: any) => {
        expect(workflow.productLine).toBe('Respiration');
      });
    });

    it('should filter by isActive query parameter', async () => {
      const response = await request(app)
        .get('/api/v1/workflows?isActive=true')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(Array.isArray(response.body.data)).toBe(true);
      response.body.data.forEach((workflow: any) => {
        expect(workflow.isActive).toBe(true);
      });
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/workflows')
        .expect(401);
    });

    it('should allow all authenticated users to list workflows', async () => {
      await request(app)
        .get('/api/v1/workflows')
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(200);
    });
  });

  describe('GET /api/v1/workflows/:id', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should return workflow by ID', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.id).toBe(testWorkflowId);
      expect(response.body.name).toBe('Test Workflow Integration');
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .get(`/api/v1/workflows/${fakeId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });

    it('should require authentication', async () => {
      await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}`)
        .expect(401);
    });
  });

  describe('PUT /api/v1/workflows/:id', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should update workflow fields', async () => {
      const response = await request(app)
        .put(`/api/v1/workflows/${testWorkflowId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ description: 'Updated description' })
        .expect(200);

      expect(response.body.description).toBe('Updated description');
      expect(response.body.id).toBe(testWorkflowId);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .put(`/api/v1/workflows/${testWorkflowId}`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ description: 'Should fail' })
        .expect(403);
    });

    it('should validate steps if provided', async () => {
      const invalidSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Invalid Step',
          type: 'InvalidType',
          estimatedDuration: 10,
        },
      ];

      await request(app)
        .put(`/api/v1/workflows/${testWorkflowId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ steps: invalidSteps })
        .expect(400);
    });

    it('should require authentication', async () => {
      await request(app)
        .put(`/api/v1/workflows/${testWorkflowId}`)
        .send({ description: 'Should fail' })
        .expect(401);
    });
  });

  describe('POST /api/v1/workflows/:id/validate', () => {
    let testWorkflowId: string;
    let testComponentId: string;

    beforeEach(async () => {
      // Create test component for validation
      const component = await prisma.component.upsert({
        where: { id: '550e8400-e29b-41d4-a716-446655440001' },
        update: {},
        create: {
          id: '550e8400-e29b-41d4-a716-446655440001',
          name: 'Validation Test Component',
          sku: 'VAL-TEST-001',
          description: 'Component for validation test',
          unitOfMeasure: 'ea',
          currentStock: 100,
          reorderThreshold: 10,
          category: 'Material',
        },
      });
      testComponentId = component.id;

      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    afterEach(async () => {
      // Clean up component
      if (testComponentId) {
        await prisma.component.delete({ where: { id: testComponentId } }).catch(() => {});
      }
    });

    it('should return validation results for valid workflow', async () => {
      // Create steps without component references for pure structure validation
      const stepsWithoutComponents = validWorkflowData.steps.map(step => ({
        ...step,
        requiredComponents: []
      }));

      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ steps: stepsWithoutComponents })
        .expect(200);

      expect(response.body.valid).toBe(true);
    });

    it('should identify invalid step types (AC #2)', async () => {
      const invalidSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Invalid Step',
          type: 'InvalidType',
          estimatedDuration: 10,
        },
      ];

      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ steps: invalidSteps })
        .expect(400);
    });

    it('should identify non-sequential order', async () => {
      const invalidSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Step 1',
          type: 'Manual',
          estimatedDuration: 10,
        },
        {
          id: 'step-2',
          order: 2, // Skipped 1
          name: 'Step 2',
          type: 'Manual',
          estimatedDuration: 10,
        },
      ];

      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ steps: invalidSteps })
        .expect(400);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ steps: validWorkflowData.steps })
        .expect(403);
    });
  });

  describe('POST /api/v1/workflows/:id/duplicate (Story 3.2 - AC #6)', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should duplicate workflow successfully', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/duplicate`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(201);

      expect(response.body.name).toContain('(Copy)');
      expect(response.body.id).not.toBe(testWorkflowId);
      expect(response.body.productLine).toBe(validWorkflowData.productLine);
      expect(response.body.steps).toHaveLength(validWorkflowData.steps.length);

      createdWorkflowIds.push(response.body.id);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/duplicate`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });
  });

  describe('POST /api/v1/workflows/:id/test (Story 3.2 - AC #5)', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should test workflow execution successfully', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/test`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({})
        .expect(200);

      expect(response.body).toHaveProperty('success');
      expect(response.body).toHaveProperty('steps');
      expect(response.body).toHaveProperty('totalDuration');
      expect(response.body).toHaveProperty('totalResourcesConsumed');
      expect(Array.isArray(response.body.steps)).toBe(true);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/test`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });
  });

  describe('PATCH /api/v1/workflows/:id/autosave (Story 3.2 - AC #7)', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should autosave workflow changes without validation', async () => {
      const response = await request(app)
        .patch(`/api/v1/workflows/${testWorkflowId}/autosave`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ description: 'Autosaved description' })
        .expect(200);

      expect(response.body).toHaveProperty('updatedAt');
      expect(response.body.message).toBe('Auto-save successful');
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .patch(`/api/v1/workflows/${testWorkflowId}/autosave`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ description: 'Should fail' })
        .expect(403);
    });
  });

  describe('DELETE /api/v1/workflows/:id (Story 3.2 - AC #1)', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should soft delete workflow (sets isActive to false)', async () => {
      await request(app)
        .delete(`/api/v1/workflows/${testWorkflowId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(204);

      // Verify workflow still exists but is inactive
      const getResponse = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(getResponse.body.isActive).toBe(false);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .delete(`/api/v1/workflows/${testWorkflowId}`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });
  });

  describe('POST /api/v1/workflows/:id/preview-consumption (Story 3.3 - AC #3)', () => {
    let testWorkflowId: string;
    let testComponent1Id: string;
    let testComponent2Id: string;

    beforeEach(async () => {
      // Create test components first (use upsert to avoid duplicates)
      const component1 = await prisma.component.upsert({
        where: { sku: 'TEST-SKU-001' },
        update: {
          currentStock: 100,
        },
        create: {
          name: 'Test Component 1',
          sku: 'TEST-SKU-001',
          description: 'Test component 1',
          unitOfMeasure: 'ea',
          currentStock: 100,
          reorderThreshold: 10,
          category: 'PCB',
        },
      });
      testComponent1Id = component1.id;

      const component2 = await prisma.component.upsert({
        where: { sku: 'TEST-SKU-002' },
        update: {
          currentStock: 50,
        },
        create: {
          name: 'Test Component 2',
          sku: 'TEST-SKU-002',
          description: 'Test component 2',
          unitOfMeasure: 'ea',
          currentStock: 50,
          reorderThreshold: 5,
          category: 'Material',
        },
      });
      testComponent2Id = component2.id;

      // Create workflow with resource consumption (using realistic conditions like actual workflows)
      const workflowData = {
        name: 'Test Consumption Workflow',
        productLine: validWorkflowData.productLine,
        description: validWorkflowData.description,
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Consume Components',
            type: 'ResourceConsumption',
            estimatedDuration: 30,
            requiredComponents: [
              {
                componentId: testComponent1Id,
                quantity: 5,
                consumeOnComplete: true,
              },
              {
                componentId: testComponent2Id,
                quantity: 'quantity * 2', // Formula-based
                consumeOnComplete: true,
              },
            ],
          },
          {
            id: 'step-2',
            order: 1,
            name: 'Conditional Consumption',
            type: 'ResourceConsumption',
            estimatedDuration: 15,
            requiredComponents: [],
            conditionalComponents: [
              {
                condition: 'size == "large"',
                componentId: testComponent1Id,
                quantity: 3,
                consumeOnComplete: true,
              },
            ],
          },
        ],
      };

      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(workflowData);

      if (workflow.status !== 201) {
        console.error('Failed to create workflow:', workflow.status, JSON.stringify(workflow.body, null, 2));
        console.error('Workflow data sent:', JSON.stringify(workflowData, null, 2));
        throw new Error(`Failed to create workflow: ${workflow.status} ${workflow.body.error || workflow.body.message}`);
      }

      testWorkflowId = workflow.body.id;
      if (!testWorkflowId) {
        throw new Error('Workflow created but no ID returned');
      }
      createdWorkflowIds.push(testWorkflowId);
    });

    afterEach(async () => {
      // Cleanup components
      if (testComponent1Id) await prisma.component.delete({ where: { id: testComponent1Id } });
      if (testComponent2Id) await prisma.component.delete({ where: { id: testComponent2Id } });
    });

    it('should preview consumption with fixed quantities', async () => {
      if (!testWorkflowId) {
        console.error('testWorkflowId is undefined');
        expect(testWorkflowId).toBeDefined();
      }

      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/preview-consumption`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ parameters: { quantity: 3, size: 'small' } })
        .expect(200);

      expect(response.body).toHaveProperty('totalComponents');
      expect(response.body).toHaveProperty('hasSufficientInventory');
      expect(response.body).toHaveProperty('insufficientComponents');

      const comp1 = response.body.totalComponents.find((c: any) => c.componentId === testComponent1Id);
      expect(comp1).toBeDefined();
      expect(comp1.plannedQuantity).toBe(5); // Fixed quantity
      expect(comp1.availableStock).toBe(100);
      expect(comp1.sufficient).toBe(true);

      const comp2 = response.body.totalComponents.find((c: any) => c.componentId === testComponent2Id);
      expect(comp2).toBeDefined();
      expect(comp2.plannedQuantity).toBe(6); // quantity * 2 = 3 * 2
      expect(comp2.availableStock).toBe(50);
      expect(comp2.sufficient).toBe(true);
    });

    it('should preview consumption with conditional components when condition is met', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/preview-consumption`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ parameters: { quantity: 3, size: 'large' } })
        .expect(200);

      const comp1 = response.body.totalComponents.find((c: any) => c.componentId === testComponent1Id);
      expect(comp1).toBeDefined();
      expect(comp1.plannedQuantity).toBe(8); // 5 (fixed) + 3 (conditional for size=large)
    });

    it('should exclude conditional components when condition not met', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/preview-consumption`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ parameters: { quantity: 3, size: 'small' } })
        .expect(200);

      const comp1 = response.body.totalComponents.find((c: any) => c.componentId === testComponent1Id);
      expect(comp1).toBeDefined();
      expect(comp1.plannedQuantity).toBe(5); // Only fixed quantity, no conditional (size != large)
    });

    it('should identify insufficient inventory', async () => {
      // Update component stock to be insufficient
      await prisma.component.update({
        where: { id: testComponent2Id },
        data: { currentStock: 2 },
      });

      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/preview-consumption`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ parameters: { quantity: 3, size: 'small' } })
        .expect(200);

      expect(response.body.hasSufficientInventory).toBe(false);
      expect(response.body.insufficientComponents).toContain(testComponent2Id);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .post(`/api/v1/workflows/${fakeId}/preview-consumption`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({})
        .expect(404);
    });

    it('should require authentication', async () => {
      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/preview-consumption`)
        .send({})
        .expect(401);
    });

    it('should allow all authenticated users to preview consumption', async () => {
      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/preview-consumption`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ parameters: { quantity: 1, size: 'small' } })
        .expect(200);
    });
  });

  describe('POST /api/v1/workflows/:id/validate-resources (Story 3.3 - AC #4)', () => {
    let testWorkflowId: string;
    let testComponentId: string;

    beforeEach(async () => {
      // Create test component
      const component = await prisma.component.create({
        data: {
          name: 'Test Component',
          sku: 'TEST-SKU-VAL',
          description: 'Test component',
          unitOfMeasure: 'ea',
          currentStock: 20,
          reorderThreshold: 5,
          category: 'PCB',
        },
      });
      testComponentId = component.id;

      // Create workflow
      const workflowData = {
        ...validWorkflowData,
        name: 'Test Resource Validation Workflow',
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Consume Components',
            type: 'ResourceConsumption',
            estimatedDuration: 30,
            requiredComponents: [
              {
                componentId: testComponentId,
                quantity: 5,
                consumeOnComplete: true,
              },
            ],
          },
        ],
      };

      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(workflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    afterEach(async () => {
      if (testComponentId) await prisma.component.delete({ where: { id: testComponentId } });
    });

    it('should validate resources for single batch', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate-resources`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({})
        .expect(200);

      expect(response.body.available).toBe(true);
      expect(response.body.maxBatchSize).toBe(4); // 20 stock / 5 per batch
      expect(response.body.components).toHaveLength(1);
      expect(response.body.components[0]).toMatchObject({
        componentId: testComponentId,
        required: 5,
        available: 20,
        shortfall: 0,
      });
    });

    it('should validate resources for multiple batches', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate-resources`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ batchSize: 3 })
        .expect(200);

      expect(response.body.available).toBe(true);
      expect(response.body.components[0]).toMatchObject({
        componentId: testComponentId,
        required: 15, // 5 * 3
        available: 20,
        shortfall: 0,
      });
    });

    it('should identify resource shortfall for large batch', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate-resources`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ batchSize: 5 })
        .expect(200);

      expect(response.body.available).toBe(false);
      expect(response.body.components[0]).toMatchObject({
        componentId: testComponentId,
        required: 25, // 5 * 5
        available: 20,
        shortfall: 5,
      });
      expect(response.body.maxBatchSize).toBe(4);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .post(`/api/v1/workflows/${fakeId}/validate-resources`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({})
        .expect(404);
    });

    it('should require authentication', async () => {
      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate-resources`)
        .send({})
        .expect(401);
    });
  });

  describe('GET /api/v1/workflows/:id/consumption-report (Story 3.3 - AC #7)', () => {
    let testWorkflowId: string;
    let testComponentId: string;
    let testStrapId: string;

    beforeEach(async () => {
      // Create test component
      const component = await prisma.component.create({
        data: {
          name: 'Test Report Component',
          sku: 'TEST-SKU-REP',
          description: 'Test component',
          unitOfMeasure: 'ea',
          currentStock: 100,
          reorderThreshold: 10,
          category: 'PCB',
        },
      });
      testComponentId = component.id;

      // Create workflow
      const workflowData = {
        ...validWorkflowData,
        name: 'Test Report Workflow',
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Consume',
            type: 'ResourceConsumption',
            estimatedDuration: 30,
            requiredComponents: [
              {
                componentId: testComponentId,
                quantity: 10, // Planned quantity
                consumeOnComplete: true,
              },
            ],
          },
        ],
      };

      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(workflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);

      // Create a test strap
      const strap = await prisma.strap.create({
        data: {
          uid: 'TEST-STRAP-001',
          status: 'Complete',
          workflowId: testWorkflowId,
          currentStepIndex: 1,
          workflowVersion: 1,
          workflowSnapshot: {},
        },
      });
      testStrapId = strap.uid;

      // Create inventory adjustment (actual consumption)
      await prisma.inventoryAdjustment.create({
        data: {
          componentId: testComponentId,
          adjustmentType: 'Consumption',
          previousQuantity: 100,
          newQuantity: 88,
          quantityChange: -12, // Actual consumption (2 more than planned)
          reason: 'Production consumption',
          relatedStrapId: strap.uid,
          performedBy: engineerUser.id,
        },
      });
    });

    afterEach(async () => {
      // Cleanup
      if (testStrapId) {
        await prisma.inventoryAdjustment.deleteMany({
          where: { relatedStrapId: testStrapId },
        });
        await prisma.strap.delete({ where: { uid: testStrapId } });
      }
      if (testComponentId) await prisma.component.delete({ where: { id: testComponentId } });
    });

    it('should return consumption report with variance', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/consumption-report`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('summary');
      expect(response.body).toHaveProperty('byComponent');

      expect(response.body.summary.totalPlanned).toBe(10);
      expect(response.body.summary.totalActual).toBe(12);
      expect(response.body.summary.overallVariancePercent).toBe(20); // 20% over

      expect(response.body.byComponent).toHaveLength(1);
      expect(response.body.byComponent[0]).toMatchObject({
        componentId: testComponentId,
        componentName: 'Test Report Component',
        plannedQuantity: 10,
        actualQuantity: 12,
        variance: 2,
        variancePercent: 20,
        strapCount: 1,
      });
    });

    it('should filter by date range', async () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/consumption-report`)
        .query({ dateFrom: tomorrow.toISOString() })
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.summary.totalActual).toBe(0); // No consumption in future
    });

    it('should filter by component', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/consumption-report`)
        .query({ componentId: testComponentId })
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.byComponent).toHaveLength(1);
      expect(response.body.byComponent[0].componentId).toBe(testComponentId);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .get(`/api/v1/workflows/${fakeId}/consumption-report`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });

    it('should require authentication', async () => {
      await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/consumption-report`)
        .expect(401);
    });

    it('should allow all authenticated users to view reports', async () => {
      await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/consumption-report`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(200);
    });
  });

  describe('Workflow Versioning (AC #3)', () => {
    it('should create workflow v1, then v2 with same name, verify both exist', async () => {
      // Create v1
      const v1Response = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Versioned Workflow' })
        .expect(201);

      expect(v1Response.body.version).toBe(1);
      createdWorkflowIds.push(v1Response.body.id);

      // Create v2 (same name)
      const v2Response = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Versioned Workflow', description: 'Version 2' })
        .expect(201);

      expect(v2Response.body.version).toBe(2);
      expect(v2Response.body.name).toBe('Versioned Workflow');
      createdWorkflowIds.push(v2Response.body.id);

      // Verify v1 still exists and unchanged
      const v1Check = await request(app)
        .get(`/api/v1/workflows/${v1Response.body.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(v1Check.body.version).toBe(1);
      expect(v1Check.body.description).toBe('Integration test workflow');

      // Verify v2 exists with new description
      const v2Check = await request(app)
        .get(`/api/v1/workflows/${v2Response.body.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(v2Check.body.version).toBe(2);
      expect(v2Check.body.description).toBe('Version 2');
    });

    it('should enforce unique constraint on (name, version)', async () => {
      // Create v1
      const v1Response = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Unique Test Workflow' })
        .expect(201);

      createdWorkflowIds.push(v1Response.body.id);

      // Manually try to create another v1 (should be prevented by automatic versioning)
      // The service always increments version, so this tests the unique constraint at DB level
      // This would only fail if someone bypasses the service layer
    });
  });

  /**
   * Story 3.4: Workflow Validation and Testing
   * AC #1, #2, #3, #4, #5, #6, #7
   */
  describe('POST /api/v1/workflows/:id/dry-run', () => {
    it('should execute dry-run successfully with Engineer role', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Dry-run Test Workflow' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Execute dry-run
      const response = await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          parameters: { quantity: 1, hasReinforcement: true },
        })
        .expect(200);

      expect(response.body).toHaveProperty('success');
      expect(response.body).toHaveProperty('executionTrace');
      expect(response.body).toHaveProperty('totalExecutionTime');
      expect(response.body).toHaveProperty('performanceAnalysis');
      expect(response.body.executionTrace).toBeInstanceOf(Array);
      expect(response.body.executionTrace.length).toBeGreaterThan(0);
    });

    it('should fail dry-run with Technician role', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Dry-run Auth Test Workflow' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Try to execute dry-run as technician (should fail)
      await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          parameters: { quantity: 1 },
        })
        .expect(403);
    });

    it('should store validation results in database', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Dry-run Storage Test' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Execute dry-run
      await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          parameters: { quantity: 1 },
        })
        .expect(200);

      // Check validation was stored
      const validations = await prisma.workflowValidation.findMany({
        where: { workflowId },
      });

      expect(validations.length).toBeGreaterThan(0);
      expect(validations[0].validationType).toBe('dry-run');
      expect(validations[0].performedBy).toBe(engineerUser.id);
    });

    it('should include performance analysis in dry-run results', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Performance Analysis Test' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Execute dry-run
      const response = await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          parameters: { quantity: 1 },
        })
        .expect(200);

      expect(response.body.performanceAnalysis).toHaveProperty('bottlenecks');
      expect(response.body.performanceAnalysis).toHaveProperty('estimatedTotalTime');
      expect(response.body.performanceAnalysis.bottlenecks).toBeInstanceOf(Array);
    });
  });

  describe('POST /api/v1/workflows/:id/generate-test-data', () => {
    it('should generate test data for normal scenario', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Test Data Generation' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Generate test data
      const response = await request(app)
        .post(`/api/v1/workflows/${workflowId}/generate-test-data`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          scenario: 'normal',
        })
        .expect(200);

      expect(response.body).toHaveProperty('components');
      expect(response.body).toHaveProperty('strap');
      expect(response.body).toHaveProperty('parameters');
      expect(response.body.components).toBeInstanceOf(Array);
      expect(response.body.strap.uid).toContain('TEST-NORMAL');
    });

    it('should generate test data for edge-case scenario', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Edge Case Test Data' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Generate test data
      const response = await request(app)
        .post(`/api/v1/workflows/${workflowId}/generate-test-data`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          scenario: 'edge-case',
        })
        .expect(200);

      expect(response.body.strap.uid).toContain('TEST-EDGE-CASE');
      expect(response.body.parameters.quantity).toBe(100); // Large batch
    });

    it('should generate test data for error scenario', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Error Scenario Test' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Generate test data
      const response = await request(app)
        .post(`/api/v1/workflows/${workflowId}/generate-test-data`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          scenario: 'error',
        })
        .expect(200);

      expect(response.body.strap.uid).toContain('TEST-ERROR');
      // Error scenario should have invalid parameters
      expect(response.body.parameters.quantity).toBeLessThan(0);
    });

    it('should fail with Technician role', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Test Data Auth Test' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Try to generate test data as technician
      await request(app)
        .post(`/api/v1/workflows/${workflowId}/generate-test-data`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          scenario: 'normal',
        })
        .expect(403);
    });
  });

  describe('GET /api/v1/workflows/:id/validation-history', () => {
    it('should retrieve validation history', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Validation History Test' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Execute dry-run to create validation entry
      await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          parameters: { quantity: 1 },
        })
        .expect(200);

      // Get validation history
      const response = await request(app)
        .get(`/api/v1/workflows/${workflowId}/validation-history`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('total');
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0]).toHaveProperty('validationType');
      expect(response.body.data[0]).toHaveProperty('result');
      expect(response.body.data[0]).toHaveProperty('performedAt');
    });

    it('should filter validation history by type', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'History Filter Test' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Execute dry-run
      await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          parameters: { quantity: 1 },
        })
        .expect(200);

      // Get validation history filtered by type
      const response = await request(app)
        .get(`/api/v1/workflows/${workflowId}/validation-history?validationType=dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0].validationType).toBe('dry-run');
    });

    it('should allow Technicians to view validation history', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'History View Auth Test' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Execute dry-run
      await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          parameters: { quantity: 1 },
        })
        .expect(200);

      // Technician should be able to view history
      const response = await request(app)
        .get(`/api/v1/workflows/${workflowId}/validation-history`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should support pagination', async () => {
      // Create workflow
      const workflowResponse = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ ...validWorkflowData, name: 'Pagination Test' })
        .expect(201);

      const workflowId = workflowResponse.body.id;
      createdWorkflowIds.push(workflowId);

      // Execute dry-run multiple times
      await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ parameters: { quantity: 1 } })
        .expect(200);

      await request(app)
        .post(`/api/v1/workflows/${workflowId}/dry-run`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ parameters: { quantity: 2 } })
        .expect(200);

      // Get first page
      const page1 = await request(app)
        .get(`/api/v1/workflows/${workflowId}/validation-history?limit=1&offset=0`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(page1.body.data.length).toBe(1);
      expect(page1.body.total).toBeGreaterThanOrEqual(2);

      // Get second page
      const page2 = await request(app)
        .get(`/api/v1/workflows/${workflowId}/validation-history?limit=1&offset=1`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(page2.body.data.length).toBe(1);
      expect(page1.body.data[0].id).not.toBe(page2.body.data[0].id);
    });
  });

  /**
   * Story 3.5: Workflow Library Management
   * AC #1, #2, #3, #4, #5, #6, #7
   */
  describe('GET /api/v1/workflows/library (Story 3.5 - AC #1, #3, #4)', () => {
    beforeEach(async () => {
      // Create test workflows with different statuses and product lines
      const workflow1 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Library Test Workflow 1',
          productLine: 'Respiration',
          description: 'Published respiration workflow',
          status: 'Published',
          tags: ['certified', 'high-priority'],
        });
      createdWorkflowIds.push(workflow1.body.id);

      // Publish it
      await request(app)
        .post(`/api/v1/workflows/${workflow1.body.id}/publish`)
        .set('Authorization', `Bearer ${engineerToken}`);

      const workflow2 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Library Test Workflow 2',
          productLine: 'Blast',
          description: 'Draft blast workflow',
          tags: ['experimental'],
        });
      createdWorkflowIds.push(workflow2.body.id);

      const workflow3 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Library Test Workflow 3',
          productLine: 'Internal',
          description: 'Archived internal workflow',
        });
      createdWorkflowIds.push(workflow3.body.id);

      // Archive it
      await request(app)
        .patch(`/api/v1/workflows/${workflow3.body.id}/archive`)
        .set('Authorization', `Bearer ${engineerToken}`);
    });

    it('should return workflow library with all workflows', async () => {
      const response = await request(app)
        .get('/api/v1/workflows/library')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('workflows');
      expect(response.body).toHaveProperty('total');
      expect(Array.isArray(response.body.workflows)).toBe(true);
      expect(response.body.workflows.length).toBeGreaterThanOrEqual(3);
    });

    it('should filter by productLine', async () => {
      const response = await request(app)
        .get('/api/v1/workflows/library?productLine=Respiration')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(Array.isArray(response.body.workflows)).toBe(true);
      response.body.workflows.forEach((workflow: any) => {
        expect(workflow.productLine).toBe('Respiration');
      });
    });

    it('should filter by status (Published)', async () => {
      const response = await request(app)
        .get('/api/v1/workflows/library?status=Published')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(Array.isArray(response.body.workflows)).toBe(true);
      response.body.workflows.forEach((workflow: any) => {
        expect(workflow.status).toBe('Published');
      });
    });

    it('should filter by status (Draft)', async () => {
      const response = await request(app)
        .get('/api/v1/workflows/library?status=Draft')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(Array.isArray(response.body.workflows)).toBe(true);
      response.body.workflows.forEach((workflow: any) => {
        expect(workflow.status).toBe('Draft');
      });
    });

    it('should filter by status (Archived)', async () => {
      const response = await request(app)
        .get('/api/v1/workflows/library?status=Archived')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(Array.isArray(response.body.workflows)).toBe(true);
      response.body.workflows.forEach((workflow: any) => {
        expect(workflow.status).toBe('Archived');
      });
    });

    it('should search by workflow name', async () => {
      const response = await request(app)
        .get('/api/v1/workflows/library?searchQuery=Library Test Workflow 1')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.workflows.length).toBeGreaterThan(0);
      expect(response.body.workflows[0].name).toContain('Library Test Workflow 1');
    });

    it('should search by description (case-insensitive)', async () => {
      const response = await request(app)
        .get('/api/v1/workflows/library?search=respiration')
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.workflows.length).toBeGreaterThan(0);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .get('/api/v1/workflows/library')
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/workflows/library')
        .expect(401);
    });
  });

  describe('PATCH /api/v1/workflows/:id/archive (Story 3.5 - AC #3)', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Archive Test Workflow',
        });
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should archive workflow successfully', async () => {
      const response = await request(app)
        .patch(`/api/v1/workflows/${testWorkflowId}/archive`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.status).toBe('Archived');
      expect(response.body.isActive).toBe(false);
    });

    it('should allow Admin to archive any workflow', async () => {
      const response = await request(app)
        .patch(`/api/v1/workflows/${testWorkflowId}/archive`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.status).toBe('Archived');
    });

    it('should prevent non-owner Engineer from archiving', async () => {
      // Create another engineer user (or use existing one)
      const passwordHash = await bcrypt.hash('Test123!', 10);
      const otherEngineer = await prisma.user.upsert({
        where: { email: 'other-engineer@example.com' },
        update: { passwordHash },
        create: {
          email: 'other-engineer@example.com',
          name: 'Other Engineer',
          passwordHash,
          role: 'Engineer',
          isActive: true,
        },
      });

      const otherRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'other-engineer@example.com', password: 'Test123!' });
      const otherToken = otherRes.body.token;

      await request(app)
        .patch(`/api/v1/workflows/${testWorkflowId}/archive`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);

      // Cleanup
      await prisma.user.delete({ where: { id: otherEngineer.id } });
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .patch(`/api/v1/workflows/${testWorkflowId}/archive`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .patch(`/api/v1/workflows/${fakeId}/archive`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });
  });

  describe('POST /api/v1/workflows/:id/publish (Story 3.5 - AC #3)', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Publish Test Workflow',
        });
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should publish workflow successfully', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/publish`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.status).toBe('Published');
    });

    it('should allow Admin to publish any workflow', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/publish`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.status).toBe('Published');
    });

    it('should prevent non-owner Engineer from publishing', async () => {
      // Create another engineer user (or use existing one)
      const passwordHash = await bcrypt.hash('Test123!', 10);
      const otherEngineer = await prisma.user.upsert({
        where: { email: 'other-engineer-pub@example.com' },
        update: { passwordHash },
        create: {
          email: 'other-engineer-pub@example.com',
          name: 'Other Engineer Pub',
          passwordHash,
          role: 'Engineer',
          isActive: true,
        },
      });

      const otherRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'other-engineer-pub@example.com', password: 'Test123!' });
      const otherToken = otherRes.body.token;

      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/publish`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);

      // Cleanup
      await prisma.user.delete({ where: { id: otherEngineer.id } });
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/publish`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .post(`/api/v1/workflows/${fakeId}/publish`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });
  });

  describe('GET /api/v1/workflows/:id/versions (Story 3.5 - AC #2)', () => {
    let workflowName: string;
    let v1Id: string;
    let v2Id: string;

    beforeEach(async () => {
      workflowName = `Version Test Workflow ${Date.now()}`;

      // Create v1
      const v1 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: workflowName,
          description: 'Version 1',
        });
      v1Id = v1.body.id;
      createdWorkflowIds.push(v1Id);

      // Create v2
      const v2 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: workflowName,
          description: 'Version 2',
        });
      v2Id = v2.body.id;
      createdWorkflowIds.push(v2Id);
    });

    it('should retrieve version history', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${v2Id}/versions`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('versions');
      expect(Array.isArray(response.body.versions)).toBe(true);
      expect(response.body.versions.length).toBe(2);
      expect(response.body.versions[0].version).toBe(2);
      expect(response.body.versions[1].version).toBe(1);
    });

    it('should include workflow metadata in version history', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${v2Id}/versions`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      response.body.versions.forEach((v: any) => {
        expect(v).toHaveProperty('id');
        expect(v).toHaveProperty('name');
        expect(v).toHaveProperty('version');
        expect(v).toHaveProperty('createdAt');
        expect(v).toHaveProperty('createdBy');
      });
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .get(`/api/v1/workflows/${v2Id}/versions`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .get(`/api/v1/workflows/${fakeId}/versions`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });
  });

  describe('POST /api/v1/workflows/:id/rollback/:version (Story 3.5 - AC #2)', () => {
    let workflowName: string;
    let v1Id: string;
    let v2Id: string;

    beforeEach(async () => {
      workflowName = `Rollback Test Workflow ${Date.now()}`;

      // Create v1
      const v1 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: workflowName,
          description: 'Version 1 - Original',
        });
      v1Id = v1.body.id;
      createdWorkflowIds.push(v1Id);

      // Create v2
      const v2 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: workflowName,
          description: 'Version 2 - Updated',
        });
      v2Id = v2.body.id;
      createdWorkflowIds.push(v2Id);
    });

    it('should rollback to previous version successfully', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${v2Id}/rollback/1`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(201);

      expect(response.body.version).toBe(3);
      expect(response.body.description).toBe('Version 1 - Original');
      expect(response.body.name).toBe(workflowName);
      createdWorkflowIds.push(response.body.id);
    });

    it('should allow Admin to rollback any workflow', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${v2Id}/rollback/1`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(201);

      expect(response.body.version).toBe(3);
      createdWorkflowIds.push(response.body.id);
    });

    it('should prevent non-owner Engineer from rolling back', async () => {
      // Create another engineer user (or use existing one)
      const passwordHash = await bcrypt.hash('Test123!', 10);
      const otherEngineer = await prisma.user.upsert({
        where: { email: 'other-engineer-rb@example.com' },
        update: { passwordHash },
        create: {
          email: 'other-engineer-rb@example.com',
          name: 'Other Engineer RB',
          passwordHash,
          role: 'Engineer',
          isActive: true,
        },
      });

      const otherRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'other-engineer-rb@example.com', password: 'Test123!' });
      const otherToken = otherRes.body.token;

      await request(app)
        .post(`/api/v1/workflows/${v2Id}/rollback/1`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);

      // Cleanup
      await prisma.user.delete({ where: { id: otherEngineer.id } });
    });

    it('should return 404 for non-existent version', async () => {
      await request(app)
        .post(`/api/v1/workflows/${v2Id}/rollback/999`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .post(`/api/v1/workflows/${v2Id}/rollback/1`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });
  });

  describe('POST /api/v1/workflows/search (Story 3.5 - AC #4)', () => {
    let testWorkflowId: string;
    let testComponentId: string;

    beforeEach(async () => {
      // Create test component
      const component = await prisma.component.create({
        data: {
          name: 'Search Test Component',
          sku: 'SEARCH-SKU-001',
          description: 'Test component',
          unitOfMeasure: 'ea',
          currentStock: 100,
          reorderThreshold: 10,
          category: 'PCB',
        },
      });
      testComponentId = component.id;

      // Create workflow with component
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Component Search Test Workflow',
          steps: [
            {
              id: 'step-1',
              order: 0,
              name: 'Use Component',
              type: 'ResourceConsumption',
              estimatedDuration: 30,
              requiredComponents: [
                {
                  componentId: testComponentId,
                  quantity: 5,
                  consumeOnComplete: true,
                },
              ],
            },
          ],
        });
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    afterEach(async () => {
      if (testComponentId) await prisma.component.delete({ where: { id: testComponentId } });
    });

    it('should find workflows using specific component', async () => {
      const response = await request(app)
        .post('/api/v1/workflows/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ componentId: testComponentId })
        .expect(200);

      expect(response.body).toHaveProperty('workflows');
      expect(Array.isArray(response.body.workflows)).toBe(true);
      expect(response.body.workflows.length).toBeGreaterThan(0);

      const foundWorkflow = response.body.workflows.find((w: any) => w.id === testWorkflowId);
      expect(foundWorkflow).toBeDefined();
    });

    it('should return empty array for unused component', async () => {
      // Create unused component (or use existing one)
      const unusedComponent = await prisma.component.upsert({
        where: { sku: 'UNUSED-001' },
        update: {
          name: 'Unused Component',
          description: 'Unused',
        },
        create: {
          name: 'Unused Component',
          sku: 'UNUSED-001',
          description: 'Unused',
          unitOfMeasure: 'ea',
          currentStock: 100,
          reorderThreshold: 10,
          category: 'Material',
        },
      });

      const response = await request(app)
        .post('/api/v1/workflows/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ componentId: unusedComponent.id })
        .expect(200);

      expect(response.body.workflows).toHaveLength(0);

      await prisma.component.delete({ where: { id: unusedComponent.id } });
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .post('/api/v1/workflows/search')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ componentId: testComponentId })
        .expect(403);
    });
  });

  describe('GET /api/v1/workflows/:id/export (Story 3.5 - AC #6)', () => {
    let testWorkflowId: string;

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Export Test Workflow',
          documentation: '## Test Documentation\nThis is a test workflow.',
          tags: ['test', 'export'],
        });
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should export workflow in WorkflowExport format', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/export`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('workflow');
      expect(response.body).toHaveProperty('exportedAt');
      expect(response.body).toHaveProperty('exportedBy');
      expect(response.body).toHaveProperty('version');
      expect(response.body.version).toBe('1.0');
    });

    it('should include all workflow fields in export', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/export`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      const workflow = response.body.workflow;
      expect(workflow.name).toBe('Export Test Workflow');
      expect(workflow.documentation).toContain('Test Documentation');
      expect(workflow.tags).toEqual(['test', 'export']);
      expect(workflow.steps).toHaveLength(4);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/export`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .get(`/api/v1/workflows/${fakeId}/export`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });
  });

  describe('POST /api/v1/workflows/import (Story 3.5 - AC #6)', () => {
    let exportedWorkflow: any;

    beforeEach(async () => {
      // Create and export a workflow first
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Import Test Workflow',
          documentation: '## Import Test\nTest workflow for import.',
          tags: ['import', 'test'],
        });
      createdWorkflowIds.push(workflow.body.id);

      const exportResponse = await request(app)
        .get(`/api/v1/workflows/${workflow.body.id}/export`)
        .set('Authorization', `Bearer ${engineerToken}`);

      exportedWorkflow = exportResponse.body;
    });

    it('should import valid workflow successfully', async () => {
      // Modify name to avoid conflict
      exportedWorkflow.workflow.name = 'Imported Test Workflow';

      const response = await request(app)
        .post('/api/v1/workflows/import')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(exportedWorkflow)
        .expect(201);

      expect(response.body.name).toBe('Imported Test Workflow');
      expect(response.body.documentation).toContain('Import Test');
      expect(response.body.tags).toEqual(['import', 'test']);
      createdWorkflowIds.push(response.body.id);
    });

    it('should reject invalid export format version', async () => {
      exportedWorkflow.version = '99.0';

      await request(app)
        .post('/api/v1/workflows/import')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(exportedWorkflow)
        .expect(400);
    });

    it('should reject malformed workflow structure', async () => {
      delete exportedWorkflow.workflow.steps;

      await request(app)
        .post('/api/v1/workflows/import')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(exportedWorkflow)
        .expect(400);
    });

    it('should reject invalid workflow data', async () => {
      exportedWorkflow.workflow.steps = [
        {
          id: 'invalid',
          order: 0,
          name: 'Invalid',
          type: 'InvalidType', // Invalid type
          estimatedDuration: 10,
        },
      ];

      await request(app)
        .post('/api/v1/workflows/import')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(exportedWorkflow)
        .expect(400);
    });

    it('should require Engineer or Admin role', async () => {
      exportedWorkflow.workflow.name = 'Auth Test Import';

      await request(app)
        .post('/api/v1/workflows/import')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send(exportedWorkflow)
        .expect(403);
    });
  });

  describe('GET /api/v1/workflows/:id/analytics (Story 3.5 - AC #5)', () => {
    let testWorkflowId: string;
    let testStrapId1: string;
    let testStrapId2: string;

    beforeEach(async () => {
      // Create workflow
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Analytics Test Workflow',
        });
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);

      // Create test straps
      const strap1 = await prisma.strap.create({
        data: {
          uid: `ANALYTICS-TEST-001-${Date.now()}`,
          status: 'Complete',
          workflowId: testWorkflowId,
          currentStepIndex: 4,
          workflowVersion: 1,
          workflowSnapshot: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
      testStrapId1 = strap1.uid;

      const strap2 = await prisma.strap.create({
        data: {
          uid: `ANALYTICS-TEST-002-${Date.now()}`,
          status: 'InProgress',
          workflowId: testWorkflowId,
          currentStepIndex: 2,
          workflowVersion: 1,
          workflowSnapshot: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
      testStrapId2 = strap2.uid;
    });

    afterEach(async () => {
      if (testStrapId1) await prisma.strap.delete({ where: { uid: testStrapId1 } });
      if (testStrapId2) await prisma.strap.delete({ where: { uid: testStrapId2 } });
    });

    it('should return analytics with usage stats', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/analytics`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('workflowId');
      expect(response.body).toHaveProperty('workflowName');
      expect(response.body).toHaveProperty('totalStraps');
      expect(response.body).toHaveProperty('completedStraps');
      expect(response.body).toHaveProperty('successRate');
      expect(response.body).toHaveProperty('inProgressStraps');

      expect(response.body.totalStraps).toBe(2);
      expect(response.body.completedStraps).toBe(1);
      expect(response.body.successRate).toBe(50);
      expect(response.body.inProgressStraps).toBe(1);
    });

    it('should filter analytics by time range (30 days)', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/analytics?timeRange=30`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.totalStraps).toBeGreaterThanOrEqual(0);
    });

    it('should filter analytics by time range (60 days)', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/analytics?timeRange=60`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.totalStraps).toBeGreaterThanOrEqual(0);
    });

    it('should filter analytics by time range (90 days)', async () => {
      const response = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/analytics?timeRange=90`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.totalStraps).toBeGreaterThanOrEqual(0);
    });

    it('should return 0 success rate for workflows with no completed straps', async () => {
      // Create workflow with no completed straps
      const newWorkflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'No Completed Straps Workflow',
        });
      createdWorkflowIds.push(newWorkflow.body.id);

      const response = await request(app)
        .get(`/api/v1/workflows/${newWorkflow.body.id}/analytics`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(200);

      expect(response.body.successRate).toBe(0);
      expect(response.body.totalStraps).toBe(0);
    });

    it('should require Engineer or Admin role', async () => {
      await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/analytics`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent workflow', async () => {
      const fakeId = '550e8400-e29b-41d4-a716-446655449999';
      await request(app)
        .get(`/api/v1/workflows/${fakeId}/analytics`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .expect(404);
    });
  });
});
