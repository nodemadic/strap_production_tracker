/**
 * Integration Tests for Component Management Endpoints
 * Story 2.1: Component Type Management
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';

describe('Component Management API', () => {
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
        email: 'engineer-component-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-component-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
        email: 'technician-component-test@example.com',
        name: 'Technician User',
        passwordHash,
        role: 'Technician',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-component-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-component-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-component-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;
  });

  afterAll(async () => {
    // Cleanup test data - order matters due to foreign key constraints

    // Step 1: Delete any PCBs that reference TEST components
    await prisma.pCB.deleteMany({
      where: {
        component: {
          sku: {
            startsWith: 'TEST-',
          },
        },
      },
    });

    // Step 2: Delete components
    await prisma.component.deleteMany({
      where: {
        sku: {
          startsWith: 'TEST-',
        },
      },
    });

    // Step 3: Cleanup users
    if (engineerUser) await prisma.user.delete({ where: { id: engineerUser.id } });
    if (adminUser) await prisma.user.delete({ where: { id: adminUser.id } });
    if (technicianUser) await prisma.user.delete({ where: { id: technicianUser.id } });

    await prisma.$disconnect();
  });

  afterEach(async () => {
    // Clean up test data - order matters due to foreign key constraints

    // Step 1: Delete any PCBs that reference TEST components
    await prisma.pCB.deleteMany({
      where: {
        component: {
          sku: {
            startsWith: 'TEST-',
          },
        },
      },
    });

    // Step 2: Now safe to delete the components
    await prisma.component.deleteMany({
      where: {
        sku: {
          startsWith: 'TEST-',
        },
      },
    });
  });

  describe('POST /api/v1/components', () => {
    it('should create a component with Engineer role', async () => {
      const response = await request(app)
        .post('/api/v1/components')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Test Enclosure',
          sku: 'TEST-ENC-001',
          category: 'Enclosure',
          subCategory: 'Metal Case',
          unitOfMeasure: 'ea',
          reorderThreshold: 10,
          currentStock: 50,
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe('Test Enclosure');
      expect(response.body.sku).toBe('TEST-ENC-001');
      expect(response.body.category).toBe('Enclosure');
      expect(response.body.subCategory).toBe('Metal Case');
      expect(response.body.isActive).toBe(true);
    });

    it('should create a component with Admin role', async () => {
      const response = await request(app)
        .post('/api/v1/components')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Test PCB',
          sku: 'TEST-PCB-001',
          category: 'PCB',
          unitOfMeasure: 'ea',
          reorderThreshold: 5,
        });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe('Test PCB');
    });

    it('should return 403 for Technician role (AC: Authorization)', async () => {
      const response = await request(app)
        .post('/api/v1/components')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          name: 'Test Component',
          sku: 'TEST-COMP-001',
          category: 'Material',
          unitOfMeasure: 'kg',
          reorderThreshold: 100,
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('should return 401 for unauthenticated request', async () => {
      const response = await request(app)
        .post('/api/v1/components')
        .send({
          name: 'Test Component',
          sku: 'TEST-COMP-002',
          category: 'Fiber',
          unitOfMeasure: 'm',
          reorderThreshold: 50,
        });

      expect(response.status).toBe(401);
    });

    it('should return 400 for duplicate SKU (AC: 7)', async () => {
      // Create first component
      await request(app)
        .post('/api/v1/components')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'First Component',
          sku: 'TEST-DUP-001',
          category: 'Other',
          unitOfMeasure: 'ea',
          reorderThreshold: 10,
        });

      // Try to create duplicate
      const response = await request(app)
        .post('/api/v1/components')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Second Component',
          sku: 'TEST-DUP-001',
          category: 'Material',
          unitOfMeasure: 'kg',
          reorderThreshold: 20,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('already exists');
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/api/v1/components')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Test Component',
          // Missing sku, category, unitOfMeasure, reorderThreshold
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 400 for invalid category', async () => {
      const response = await request(app)
        .post('/api/v1/components')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Test Component',
          sku: 'TEST-INV-001',
          category: 'InvalidCategory',
          unitOfMeasure: 'ea',
          reorderThreshold: 10,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/components', () => {
    beforeEach(async () => {
      // Create test components for filtering
      await prisma.component.createMany({
        data: [
          {
            name: 'Enclosure Type A',
            sku: 'TEST-ENC-A',
            category: 'Enclosure',
            unitOfMeasure: 'ea',
            currentStock: 100,
            reorderThreshold: 20,
            isActive: true,
            createdBy: engineerUser.id,
          },
          {
            name: 'PCB Board',
            sku: 'TEST-PCB-B',
            category: 'PCB',
            unitOfMeasure: 'ea',
            currentStock: 5,
            reorderThreshold: 10,
            isActive: true,
            createdBy: engineerUser.id,
          },
          {
            name: 'Fiber Cable',
            sku: 'TEST-FIB-C',
            category: 'Fiber',
            unitOfMeasure: 'm',
            currentStock: 200,
            reorderThreshold: 50,
            isActive: true,
            createdBy: engineerUser.id,
          },
          {
            name: 'Inactive Component',
            sku: 'TEST-INACTIVE',
            category: 'Material',
            unitOfMeasure: 'kg',
            currentStock: 0,
            reorderThreshold: 10,
            isActive: false,
            createdBy: engineerUser.id,
          },
        ],
      });
    });

    it('should return list of components with authentication', async () => {
      const response = await request(app)
        .get('/api/v1/components')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body).toHaveProperty('pagination');
    });

    it('should filter by category (AC: 3)', async () => {
      const response = await request(app)
        .get('/api/v1/components?category=Enclosure')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThan(0);
      response.body.data.forEach((comp: any) => {
        expect(comp.category).toBe('Enclosure');
      });
    });

    it('should filter by search term (AC: 3)', async () => {
      const response = await request(app)
        .get('/api/v1/components?search=PCB')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThan(0);
      const pcbComponent = response.body.data.find((c: any) => c.sku === 'TEST-PCB-B');
      expect(pcbComponent).toBeTruthy();
    });

    it('should filter low stock components (AC: 3)', async () => {
      const response = await request(app)
        .get('/api/v1/components?lowStock=true')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      // PCB Board has currentStock (5) < reorderThreshold (10)
      const lowStockComponent = response.body.data.find((c: any) => c.sku === 'TEST-PCB-B');
      expect(lowStockComponent).toBeTruthy();
    });

    it('should not return inactive components by default', async () => {
      const response = await request(app)
        .get('/api/v1/components')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      const inactiveComponent = response.body.data.find((c: any) => c.sku === 'TEST-INACTIVE');
      expect(inactiveComponent).toBeFalsy();
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/v1/components?page=1&limit=2')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeLessThanOrEqual(2);
      expect(response.body.pagination).toHaveProperty('page');
      expect(response.body.pagination).toHaveProperty('limit');
      expect(response.body.pagination).toHaveProperty('total');
    });

    it('should support sorting', async () => {
      const response = await request(app)
        .get('/api/v1/components?sortBy=name&sortOrder=asc')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThan(1);
      // Check if sorted alphabetically
      const names = response.body.data.map((c: any) => c.name);
      const sortedNames = [...names].sort();
      expect(names).toEqual(sortedNames);
    });
  });

  describe('GET /api/v1/components/:id', () => {
    beforeEach(async () => {
      testComponent = await prisma.component.create({
        data: {
          name: 'Test Component Single',
          sku: 'TEST-SINGLE-001',
          category: 'Material',
          unitOfMeasure: 'kg',
          currentStock: 100,
          reorderThreshold: 25,
          isActive: true,
          createdBy: engineerUser.id,
        },
      });
    });

    it('should return single component by id', async () => {
      const response = await request(app)
        .get(`/api/v1/components/${testComponent.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(testComponent.id);
      expect(response.body.name).toBe('Test Component Single');
      expect(response.body.sku).toBe('TEST-SINGLE-001');
    });

    it('should return 404 for non-existent component', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      const response = await request(app)
        .get(`/api/v1/components/${fakeId}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/v1/components/:id', () => {
    beforeEach(async () => {
      testComponent = await prisma.component.create({
        data: {
          name: 'Test Component Update',
          sku: 'TEST-UPDATE-001',
          category: 'Enclosure',
          unitOfMeasure: 'ea',
          currentStock: 50,
          reorderThreshold: 10,
          isActive: true,
          createdBy: engineerUser.id,
        },
      });
    });

    it('should update component with Engineer role', async () => {
      const response = await request(app)
        .put(`/api/v1/components/${testComponent.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Updated Component Name',
          reorderThreshold: 20,
        });

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Updated Component Name');
      expect(response.body.reorderThreshold).toBe(20);
      expect(response.body.sku).toBe('TEST-UPDATE-001'); // SKU unchanged
    });

    it('should update component with Admin role', async () => {
      const response = await request(app)
        .put(`/api/v1/components/${testComponent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          currentStock: 100,
        });

      expect(response.status).toBe(200);
      expect(response.body.currentStock).toBe(100);
    });

    it('should return 403 for Technician role', async () => {
      const response = await request(app)
        .put(`/api/v1/components/${testComponent.id}`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          name: 'Should Not Update',
        });

      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent component', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      const response = await request(app)
        .put(`/api/v1/components/${fakeId}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Updated Name',
        });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/components/:id', () => {
    beforeEach(async () => {
      testComponent = await prisma.component.create({
        data: {
          name: 'Test Component Delete',
          sku: 'TEST-DELETE-001',
          category: 'Material',
          unitOfMeasure: 'kg',
          currentStock: 30,
          reorderThreshold: 10,
          isActive: true,
          createdBy: engineerUser.id,
        },
      });
    });

    it('should soft delete component (AC: 6)', async () => {
      const response = await request(app)
        .delete(`/api/v1/components/${testComponent.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('deleted');

      // Verify soft delete - component still exists but isActive = false
      const deletedComponent = await prisma.component.findUnique({
        where: { id: testComponent.id },
      });
      expect(deletedComponent).toBeTruthy();
      expect(deletedComponent?.isActive).toBe(false);
    });

    it('should allow Admin to delete component', async () => {
      const response = await request(app)
        .delete(`/api/v1/components/${testComponent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
    });

    it('should return 403 for Technician role', async () => {
      const response = await request(app)
        .delete(`/api/v1/components/${testComponent.id}`)
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent component', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      const response = await request(app)
        .delete(`/api/v1/components/${fakeId}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/v1/components/bulk-import', () => {
    it('should bulk import valid components (AC: 4)', async () => {
      const bulkData = [
        {
          name: 'Bulk Component 1',
          sku: 'TEST-BULK-001',
          category: 'Enclosure',
          unitOfMeasure: 'ea',
          reorderThreshold: 10,
        },
        {
          name: 'Bulk Component 2',
          sku: 'TEST-BULK-002',
          category: 'PCB',
          unitOfMeasure: 'ea',
          reorderThreshold: 5,
        },
        {
          name: 'Bulk Component 3',
          sku: 'TEST-BULK-003',
          category: 'Fiber',
          unitOfMeasure: 'm',
          reorderThreshold: 50,
        },
      ];

      const response = await request(app)
        .post('/api/v1/components/bulk-import')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ components: bulkData });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.importedCount).toBe(3);
    });

    it('should rollback entire import on validation error (atomic)', async () => {
      const bulkData = [
        {
          name: 'Valid Component',
          sku: 'TEST-BULK-VALID',
          category: 'Enclosure',
          unitOfMeasure: 'ea',
          reorderThreshold: 10,
        },
        {
          name: 'Invalid Component',
          sku: 'TEST-BULK-INVALID',
          category: 'InvalidCategory', // This will fail
          unitOfMeasure: 'ea',
          reorderThreshold: 5,
        },
      ];

      const response = await request(app)
        .post('/api/v1/components/bulk-import')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ components: bulkData });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);

      // Verify neither component was created (atomic rollback)
      const validComponent = await prisma.component.findUnique({
        where: { sku: 'TEST-BULK-VALID' },
      });
      expect(validComponent).toBeFalsy();
    });

    it('should return 403 for Technician role', async () => {
      const bulkData = [
        {
          name: 'Bulk Component',
          sku: 'TEST-BULK-OP',
          category: 'Material',
          unitOfMeasure: 'kg',
          reorderThreshold: 20,
        },
      ];

      const response = await request(app)
        .post('/api/v1/components/bulk-import')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ components: bulkData });

      expect(response.status).toBe(403);
    });
  });
});
