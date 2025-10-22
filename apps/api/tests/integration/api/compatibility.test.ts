/**
 * Integration Tests for Compatibility Management Endpoints
 * Story 2.4: Component Compatibility Matrix
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';

describe('Compatibility Management API', () => {
  let engineerUser: any;
  let adminUser: any;
  let technicianUser: any;
  let engineerToken: string;
  let adminToken: string;
  let technicianToken: string;
  let testComponentA: any;
  let testComponentB: any;
  let testComponentC: any;
  let testCompatibilityRule: any;

  beforeAll(async () => {
    // Create test users with different roles
    const passwordHash = await bcrypt.hash('Test123!', 10);

    engineerUser = await prisma.user.create({
      data: {
        email: 'engineer-compat-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-compat-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
        email: 'technician-compat-test@example.com',
        name: 'Technician User',
        passwordHash,
        role: 'Technician',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-compat-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-compat-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-compat-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;

    // Create test components for compatibility testing
    testComponentA = await prisma.component.create({
      data: {
        name: 'Test Enclosure A',
        sku: 'TEST-COMPAT-ENC-A',
        category: 'Enclosure',
        subCategory: 'D-Series',
        unitOfMeasure: 'ea',
        reorderThreshold: 10,
        currentStock: 50,
        isActive: true,
      },
    });

    testComponentB = await prisma.component.create({
      data: {
        name: 'Test PCB B',
        sku: 'TEST-COMPAT-PCB-B',
        category: 'PCB',
        subCategory: 'Standard',
        unitOfMeasure: 'ea',
        reorderThreshold: 10,
        currentStock: 30,
        isActive: true,
      },
    });

    testComponentC = await prisma.component.create({
      data: {
        name: 'Test Fiber C',
        sku: 'TEST-COMPAT-FIBER-C',
        category: 'Fiber',
        unitOfMeasure: 'ea',
        reorderThreshold: 5,
        currentStock: 100,
        isActive: true,
      },
    });
  });

  afterAll(async () => {
    // Cleanup test data - order matters due to foreign key constraints
    await prisma.componentCompatibility.deleteMany({
      where: {
        OR: [
          { componentA: { sku: { startsWith: 'TEST-COMPAT-' } } },
          { componentB: { sku: { startsWith: 'TEST-COMPAT-' } } },
        ],
      },
    });

    await prisma.component.deleteMany({
      where: {
        sku: {
          startsWith: 'TEST-COMPAT-',
        },
      },
    });

    if (engineerUser) await prisma.user.delete({ where: { id: engineerUser.id } });
    if (adminUser) await prisma.user.delete({ where: { id: adminUser.id } });
    if (technicianUser) await prisma.user.delete({ where: { id: technicianUser.id } });

    await prisma.$disconnect();
  });

  afterEach(async () => {
    // Clean up compatibility rules after each test
    await prisma.componentCompatibility.deleteMany({
      where: {
        OR: [
          { componentA: { sku: { startsWith: 'TEST-COMPAT-' } } },
          { componentB: { sku: { startsWith: 'TEST-COMPAT-' } } },
        ],
      },
    });
  });

  describe('POST /api/v1/compatibility', () => {
    it('should create a compatibility rule with Engineer role', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
          notes: 'Test compatibility rule',
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.componentAId).toBe(testComponentA.id);
      expect(response.body.componentBId).toBe(testComponentB.id);
      expect(response.body.isCompatible).toBe(true);
      expect(response.body.notes).toBe('Test compatibility rule');
    });

    it('should default to incompatible when isCompatible not specified (AC #2)', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          notes: 'Default incompatible test',
        });

      expect(response.status).toBe(201);
      expect(response.body.isCompatible).toBe(false);
    });

    it('should reject when same component used for A and B', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentAId: testComponentA.id,
          componentBId: testComponentA.id,
          isCompatible: true,
        });

      expect(response.status).toBe(400);
    });

    it('should reject when component does not exist', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentAId: '550e8400-e29b-41d4-a716-446655440000',
          componentBId: testComponentB.id,
          isCompatible: true,
        });

      expect(response.status).toBe(404);
    });

    it('should reject when Technician tries to create rule', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
        });

      expect(response.status).toBe(403);
    });

    it('should create rule with effective and expiry dates (AC #6)', async () => {
      const effectiveDate = new Date('2024-01-01');
      const expiryDate = new Date('2024-12-31');

      const response = await request(app)
        .post('/api/v1/compatibility')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentAId: testComponentA.id,
          componentBId: testComponentC.id,
          isCompatible: true,
          effectiveDate: effectiveDate.toISOString(),
          expiryDate: expiryDate.toISOString(),
        });

      expect(response.status).toBe(201);
      expect(response.body.effectiveDate).toBeTruthy();
      expect(response.body.expiryDate).toBeTruthy();
    });
  });

  describe('POST /api/v1/compatibility/bulk', () => {
    it('should bulk create rules for category filter (AC #3)', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility/bulk')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          categoryFilter: {
            category: 'Enclosure',
            subCategory: 'D-Series',
          },
          targetComponentIds: [testComponentB.id],
          isCompatible: true,
          notes: 'Bulk compatibility test',
        });

      expect(response.status).toBe(201);
      expect(response.body.count).toBeGreaterThan(0);
      expect(response.body.rules).toBeInstanceOf(Array);
      expect(response.body.rules[0].isCompatible).toBe(true);
    });

    it('should reject bulk creation by Technician', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility/bulk')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          categoryFilter: { category: 'Enclosure' },
          targetComponentIds: [testComponentB.id],
          isCompatible: true,
        });

      expect(response.status).toBe(403);
    });
  });

  describe('POST /api/v1/compatibility/check', () => {
    beforeEach(async () => {
      // Create a compatible rule for testing
      testCompatibilityRule = await prisma.componentCompatibility.create({
        data: {
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
          notes: 'Test rule for check',
        },
      });
    });

    it('should check compatibility of component set (AC #4)', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility/check')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentIds: [testComponentA.id, testComponentB.id],
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('isCompatible');
      expect(response.body).toHaveProperty('incompatiblePairs');
      expect(response.body).toHaveProperty('checkedAt');
      expect(response.body.isCompatible).toBe(true);
    });

    it('should detect incompatible pairs', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility/check')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentIds: [testComponentA.id, testComponentB.id, testComponentC.id],
        });

      expect(response.status).toBe(200);
      // A-B compatible, but A-C and B-C have no rules (default incompatible)
      expect(response.body.isCompatible).toBe(false);
      expect(response.body.incompatiblePairs.length).toBeGreaterThan(0);
    });

    it('should allow Technician to check compatibility', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility/check')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          componentIds: [testComponentA.id, testComponentB.id],
        });

      expect(response.status).toBe(200);
    });
  });

  describe('GET /api/v1/compatibility', () => {
    beforeEach(async () => {
      // Create test rules
      await prisma.componentCompatibility.create({
        data: {
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
        },
      });
    });

    it('should list all compatibility rules', async () => {
      const response = await request(app)
        .get('/api/v1/compatibility')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter rules by component ID', async () => {
      const response = await request(app)
        .get(`/api/v1/compatibility?componentId=${testComponentA.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('should allow Technician to list rules', async () => {
      const response = await request(app)
        .get('/api/v1/compatibility')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
    });
  });

  describe('GET /api/v1/compatibility/matrix', () => {
    beforeEach(async () => {
      await prisma.componentCompatibility.create({
        data: {
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
        },
      });
    });

    it('should get matrix data for UI (AC #5)', async () => {
      const response = await request(app)
        .get('/api/v1/compatibility/matrix')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('components');
      expect(response.body).toHaveProperty('rules');
      expect(response.body.components).toBeInstanceOf(Array);
      expect(response.body.rules).toBeInstanceOf(Array);
    });

    it('should filter matrix by category', async () => {
      const response = await request(app)
        .get('/api/v1/compatibility/matrix?category=Enclosure')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.components.every((c: any) => c.category === 'Enclosure')).toBe(true);
    });
  });

  describe('GET /api/v1/compatibility/:id', () => {
    beforeEach(async () => {
      testCompatibilityRule = await prisma.componentCompatibility.create({
        data: {
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
          notes: 'Test rule',
        },
      });
    });

    it('should get single compatibility rule', async () => {
      const response = await request(app)
        .get(`/api/v1/compatibility/${testCompatibilityRule.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(testCompatibilityRule.id);
      expect(response.body.componentAId).toBe(testComponentA.id);
      expect(response.body.componentBId).toBe(testComponentB.id);
    });

    it('should return 404 for non-existent rule', async () => {
      const response = await request(app)
        .get('/api/v1/compatibility/550e8400-e29b-41d4-a716-446655440000')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('PUT /api/v1/compatibility/:id', () => {
    beforeEach(async () => {
      testCompatibilityRule = await prisma.componentCompatibility.create({
        data: {
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
          notes: 'Original notes',
        },
      });
    });

    it('should update compatibility rule with Engineer role', async () => {
      const response = await request(app)
        .put(`/api/v1/compatibility/${testCompatibilityRule.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          isCompatible: false,
          notes: 'Updated notes',
        });

      expect(response.status).toBe(200);
      expect(response.body.isCompatible).toBe(false);
      expect(response.body.notes).toBe('Updated notes');
    });

    it('should reject update by Technician', async () => {
      const response = await request(app)
        .put(`/api/v1/compatibility/${testCompatibilityRule.id}`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          isCompatible: false,
        });

      expect(response.status).toBe(403);
    });
  });

  describe('DELETE /api/v1/compatibility/:id', () => {
    beforeEach(async () => {
      testCompatibilityRule = await prisma.componentCompatibility.create({
        data: {
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
        },
      });
    });

    it('should delete compatibility rule with Engineer role', async () => {
      const response = await request(app)
        .delete(`/api/v1/compatibility/${testCompatibilityRule.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(204);

      // Verify deletion
      const rule = await prisma.componentCompatibility.findUnique({
        where: { id: testCompatibilityRule.id },
      });
      expect(rule).toBeNull();
    });

    it('should reject delete by Technician', async () => {
      const response = await request(app)
        .delete(`/api/v1/compatibility/${testCompatibilityRule.id}`)
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('POST /api/v1/compatibility/export', () => {
    beforeEach(async () => {
      await prisma.componentCompatibility.create({
        data: {
          componentAId: testComponentA.id,
          componentBId: testComponentB.id,
          isCompatible: true,
          notes: 'Export test rule',
        },
      });
    });

    it('should export rules as JSON (AC #7)', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility/export?format=json')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('application/json');
      expect(response.headers['content-disposition']).toContain('attachment');
    });

    it('should export rules as CSV (AC #7)', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility/export?format=csv')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('text/csv');
    });

    it('should allow Technician to export', async () => {
      const response = await request(app)
        .post('/api/v1/compatibility/export?format=json')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
    });
  });

  describe('POST /api/v1/compatibility/import', () => {
    it('should import rules from JSON (AC #7)', async () => {
      const importData = {
        format: 'json',
        overwriteExisting: false,
        rules: [
          {
            componentASku: testComponentA.sku,
            componentBSku: testComponentC.sku,
            isCompatible: true,
            notes: 'Imported rule',
          },
        ],
      };

      const response = await request(app)
        .post('/api/v1/compatibility/import')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(importData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success');
      expect(response.body).toHaveProperty('importedCount');
      expect(response.body).toHaveProperty('errorCount');
    });

    it('should reject import by Technician', async () => {
      const importData = {
        format: 'json',
        rules: [],
      };

      const response = await request(app)
        .post('/api/v1/compatibility/import')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send(importData);

      expect(response.status).toBe(403);
    });
  });
});
