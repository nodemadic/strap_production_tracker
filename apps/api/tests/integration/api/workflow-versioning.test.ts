/**
 * Integration Tests for Workflow Versioning and Copying API
 * Story 5.5: Workflow Versioning and Copying
 * AC #1, #4, #5, #6, #7 - API endpoints for version management
 */

import request from 'supertest';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';

describe('Workflow Versioning and Copying API (Story 5.5)', () => {
  let engineerUser: any;
  let adminUser: any;
  let engineerToken: string;
  let adminToken: string;
  let testWorkflowId: string;
  let publishedWorkflowId: string;
  const createdWorkflowIds: string[] = [];

  const validWorkflowData = {
    name: 'Versioning Test Workflow',
    productLine: 'Respiration',
    description: 'Integration test for versioning',
    steps: [
      {
        id: 'step-1',
        order: 0,
        name: 'Manual Task',
        type: 'Action',
        estimatedDuration: 60,
        instructions: 'Perform manual assembly',
        requiredComponents: [],
      },
    ],
    isDefault: false,
  };

  beforeAll(async () => {
    // Create test users

    engineerUser = await prisma.user.upsert({
      username: 'engineer-versioning-test',
      where: { username: 'engineer-versioning-test' },
      update: {},
      create: {
        username: 'engineer-versioning-test',
        email: 'engineer-versioning-test@example.com',
        name: 'Engineer User',
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.upsert({
      username: 'admin-versioning-test',
      where: { username: 'admin-versioning-test' },
      update: {},
      create: {
        username: 'admin-versioning-test',
        email: 'admin-versioning-test@example.com',
        name: 'Admin User',
        role: 'Admin',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-versioning-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-versioning-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    // Create a test workflow
    const createRes = await request(app)
      .post('/api/v1/workflows')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send(validWorkflowData);

    testWorkflowId = createRes.body.id;
    createdWorkflowIds.push(testWorkflowId);

    // Create and publish another workflow for version testing
    const publishedRes = await request(app)
      .post('/api/v1/workflows')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        ...validWorkflowData,
        name: 'Published Versioning Test Workflow',
      });

    publishedWorkflowId = publishedRes.body.id;
    createdWorkflowIds.push(publishedWorkflowId);

    // Publish the workflow
    await request(app)
      .post(`/api/v1/workflows/${publishedWorkflowId}/publish`)
      .set('Authorization', `Bearer ${engineerToken}`);
  });

  afterAll(async () => {
    // Cleanup workflows
    await prisma.workflow.deleteMany({
      where: {
        name: {
          contains: 'Versioning Test',
        },
      },
    });

    // Cleanup users
    if (engineerUser) await prisma.user.delete({ where: { username: engineerUser.username } }).catch(() => {});
    if (adminUser) await prisma.user.delete({ where: { username: adminUser.username } }).catch(() => {});

    await prisma.$disconnect();
  });

  describe('POST /api/v1/workflows/:id/copy - AC #4, #5', () => {
    it('should copy workflow with user-provided name', async () => {
      const res = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/copy`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'My Custom Copy',
        });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('My Custom Copy');
      expect(res.body.version).toBe(1);
      expect(res.body.status).toBe('Draft');
      expect(res.body.description).toContain('Copied from');

      createdWorkflowIds.push(res.body.id);
    });

    it('should copy all workflow fields including steps and configuration', async () => {
      const res = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/copy`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Complete Copy Test',
        });

      expect(res.status).toBe(201);
      expect(res.body.steps).toHaveLength(1);
      expect(res.body.steps[0].name).toBe('Manual Task');

      createdWorkflowIds.push(res.body.id);
    });

    it('should return 409 if workflow name already exists', async () => {
      const res = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/copy`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Versioning Test Workflow', // Same as existing
        });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('WORKFLOW_NAME_EXISTS');
    });

    it('should require authentication', async () => {
      const res = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/copy`)
        .send({ name: 'Unauthenticated Copy' });

      expect(res.status).toBe(401);
    });

    it('should return 400 for missing name', async () => {
      const res = await request(app)
        .post(`/api/v1/workflows/${testWorkflowId}/copy`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({});

      expect(res.status).toBe(400);
    });
  });

  describe('PUT /api/v1/workflows/:id - AC #1 Version on Update', () => {
    it('should update Draft workflows in place', async () => {
      // First create a draft workflow
      const createRes = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Draft Update Test',
        });

      const draftId = createRes.body.id;
      createdWorkflowIds.push(draftId);

      // Update it
      const updateRes = await request(app)
        .put(`/api/v1/workflows/${draftId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          description: 'Updated draft description',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.id).toBe(draftId); // Same ID
      expect(updateRes.body.description).toBe('Updated draft description');
    });

    it('should create new version when updating Published workflows', async () => {
      // First create and publish a workflow
      const createRes = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Publish Update Test',
        });

      const workflowId = createRes.body.id;
      createdWorkflowIds.push(workflowId);

      // Publish it
      await request(app)
        .post(`/api/v1/workflows/${workflowId}/publish`)
        .set('Authorization', `Bearer ${engineerToken}`);

      // Now update it
      const updateRes = await request(app)
        .put(`/api/v1/workflows/${workflowId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          description: 'Updated published description',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.id).not.toBe(workflowId); // New ID for new version
      expect(updateRes.body.version).toBe(2); // New version
      expect(updateRes.body.status).toBe('Draft'); // Back to draft
      expect(updateRes.body.description).toBe('Updated published description');

      createdWorkflowIds.push(updateRes.body.id);

      // Verify original was archived
      const originalRes = await request(app)
        .get(`/api/v1/workflows/${workflowId}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(originalRes.body.status).toBe('Archived');
    });
  });

  describe('GET /api/v1/workflows/:id/versions - AC #6', () => {
    it('should return version history with enhanced fields', async () => {
      const res = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/versions`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.versions).toBeDefined();
      expect(Array.isArray(res.body.versions)).toBe(true);
      expect(res.body.versions.length).toBeGreaterThan(0);

      const version = res.body.versions[0];
      expect(version).toHaveProperty('id');
      expect(version).toHaveProperty('version');
      expect(version).toHaveProperty('status');
      expect(version).toHaveProperty('createdAt');
      expect(version).toHaveProperty('updatedAt');
      expect(version).toHaveProperty('changeSummary');
    });

    it('should require authentication', async () => {
      const res = await request(app)
        .get(`/api/v1/workflows/${testWorkflowId}/versions`);

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/workflows/:id/compare/:otherId - AC #7', () => {
    let workflow1Id: string;
    let workflow2Id: string;

    beforeAll(async () => {
      // Create two different workflows for comparison
      const res1 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Compare Workflow 1',
          description: 'First workflow',
        });

      workflow1Id = res1.body.id;
      createdWorkflowIds.push(workflow1Id);

      const res2 = await request(app)
        .post('/api/v1/workflows')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validWorkflowData,
          name: 'Compare Workflow 2',
          description: 'Second workflow',
          steps: [
            {
              id: 'step-1',
              order: 0,
              name: 'Different Task',
              type: 'Action',
              estimatedDuration: 90,
              instructions: 'Different instructions',
              requiredComponents: [],
            },
          ],
        });

      workflow2Id = res2.body.id;
      createdWorkflowIds.push(workflow2Id);
    });

    it('should compare two workflow versions and return differences', async () => {
      const res = await request(app)
        .get(`/api/v1/workflows/${workflow1Id}/compare/${workflow2Id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.workflow1).toHaveProperty('id', workflow1Id);
      expect(res.body.workflow2).toHaveProperty('id', workflow2Id);
      expect(res.body.differences).toBeDefined();
      expect(Array.isArray(res.body.differences)).toBe(true);
      expect(res.body.summary).toHaveProperty('totalChanges');
      expect(res.body.summary).toHaveProperty('added');
      expect(res.body.summary).toHaveProperty('removed');
      expect(res.body.summary).toHaveProperty('modified');
    });

    it('should identify step differences', async () => {
      const res = await request(app)
        .get(`/api/v1/workflows/${workflow1Id}/compare/${workflow2Id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(200);

      // Should have step name difference
      const stepNameDiff = res.body.differences.find(
        (d: any) => d.field === 'steps[0].name'
      );
      expect(stepNameDiff).toBeDefined();
      expect(stepNameDiff.changeType).toBe('modified');
    });

    it('should return 404 for non-existent workflow', async () => {
      const res = await request(app)
        .get(`/api/v1/workflows/${workflow1Id}/compare/00000000-0000-0000-0000-000000000000`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(404);
    });

    it('should require authentication', async () => {
      const res = await request(app)
        .get(`/api/v1/workflows/${workflow1Id}/compare/${workflow2Id}`);

      expect(res.status).toBe(401);
    });
  });
});
