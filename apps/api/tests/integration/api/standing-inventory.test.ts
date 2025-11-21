/**
 * Integration Tests for Standing Inventory Management Endpoints
 * Story 4.5.4: Production Page Consolidation with Standing Inventory
 * AC #8: CRUD operations for standing inventory
 * AC #9: Role-based access control (Engineer/Admin can edit, all can read)
 * AC #10: Audit trail for all inventory changes
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('Standing Inventory Management API', () => {
  let engineerUser: any;
  let adminUser: any;
  let technicianUser: any;
  let engineerToken: string;
  let adminToken: string;
  let technicianToken: string;
  let testWorkflow: any;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test users with different roles
    const passwordHash = await bcrypt.hash('Test123!', 10);

    engineerUser = await prisma.user.create({
      data: {
        email: 'engineer-standing-inv@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-standing-inv@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
        email: 'technician-standing-inv@example.com',
        name: 'Technician User',
        passwordHash,
        role: 'Technician',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-standing-inv@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-standing-inv@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-standing-inv@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;

    // Create a test workflow
    testWorkflow = await prisma.workflow.create({
      data: {
        name: 'Test Workflow for Standing Inventory',
        productLine: 'Respiration',
        status: 'Published',
        version: 1,
        isActive: true,
        steps: [],
        createdBy: engineerUser.id,
        updatedBy: engineerUser.id,
      },
    });
  });

  afterEach(async () => {
    // Cleanup after each test
    await cleanupDatabase();
  });

  describe('GET /api/v1/standing-inventory', () => {
    it('should fetch all standing inventory items for authenticated Engineer', async () => {
      // Create test inventory items
      await prisma.standingInventory.create({
        data: {
          productLine: 'TestProductLineA',
          targetCount: 10,
          currentCount: 5,
          trackingMode: 'TOTAL',
          size: null,
          isActive: true,
        },
      });

      const response = await request(app)
        .get('/api/v1/standing-inventory')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
      const item = response.body.data.find((i: any) => i.productLine === 'TestProductLineA');
      expect(item).toBeDefined();
      expect(item).toHaveProperty('targetCount', 10);
      expect(item).toHaveProperty('currentCount', 5);
    });

    it('should fetch all standing inventory items for authenticated Technician (read access)', async () => {
      await prisma.standingInventory.create({
        data: {
          productLine: 'TestProductLineB',
          targetCount: 8,
          currentCount: 3,
          trackingMode: 'PER_SIZE',
          size: 'M',
          isActive: true,
        },
      });

      const response = await request(app)
        .get('/api/v1/standing-inventory')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('should return 401 for unauthenticated request', async () => {
      const response = await request(app).get('/api/v1/standing-inventory');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/v1/standing-inventory/:id', () => {
    it('should fetch specific inventory item by ID', async () => {
      const inventory = await prisma.standingInventory.create({
        data: {
          productLine: 'TestProductLineC',
          targetCount: 15,
          currentCount: 10,
          trackingMode: 'TOTAL',
          size: null,
          isActive: true,
        },
      });

      const response = await request(app)
        .get(`/api/v1/standing-inventory/${inventory.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('id', inventory.id);
      expect(response.body.data).toHaveProperty('productLine', 'TestProductLineC');
    });

    it('should return 404 for non-existent inventory item', async () => {
      const response = await request(app)
        .get('/api/v1/standing-inventory/non-existent-id')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/v1/standing-inventory', () => {
    it('should create new standing inventory with Engineer role - TOTAL mode', async () => {
      const response = await request(app)
        .post('/api/v1/standing-inventory')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          productLine: 'TestProductLineD',
          targetCount: 12,
          trackingMode: 'TOTAL',
        });

      expect(response.status).toBe(201);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('productLine', 'TestProductLineD');
      expect(response.body.data).toHaveProperty('targetCount', 12);
      expect(response.body.data).toHaveProperty('currentCount', 0);
      expect(response.body.data).toHaveProperty('trackingMode', 'TOTAL');
      expect(response.body.data.size).toBeNull();
    });

    it('should create new standing inventory with Admin role - PER_SIZE mode', async () => {
      const response = await request(app)
        .post('/api/v1/standing-inventory')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          productLine: 'TestProductLineE',
          targetCount: 8,
          trackingMode: 'PER_SIZE',
          size: 'L',
        });

      expect(response.status).toBe(201);
      expect(response.body.data).toHaveProperty('trackingMode', 'PER_SIZE');
      expect(response.body.data).toHaveProperty('size', 'L');
    });

    it('should return 403 for Technician role (no write access)', async () => {
      const response = await request(app)
        .post('/api/v1/standing-inventory')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          productLine: 'TestProductLineF',
          targetCount: 10,
          trackingMode: 'TOTAL',
        });

      expect(response.status).toBe(403);
    });

    it('should return 400 for validation error - missing required fields', async () => {
      const response = await request(app)
        .post('/api/v1/standing-inventory')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          productLine: 'Respiration',
          // Missing targetCount and trackingMode
        });

      expect(response.status).toBe(400);
    });

    it('should return 400 for validation error - PER_SIZE mode without size', async () => {
      const response = await request(app)
        .post('/api/v1/standing-inventory')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          productLine: 'TestProductLineG',
          targetCount: 10,
          trackingMode: 'PER_SIZE',
          // Missing size field
        });

      expect(response.status).toBe(400);
    });

    it('should return 409 when duplicate active inventory exists', async () => {
      // Create first inventory
      await prisma.standingInventory.create({
        data: {
          productLine: 'DuplicateTest',
          targetCount: 10,
          trackingMode: 'TOTAL',
          size: null,
          isActive: true,
        },
      });

      // Attempt to create duplicate
      const response = await request(app)
        .post('/api/v1/standing-inventory')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          productLine: 'DuplicateTest',
          targetCount: 12,
          trackingMode: 'TOTAL',
        });

      expect(response.status).toBe(409);
      expect(response.body.error).toContain('already exists');
    });
  });

  describe('PUT /api/v1/standing-inventory/:id', () => {
    let inventoryItem: any;

    beforeEach(async () => {
      inventoryItem = await prisma.standingInventory.create({
        data: {
          productLine: `TestPUT-${Date.now()}`,
          targetCount: 10,
          currentCount: 5,
          trackingMode: 'TOTAL',
          size: null,
          isActive: true,
        },
      });
    });

    it('should update current and target counts with Engineer role', async () => {
      const response = await request(app)
        .put(`/api/v1/standing-inventory/${inventoryItem.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          currentCount: 8,
          targetCount: 15,
          reason: 'Manual adjustment after inventory count',
        });

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('currentCount', 8);
      expect(response.body.data).toHaveProperty('targetCount', 15);
    });

    it('should update only current count', async () => {
      const response = await request(app)
        .put(`/api/v1/standing-inventory/${inventoryItem.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          currentCount: 7,
        });

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('currentCount', 7);
      expect(response.body.data).toHaveProperty('targetCount', 10); // Unchanged
    });

    it('should create audit trail entry on update', async () => {
      await request(app)
        .put(`/api/v1/standing-inventory/${inventoryItem.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          currentCount: 8,
          reason: 'Test adjustment',
        });

      // Verify audit trail was created
      const adjustments = await prisma.standingInventoryAdjustment.findMany({
        where: { inventoryId: inventoryItem.id },
      });

      expect(adjustments.length).toBeGreaterThan(0);
      expect(adjustments[0]).toHaveProperty('previousCount', 5);
      expect(adjustments[0]).toHaveProperty('newCount', 8);
      expect(adjustments[0]).toHaveProperty('adjustedBy', engineerUser.id);
    });

    it('should return 403 for Technician role', async () => {
      const response = await request(app)
        .put(`/api/v1/standing-inventory/${inventoryItem.id}`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          currentCount: 8,
        });

      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent inventory item', async () => {
      const response = await request(app)
        .put('/api/v1/standing-inventory/non-existent-id')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          currentCount: 8,
        });

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/v1/standing-inventory/:id/adjust', () => {
    let inventoryItem: any;

    beforeEach(async () => {
      inventoryItem = await prisma.standingInventory.create({
        data: {
          productLine: `TestADJUST-${Date.now()}`,
          targetCount: 12,
          currentCount: 10,
          trackingMode: 'TOTAL',
          size: null,
          isActive: true,
        },
      });
    });

    it('should adjust count with positive delta (increment)', async () => {
      const response = await request(app)
        .post(`/api/v1/standing-inventory/${inventoryItem.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          delta: 3,
          reason: 'Received new finished straps',
        });

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('currentCount', 13);
    });

    it('should adjust count with negative delta (decrement)', async () => {
      const response = await request(app)
        .post(`/api/v1/standing-inventory/${inventoryItem.id}/adjust`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          delta: -5,
          reason: 'Removed damaged units',
        });

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('currentCount', 5);
    });

    it('should create audit trail entry on adjustment', async () => {
      await request(app)
        .post(`/api/v1/standing-inventory/${inventoryItem.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          delta: 2,
          reason: 'Test adjustment',
        });

      const adjustments = await prisma.standingInventoryAdjustment.findMany({
        where: { inventoryId: inventoryItem.id },
      });

      expect(adjustments.length).toBeGreaterThan(0);
      expect(adjustments[0]).toHaveProperty('reason', 'Test adjustment');
    });

    it('should return 400 if adjustment results in negative count', async () => {
      const response = await request(app)
        .post(`/api/v1/standing-inventory/${inventoryItem.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          delta: -15,
          reason: 'Too large decrement',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('negative count');
    });

    it('should return 403 for Technician role', async () => {
      const response = await request(app)
        .post(`/api/v1/standing-inventory/${inventoryItem.id}/adjust`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          delta: 2,
          reason: 'Unauthorized adjustment',
        });

      expect(response.status).toBe(403);
    });

    it('should return 400 for validation error - missing required fields', async () => {
      const response = await request(app)
        .post(`/api/v1/standing-inventory/${inventoryItem.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          // Missing delta and reason
        });

      expect(response.status).toBe(400);
    });
  });
});
