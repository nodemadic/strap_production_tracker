/**
 * Integration Tests for Inventory Management Endpoints
 * Story 2.3: Inventory Tracking and Adjustments
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';

describe('Inventory Management API', () => {
  let engineerUser: any;
  let adminUser: any;
  let technicianUser: any;
  let engineerToken: string;
  let adminToken: string;
  let technicianToken: string;
  let testComponent: any;

  beforeAll(async () => {
    // Create test users with different roles
    const passwordHash = await bcrypt.hash('Test123!', 10);

    engineerUser = await prisma.user.create({
      data: {
        email: 'engineer-inventory-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-inventory-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
        email: 'technician-inventory-test@example.com',
        name: 'Technician User',
        passwordHash,
        role: 'Technician',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-inventory-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-inventory-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-inventory-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;

    // Create a test component for inventory operations
    testComponent = await prisma.component.create({
      data: {
        sku: 'TEST-INV-001',
        name: 'Test Component for Inventory',
        category: 'Enclosure',
        unitOfMeasure: 'ea',
        currentStock: 100,
        reorderThreshold: 20,
        isActive: true,
        createdBy: engineerUser.id,
        updatedBy: engineerUser.id,
      },
    });
  });

  afterAll(async () => {
    // Cleanup test data - order matters due to foreign key constraints

    // Step 1: Delete inventory adjustments
    await prisma.inventoryAdjustment.deleteMany({
      where: {
        component: {
          sku: {
            startsWith: 'TEST-INV-',
          },
        },
      },
    });

    // Step 2: Delete inventory snapshots
    await prisma.inventorySnapshot.deleteMany({
      where: {
        createdBy: {
          in: [engineerUser.id, adminUser.id, technicianUser.id],
        },
      },
    });

    // Step 3: Delete components
    await prisma.component.deleteMany({
      where: {
        sku: {
          startsWith: 'TEST-INV-',
        },
      },
    });

    // Step 4: Cleanup users
    if (engineerUser) await prisma.user.delete({ where: { id: engineerUser.id } });
    if (adminUser) await prisma.user.delete({ where: { id: adminUser.id } });
    if (technicianUser) await prisma.user.delete({ where: { id: technicianUser.id } });

    await prisma.$disconnect();
  });

  afterEach(async () => {
    // Clean up inventory adjustments created during tests
    await prisma.inventoryAdjustment.deleteMany({
      where: {
        component: {
          sku: {
            startsWith: 'TEST-INV-',
          },
        },
      },
    });

    // Reset component stock to default
    if (testComponent) {
      await prisma.component.update({
        where: { id: testComponent.id },
        data: { currentStock: 100 },
      });
    }
  });

  describe('POST /api/v1/components/:id/adjust', () => {
    it('should adjust inventory with Engineer role - Increment', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustmentType: 'Increment',
          quantity: 50,
          reason: 'Restock from supplier',
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('id');
      expect(Number(response.body.currentStock)).toBe(150);
    });

    it('should adjust inventory with Admin role - Decrement', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          adjustmentType: 'Decrement',
          quantity: 10,
          reason: 'Damaged units removed',
        });

      expect(response.status).toBe(200);
      expect(Number(response.body.currentStock)).toBe(90);
    });

    it('should adjust inventory - Recount', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustmentType: 'Recount',
          quantity: 75,
          reason: 'Physical inventory count correction',
        });

      expect(response.status).toBe(200);
      expect(Number(response.body.currentStock)).toBe(75);
    });

    it('should adjust inventory - Consumption', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustmentType: 'Consumption',
          quantity: 5,
          reason: 'Used in strap production',
        });

      expect(response.status).toBe(200);
      expect(Number(response.body.currentStock)).toBe(95);
    });

    it('should reject adjustment with Technician role (unauthorized)', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          adjustmentType: 'Increment',
          quantity: 10,
          reason: 'Test',
        });

      expect(response.status).toBe(403);
    });

    it('should reject adjustment without auth token', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .send({
          adjustmentType: 'Increment',
          quantity: 10,
          reason: 'Test',
        });

      expect(response.status).toBe(401);
    });

    it('should reject adjustment with invalid adjustment type', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustmentType: 'InvalidType',
          quantity: 10,
          reason: 'Test',
        });

      expect(response.status).toBe(400);
    });

    it('should reject adjustment with negative quantity', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustmentType: 'Increment',
          quantity: -10,
          reason: 'Test',
        });

      expect(response.status).toBe(400);
    });

    it('should reject decrement that would result in negative stock', async () => {
      const response = await request(app)
        .post(`/api/v1/components/${testComponent.id}/adjust`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustmentType: 'Decrement',
          quantity: 150,
          reason: 'Too much',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain('Cannot reduce stock below zero');
    });

    it('should reject adjustment with non-existent component ID', async () => {
      const response = await request(app)
        .post('/api/v1/components/non-existent-id/adjust')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustmentType: 'Increment',
          quantity: 10,
          reason: 'Test',
        });

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/v1/inventory/bulk-adjust', () => {
    let component2: any;
    let component3: any;

    beforeAll(async () => {
      component2 = await prisma.component.create({
        data: {
          sku: 'TEST-INV-002',
          name: 'Test Component 2',
          category: 'PCB',
          unitOfMeasure: 'ea',
          currentStock: 50,
          reorderThreshold: 10,
          isActive: true,
          createdBy: engineerUser.id,
          updatedBy: engineerUser.id,
        },
      });

      component3 = await prisma.component.create({
        data: {
          sku: 'TEST-INV-003',
          name: 'Test Component 3',
          category: 'Material',
          unitOfMeasure: 'ea',
          currentStock: 200,
          reorderThreshold: 50,
          isActive: true,
          createdBy: engineerUser.id,
          updatedBy: engineerUser.id,
        },
      });
    });

    afterEach(async () => {
      // Reset stocks
      if (component2) {
        await prisma.component.update({
          where: { id: component2.id },
          data: { currentStock: 50 },
        });
      }
      if (component3) {
        await prisma.component.update({
          where: { id: component3.id },
          data: { currentStock: 200 },
        });
      }
    });

    it('should bulk adjust multiple components successfully', async () => {
      const response = await request(app)
        .post('/api/v1/inventory/bulk-adjust')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustments: [
            {
              componentId: testComponent.id,
              adjustmentType: 'Increment',
              quantity: 25,
              reason: 'Bulk restock 1',
            },
            {
              componentId: component2.id,
              adjustmentType: 'Decrement',
              quantity: 5,
              reason: 'Bulk damage removal',
            },
            {
              componentId: component3.id,
              adjustmentType: 'Recount',
              quantity: 180,
              reason: 'Bulk physical count',
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.results).toHaveLength(3);
      expect(response.body.results.every((r: any) => r.success)).toBe(true);

      // Verify stocks were updated
      const updated1 = await prisma.component.findUnique({ where: { id: testComponent.id } });
      const updated2 = await prisma.component.findUnique({ where: { id: component2.id } });
      const updated3 = await prisma.component.findUnique({ where: { id: component3.id } });

      expect(Number(updated1?.currentStock)).toBe(125);
      expect(Number(updated2?.currentStock)).toBe(45);
      expect(Number(updated3?.currentStock)).toBe(180);
    });

    it('should handle partial success in bulk adjustment', async () => {
      const response = await request(app)
        .post('/api/v1/inventory/bulk-adjust')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          adjustments: [
            {
              componentId: testComponent.id,
              adjustmentType: 'Increment',
              quantity: 10,
              reason: 'Success',
            },
            {
              componentId: '00000000-0000-0000-0000-000000000000',
              adjustmentType: 'Increment',
              quantity: 10,
              reason: 'Should fail',
            },
            {
              componentId: component2.id,
              adjustmentType: 'Increment',
              quantity: 10,
              reason: 'Success',
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.results).toHaveLength(3);
      expect(response.body.results[0].success).toBe(true);
      expect(response.body.results[1].success).toBe(false);
      expect(response.body.results[1].error).toBeDefined();
      expect(response.body.results[2].success).toBe(true);
    });

    it('should reject bulk adjustment without authorization', async () => {
      const response = await request(app)
        .post('/api/v1/inventory/bulk-adjust')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          adjustments: [
            {
              componentId: testComponent.id,
              adjustmentType: 'Increment',
              quantity: 10,
              reason: 'Test',
            },
          ],
        });

      expect(response.status).toBe(403);
    });
  });

  describe('POST /api/v1/inventory/snapshot', () => {
    it('should create inventory snapshot with Engineer role', async () => {
      const response = await request(app)
        .post('/api/v1/inventory/snapshot')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Test Snapshot October 2025',
          description: 'End of month inventory checkpoint',
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe('Test Snapshot October 2025');
      expect(response.body.description).toBe('End of month inventory checkpoint');
      expect(response.body).toHaveProperty('snapshotData');
      expect(response.body.createdBy).toBe(engineerUser.id);
    });

    it('should create snapshot without description', async () => {
      const response = await request(app)
        .post('/api/v1/inventory/snapshot')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Test Snapshot No Description',
        });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe('Test Snapshot No Description');
    });

    it('should reject snapshot creation without name', async () => {
      const response = await request(app)
        .post('/api/v1/inventory/snapshot')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          description: 'Missing name',
        });

      expect(response.status).toBe(400);
    });

    it('should reject snapshot creation with Technician role', async () => {
      const response = await request(app)
        .post('/api/v1/inventory/snapshot')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          name: 'Test Snapshot',
        });

      expect(response.status).toBe(403);
    });
  });

  describe('GET /api/v1/inventory/adjustments', () => {
    beforeEach(async () => {
      // Create some test adjustments
      await prisma.inventoryAdjustment.create({
        data: {
          componentId: testComponent.id,
          adjustmentType: 'Increment',
          previousQuantity: 100,
          newQuantity: 110,
          quantityChange: 10,
          reason: 'Test adjustment 1',
          performedBy: engineerUser.id,
          performedAt: new Date('2025-10-15'),
        },
      });

      await prisma.inventoryAdjustment.create({
        data: {
          componentId: testComponent.id,
          adjustmentType: 'Decrement',
          previousQuantity: 110,
          newQuantity: 105,
          quantityChange: -5,
          reason: 'Test adjustment 2',
          performedBy: adminUser.id,
          performedAt: new Date('2025-10-16'),
        },
      });
    });

    it('should get all adjustment history', async () => {
      const response = await request(app)
        .get('/api/v1/inventory/adjustments')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it('should filter adjustments by component ID', async () => {
      const response = await request(app)
        .get(`/api/v1/inventory/adjustments?componentId=${testComponent.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.every((adj: any) => adj.componentId === testComponent.id)).toBe(true);
    });

    it('should filter adjustments by date range', async () => {
      const response = await request(app)
        .get('/api/v1/inventory/adjustments?startDate=2025-10-15T00:00:00.000Z&endDate=2025-10-16T23:59:59.999Z')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it('should filter adjustments by user', async () => {
      const response = await request(app)
        .get(`/api/v1/inventory/adjustments?userId=${engineerUser.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.every((adj: any) => adj.performedBy === engineerUser.id)).toBe(true);
    });

    it('should paginate adjustment history', async () => {
      const response = await request(app)
        .get('/api/v1/inventory/adjustments?page=1&limit=1')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeLessThanOrEqual(1);
    });

    it('should allow Technician to view adjustment history', async () => {
      const response = await request(app)
        .get('/api/v1/inventory/adjustments')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
    });
  });

  describe('GET /api/v1/inventory/levels', () => {
    it('should get inventory levels for all components', async () => {
      const response = await request(app)
        .get('/api/v1/inventory/levels')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0]).toHaveProperty('id');
      expect(response.body.data[0]).toHaveProperty('sku');
      expect(response.body.data[0]).toHaveProperty('currentStock');
      expect(response.body.data[0]).toHaveProperty('stockVariance');
    });

    it('should filter inventory levels by category', async () => {
      const response = await request(app)
        .get('/api/v1/inventory/levels?category=Enclosure')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.every((item: any) => item.category === 'Enclosure')).toBe(true);
    });

    it('should get low stock components only', async () => {
      // Set a component to low stock
      await prisma.component.update({
        where: { id: testComponent.id },
        data: { currentStock: 15 }, // Below reorderThreshold of 20
      });

      const response = await request(app)
        .get('/api/v1/inventory/levels?lowStock=true')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should allow Technician to view inventory levels', async () => {
      const response = await request(app)
        .get('/api/v1/inventory/levels')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
    });
  });
});
