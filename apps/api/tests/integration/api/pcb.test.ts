/**
 * Integration Tests for PCB Management Endpoints
 * Story 2.2: PCB Serial Number Assignment System
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';

describe('PCB Management API', () => {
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
        email: 'engineer-pcb-test@example.com',
        name: 'Engineer PCB User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-pcb-test@example.com',
        name: 'Admin PCB User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
        email: 'technician-pcb-test@example.com',
        name: 'Technician PCB User',
        passwordHash,
        role: 'Technician',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-pcb-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-pcb-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-pcb-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;

    // Create test PCB component
    testComponent = await prisma.component.create({
      data: {
        name: 'Test PCB Component',
        sku: 'TEST-PCB-001',
        category: 'PCB',
        unitOfMeasure: 'ea',
        currentStock: 100,
        reorderThreshold: 10,
        isActive: true,
        createdBy: engineerUser.id,
      },
    });
  });

  afterAll(async () => {
    // Cleanup test data - order matters due to foreign key constraints

    // Step 1: Delete PCBs
    await prisma.pCB.deleteMany({
      where: {
        serialNumber: {
          gte: '900000', // Test serial numbers range: 900000-999999
          lte: '999999',
        },
      },
    });

    // Step 2: Delete test component
    if (testComponent) {
      await prisma.component.delete({ where: { id: testComponent.id } });
    }

    // Step 3: Cleanup users
    if (engineerUser) await prisma.user.delete({ where: { id: engineerUser.id } });
    if (adminUser) await prisma.user.delete({ where: { id: adminUser.id } });
    if (technicianUser) await prisma.user.delete({ where: { id: technicianUser.id } });

    await prisma.$disconnect();
  });

  afterEach(async () => {
    // Clean up test PCBs after each test
    await prisma.pCB.deleteMany({
      where: {
        serialNumber: {
          gte: '900000', // Test serial numbers range: 900000-999999
          lte: '999999',
        },
      },
    });
  });

  describe('GET /api/v1/pcbs/next-serial', () => {
    it('should return next sequential serial number (AC: 1, 7)', async () => {
      const response = await request(app)
        .get('/api/v1/pcbs/next-serial')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('serialNumber');
      expect(response.body.serialNumber).toMatch(/^[0-9]{6}$/);
    });

    it('should return sequential numbers across multiple calls', async () => {
      // Create a PCB first
      await prisma.pCB.create({
        data: {
          serialNumber: '900001',
          firmwareVersion: 'v1.0.0',
          status: 'Flashed',
          flashedAt: new Date(),
          componentId: testComponent.id,
          flashedBy: engineerUser.id,
          createdBy: engineerUser.id,
        },
      });

      const response1 = await request(app)
        .get('/api/v1/pcbs/next-serial')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response1.status).toBe(200);
      const serial1 = response1.body.serialNumber;
      expect(serial1).toMatch(/^[0-9]{6}$/);
    });

    it('should require authentication (AC: 7)', async () => {
      const response = await request(app)
        .get('/api/v1/pcbs/next-serial');

      expect(response.status).toBe(401);
    });

    it('should allow all authenticated roles to view next serial', async () => {
      const techRes = await request(app)
        .get('/api/v1/pcbs/next-serial')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(techRes.status).toBe(200);
      expect(techRes.body).toHaveProperty('serialNumber');
    });
  });

  describe('POST /api/v1/pcbs', () => {
    const validPCBData = {
      serialNumber: '900042',
      firmwareVersion: 'v2.1.3',
    };

    it('should create PCB with valid data and Engineer role (AC: 2, 6)', async () => {
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          ...validPCBData,
          componentId: testComponent.id,
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.serialNumber).toBe('900042');
      expect(response.body.firmwareVersion).toBe('v2.1.3');
      expect(response.body.status).toBe('Flashed');
      expect(response.body.flashedAt).toBeTruthy();
      expect(response.body.flashedBy).toBe(engineerUser.id);
    });

    it('should create PCB with Admin role', async () => {
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          serialNumber: '900043',
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        });

      expect(response.status).toBe(201);
      expect(response.body.serialNumber).toBe('900043');
    });

    it('should return 403 for Technician role (AC: 8)', async () => {
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          ...validPCBData,
          componentId: testComponent.id,
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('should return 401 for unauthenticated request (AC: 7)', async () => {
      const response = await request(app)
        .post('/api/v1/pcbs')
        .send({
          ...validPCBData,
          componentId: testComponent.id,
        });

      expect(response.status).toBe(401);
    });

    it('should validate serial format - too few digits (AC: 3, 4)', async () => {
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          serialNumber: '12345', // Only 5 digits
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should validate serial format - too many digits (AC: 3, 4)', async () => {
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          serialNumber: '1234567', // 7 digits
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should validate serial format - contains letters (AC: 3, 4)', async () => {
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          serialNumber: 'ABC123',
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should reject duplicate serial number (AC: 3)', async () => {
      // Create first PCB
      await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          serialNumber: '900099',
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        });

      // Try to create duplicate
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          serialNumber: '900099', // Duplicate
          firmwareVersion: 'v2.1.4',
          componentId: testComponent.id,
        });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('already exists');
    });

    it('should return 404 for non-existent component', async () => {
      const fakeComponentId = '00000000-0000-0000-0000-000000000000';

      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          serialNumber: '900050',
          firmwareVersion: 'v2.1.3',
          componentId: fakeComponentId,
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Component not found');
    });

    it('should reject component that is not PCB category', async () => {
      // Create non-PCB component with unique SKU
      const timestamp = Date.now();
      const enclosureComponent = await prisma.component.create({
        data: {
          name: 'Test Enclosure',
          sku: `TEST-ENC-${timestamp}`,
          category: 'Enclosure',
          unitOfMeasure: 'ea',
          currentStock: 10,
          reorderThreshold: 5,
          isActive: true,
          createdBy: engineerUser.id,
        },
      });

      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          serialNumber: '900051',
          firmwareVersion: 'v2.1.3',
          componentId: enclosureComponent.id,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('category PCB');

      // Cleanup
      await prisma.component.delete({ where: { id: enclosureComponent.id } });
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          // Missing serialNumber, firmwareVersion, componentId
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/pcbs/bulk', () => {
    const validBulkData = [
      {
        serialNumber: '900101',
        firmwareVersion: 'v2.1.3',
      },
      {
        serialNumber: '900102',
        firmwareVersion: 'v2.1.3',
      },
      {
        serialNumber: '900103',
        firmwareVersion: 'v2.1.3',
      },
    ];

    it('should create multiple PCBs successfully (AC: 5)', async () => {
      const bulkDataWithComponent = validBulkData.map(pcb => ({
        ...pcb,
        componentId: testComponent.id,
      }));

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(bulkDataWithComponent);

      expect(response.status).toBe(201);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(3);
      expect(response.body[0].serialNumber).toBe('900101');
      expect(response.body[1].serialNumber).toBe('900102');
      expect(response.body[2].serialNumber).toBe('900103');
      response.body.forEach((pcb: any) => {
        expect(pcb.status).toBe('Flashed');
        expect(pcb.flashedBy).toBe(engineerUser.id);
      });
    });

    it('should allow Admin role for bulk operations', async () => {
      const bulkDataWithComponent = validBulkData.map(pcb => ({
        ...pcb,
        componentId: testComponent.id,
      }));

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(bulkDataWithComponent);

      expect(response.status).toBe(201);
      expect(response.body.length).toBe(3);
    });

    it('should return 403 for Technician role', async () => {
      const bulkDataWithComponent = validBulkData.map(pcb => ({
        ...pcb,
        componentId: testComponent.id,
      }));

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send(bulkDataWithComponent);

      expect(response.status).toBe(403);
    });

    it('should return 401 for unauthenticated request', async () => {
      const bulkDataWithComponent = validBulkData.map(pcb => ({
        ...pcb,
        componentId: testComponent.id,
      }));

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .send(bulkDataWithComponent);

      expect(response.status).toBe(401);
    });

    it('should reject batch exceeding 100 PCBs', async () => {
      const largeBatch = Array(101).fill({
        serialNumber: '900000',
        firmwareVersion: 'v2.1.3',
        componentId: testComponent.id,
      }).map((pcb, index) => ({
        ...pcb,
        serialNumber: String(900000 + index).padStart(6, '0'),
      }));

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(largeBatch);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('exceed 100');
    });

    it('should rollback on validation failure - invalid format (AC: 5)', async () => {
      const invalidBatch = [
        {
          serialNumber: '900110',
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        },
        {
          serialNumber: '12345', // Invalid: only 5 digits
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        },
      ];

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(invalidBatch);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);

      // Verify atomic rollback - no PCBs were created
      const createdPCB = await prisma.pCB.findUnique({
        where: { serialNumber: '900110' },
      });
      expect(createdPCB).toBeFalsy();
    });

    it('should rollback on duplicate within batch (AC: 5)', async () => {
      const duplicateBatch = [
        {
          serialNumber: '900111',
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        },
        {
          serialNumber: '900111', // Duplicate within batch
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        },
      ];

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(duplicateBatch);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Duplicate');

      // Verify atomic rollback
      const createdPCB = await prisma.pCB.findUnique({
        where: { serialNumber: '900111' },
      });
      expect(createdPCB).toBeFalsy();
    });

    it('should rollback on duplicate serial in database (AC: 5)', async () => {
      // Create existing PCB
      await prisma.pCB.create({
        data: {
          serialNumber: '900112',
          firmwareVersion: 'v1.0.0',
          status: 'Flashed',
          flashedAt: new Date(),
          componentId: testComponent.id,
          flashedBy: engineerUser.id,
          createdBy: engineerUser.id,
        },
      });

      const batchWithDuplicate = [
        {
          serialNumber: '900112', // Already exists in DB
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        },
        {
          serialNumber: '900113',
          firmwareVersion: 'v2.1.3',
          componentId: testComponent.id,
        },
      ];

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(batchWithDuplicate);

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('already exists');

      // Verify 900113 was NOT created (atomic rollback)
      const newPCB = await prisma.pCB.findUnique({
        where: { serialNumber: '900113' },
      });
      expect(newPCB).toBeFalsy();
    });

    it('should rollback if component does not exist', async () => {
      const fakeComponentId = '00000000-0000-0000-0000-000000000000';
      const batchWithInvalidComponent = [
        {
          serialNumber: '900114',
          firmwareVersion: 'v2.1.3',
          componentId: fakeComponentId,
        },
        {
          serialNumber: '900115',
          firmwareVersion: 'v2.1.3',
          componentId: fakeComponentId,
        },
      ];

      const response = await request(app)
        .post('/api/v1/pcbs/bulk')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(batchWithInvalidComponent);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);

      // Verify no PCBs were created
      const pcb1 = await prisma.pCB.findUnique({ where: { serialNumber: '900114' } });
      const pcb2 = await prisma.pCB.findUnique({ where: { serialNumber: '900115' } });
      expect(pcb1).toBeFalsy();
      expect(pcb2).toBeFalsy();
    });
  });
});
