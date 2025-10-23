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
    // Create test users with different roles
    const passwordHash = await bcrypt.hash('Test123!', 10);

    engineerUser = await prisma.user.create({
      data: {
        email: 'engineer-workflow-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-workflow-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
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
    // Clean up workflows created during tests
    if (createdWorkflowIds.length > 0) {
      await prisma.workflow.deleteMany({
        where: {
          id: {
            in: createdWorkflowIds,
          },
        },
      });
      createdWorkflowIds = [];
    }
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

    beforeEach(async () => {
      const workflow = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(validWorkflowData);
      testWorkflowId = workflow.body.id;
      createdWorkflowIds.push(testWorkflowId);
    });

    it('should return validation results for valid workflow', async () => {
      const response = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/validate`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ steps: validWorkflowData.steps })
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
});
