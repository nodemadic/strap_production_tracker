/**
 * Integration Tests for Strap Scrap Operations
 * Story 4.6: Scrap and Salvage Operations
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('Strap Scrap API - Story 4.6', () => {
  let engineerUser: any;
  let technicianUser: any;
  let adminUser: any;
  let engineerToken: string;
  let technicianToken: string;
  let adminToken: string;
  let testWorkflow: any;
  let testComponent: any;
  let testPCB: any;
  let testStrap: any;

  beforeEach(async () => {
    // Create test users
    const passwordHash = await bcrypt.hash('Test123!', 10);

    engineerUser = await prisma.user.create({
      data: {
        email: 'engineer-scrap-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
        email: 'technician-scrap-test@example.com',
        name: 'Technician User',
        passwordHash,
        role: 'Technician',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-scrap-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-scrap-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-scrap-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-scrap-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    // Create test workflow
    testWorkflow = await prisma.workflow.create({
      data: {
        name: 'Test Scrap Workflow',
        version: 1,
        productLine: 'Respiration',
        description: 'Test workflow for scrap operations',
        isActive: true,
        isDefault: false,
        createdBy: engineerUser.id,
        steps: [
          {
            id: 'step-1',
            name: 'Assembly',
            order: 0,
            type: 'Manual',
            description: 'Assembly step',
            estimatedDuration: 30,
            requiredResources: [],
          },
          {
            id: 'step-2',
            name: 'Testing',
            order: 1,
            type: 'QualityGate',
            description: 'Testing step',
            estimatedDuration: 15,
            requiredResources: [],
          },
        ],
      },
    });

    // Create test component
    testComponent = await prisma.component.create({
      data: {
        sku: 'TEST-SCRAP-001',
        name: 'Test Scrap Component',
        category: 'Enclosure',
        unitOfMeasure: 'piece',
        currentStock: 100,
        reorderThreshold: 10,
        isActive: true,
        metadata: { isSalvageable: true },
      },
    });

    // Create test PCB (serial number must be exactly 6 digits)
    testPCB = await prisma.pCB.create({
      data: {
        serialNumber: '900001',
        componentId: testComponent.id,
        status: 'InUse',
        testStatus: 'Pass',
        createdBy: engineerUser.id,
        history: [],
      },
    });

    // Create test strap
    testStrap = await prisma.strap.create({
      data: {
        uid: 'STR-TEST-SCRAP-001',
        workflowId: testWorkflow.id,
        workflowVersion: 1,
        workflowSnapshot: testWorkflow.steps,
        currentStepIndex: 1,
        status: 'InProgress',
        priority: 'Normal',
        pcbId: testPCB.id,
        components: [
          {
            componentId: testComponent.id,
            quantity: 1,
            allocatedAt: new Date().toISOString(),
          },
        ],
        stepHistory: [],
        startedAt: new Date(),
        createdBy: engineerUser.id,
      },
    });

    // Update PCB to point to strap
    await prisma.pCB.update({
      where: { id: testPCB.id },
      data: { currentStrapId: testStrap.uid },
    });
  });

  afterEach(async () => {
    await cleanupDatabase();
  });

  describe('POST /v1/straps/:uid/scrap', () => {
    it('should scrap strap successfully as Engineer (AC #1)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'AssemblyError',
          salvagePCB: false,
          notes: 'Test scrap operation',
        });

      expect(response.status).toBe(200);
      expect(response.body.uid).toBe(testStrap.uid);
      expect(response.body.status).toBe('Scrapped');
      expect(response.body.scrapReason).toBe('AssemblyError');
      expect(response.body.scrappedAt).toBeDefined();

      // Verify in database
      const scrapedStrap = await prisma.strap.findUnique({
        where: { uid: testStrap.uid },
      });
      expect(scrapedStrap?.status).toBe('Scrapped');
      expect(scrapedStrap?.scrapReason).toBe('AssemblyError');
    });

    it('should scrap strap and salvage PCB (AC #2, #3)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'QualityFailure',
          salvagePCB: true,
          notes: 'PCB can be reused',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('Scrapped');

      // Verify PCB was salvaged
      const salvagedPCB = await prisma.pCB.findUnique({
        where: { id: testPCB.id },
      });
      expect(salvagedPCB?.status).toBe('Salvaged');
      expect(salvagedPCB?.currentStrapId).toBeNull();
      expect(salvagedPCB?.history).toHaveLength(1);
      expect((salvagedPCB?.history as any[])[0].action).toContain('Salvaged');
    });

    it('should salvage components and update inventory (AC #4)', async () => {
      const initialStock = Number(testComponent.currentStock);

      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'Damaged',
          salvagePCB: false,
          salvageComponents: [testComponent.id],
          notes: 'Salvaging enclosure',
        });

      expect(response.status).toBe(200);

      // Verify component stock increased
      const updatedComponent = await prisma.component.findUnique({
        where: { id: testComponent.id },
      });
      expect(Number(updatedComponent?.currentStock)).toBe(initialStock + 1);

      // Verify inventory adjustment record
      const adjustment = await prisma.inventoryAdjustment.findFirst({
        where: {
          componentId: testComponent.id,
          relatedStrapId: testStrap.uid,
        },
      });
      expect(adjustment).toBeDefined();
      expect(adjustment?.adjustmentType).toBe('Increment');
      expect(adjustment?.quantityChange.toNumber()).toBe(1);
    });

    it('should enforce Engineer/Admin authorization (AC #1)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          reason: 'AssemblyError',
          salvagePCB: false,
        });

      expect(response.status).toBe(403);
    });

    it('should validate scrap reason is provided', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          salvagePCB: false,
        });

      expect(response.status).toBe(400);
    });

    it('should reject scrapping already scrapped strap', async () => {
      // First scrap
      const firstScrap = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'AssemblyError',
          salvagePCB: false,
        });

      // Ensure first scrap succeeded
      expect(firstScrap.status).toBe(200);

      // Try to scrap again
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'Other',
          salvagePCB: false,
        });

      expect(response.status).toBe(409);
      expect(response.body.error?.message).toBeDefined();
      expect(response.body.error?.message).toMatch(/already scrapped|already.*scrap/i);
    });

    it('should return 404 for non-existent strap', async () => {
      const response = await request(app)
        .post('/api/v1/straps/NONEXISTENT/scrap')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'AssemblyError',
          salvagePCB: false,
        });

      expect(response.status).toBe(404);
    });
  });

  describe('POST /v1/straps/bulk-scrap', () => {
    let testStrap2: any;

    beforeEach(async () => {
      // Create second test strap
      testStrap2 = await prisma.strap.create({
        data: {
          uid: 'STR-TEST-SCRAP-002',
          workflowId: testWorkflow.id,
          workflowVersion: 1,
          workflowSnapshot: testWorkflow.steps,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          components: [],
          stepHistory: [],
          startedAt: new Date(),
          createdBy: engineerUser.id,
        },
      });
    });

    it('should bulk scrap multiple straps successfully (AC #6)', async () => {
      const response = await request(app)
        .post('/api/v1/straps/bulk-scrap')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          strapUids: [testStrap.uid, testStrap2.uid],
          reason: 'Other',
          salvagePCB: false,
          notes: 'Bulk scrap test',
        });

      expect(response.status).toBe(200);
      expect(response.body.totalCount).toBe(2);
      expect(response.body.successCount).toBe(2);
      expect(response.body.failureCount).toBe(0);
      expect(response.body.successful).toHaveLength(2);

      // Verify both straps are scrapped
      const strap1 = await prisma.strap.findUnique({ where: { uid: testStrap.uid } });
      const strap2 = await prisma.strap.findUnique({ where: { uid: testStrap2.uid } });
      expect(strap1?.status).toBe('Scrapped');
      expect(strap2?.status).toBe('Scrapped');
    });

    it('should enforce bulk operation limit', async () => {
      // Create 51 strap UIDs (exceeds default limit of 50)
      const strapUids = Array.from({ length: 51 }, (_, i) => `STR-BULK-${i}`);

      const response = await request(app)
        .post('/api/v1/straps/bulk-scrap')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          strapUids,
          reason: 'Other',
          salvagePCB: false,
        });

      expect(response.status).toBe(400);
      // Check either message field or validation error details
      const bodyStr = JSON.stringify(response.body);
      expect(bodyStr).toContain('Cannot scrap more than');
    });

    it('should rollback on any failure in bulk operation', async () => {
      const response = await request(app)
        .post('/api/v1/straps/bulk-scrap')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          strapUids: [testStrap.uid, 'NONEXISTENT'],
          reason: 'Other',
          salvagePCB: false,
        });

      // Expect error response (either 404 for not found or 500 for internal error)
      expect([404, 500]).toContain(response.status);

      // Verify first strap was NOT scrapped (transaction rolled back)
      const strap1 = await prisma.strap.findUnique({ where: { uid: testStrap.uid } });
      expect(strap1?.status).toBe('InProgress'); // Still in original state
    });

    it('should enforce authorization for bulk scrap', async () => {
      const response = await request(app)
        .post('/api/v1/straps/bulk-scrap')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          strapUids: [testStrap.uid],
          reason: 'Other',
          salvagePCB: false,
        });

      expect(response.status).toBe(403);
    });
  });

  describe('POST /v1/straps/:uid/unscrap', () => {
    beforeEach(async () => {
      // Scrap the test strap first
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'AssemblyError',
          salvagePCB: false,
        });
    });

    it('should unscrap strap within time window (AC #7)', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/unscrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'Other',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).not.toBe('Scrapped');
      expect(response.body.scrapReason).toBeNull();
      expect(response.body.scrappedAt).toBeNull();

      // Verify in database
      const unscrappedStrap = await prisma.strap.findUnique({
        where: { uid: testStrap.uid },
      });
      expect(unscrappedStrap?.status).not.toBe('Scrapped');
      expect(unscrappedStrap?.scrapReason).toBeNull();
    });

    it('should reject unscrap outside time window', async () => {
      // Update scrappedAt to be 25 hours ago (outside 24-hour window)
      await prisma.strap.update({
        where: { uid: testStrap.uid },
        data: {
          scrappedAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
        },
      });

      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/unscrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'Other',
        });

      expect(response.status).toBe(422);
      expect(response.body.error?.message).toBeDefined();
      expect(response.body.error?.message).toMatch(/window.*elapsed|reversal window/i);
    });

    it('should reject unscrap of non-scrapped strap', async () => {
      // Create a non-scrapped strap
      const activeStrap = await prisma.strap.create({
        data: {
          uid: 'STR-ACTIVE-001',
          workflowId: testWorkflow.id,
          workflowVersion: 1,
          workflowSnapshot: testWorkflow.steps,
          currentStepIndex: 0,
          status: 'InProgress',
          priority: 'Normal',
          components: [],
          stepHistory: [],
          startedAt: new Date(),
          createdBy: engineerUser.id,
        },
      });

      const response = await request(app)
        .post(`/api/v1/straps/${activeStrap.uid}/unscrap`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'Other',
        });

      expect(response.status).toBe(400);
      expect(response.body.error?.message).toBeDefined();
      expect(response.body.error?.message).toMatch(/not scrapped|not.*scrap/i);
    });

    it('should enforce authorization for unscrap', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/unscrap`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          reason: 'Other',
        });

      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent strap', async () => {
      const response = await request(app)
        .post('/api/v1/straps/NONEXISTENT/unscrap')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          reason: 'Other',
        });

      expect(response.status).toBe(404);
    });
  });

  describe('Admin role access', () => {
    it('should allow Admin to scrap straps', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Other',
          salvagePCB: false,
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('Scrapped');
    });

    it('should allow Admin to unscrap straps', async () => {
      // First scrap
      await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/scrap`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Other',
          salvagePCB: false,
        });

      // Then unscrap
      const response = await request(app)
        .post(`/api/v1/straps/${testStrap.uid}/unscrap`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Other',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).not.toBe('Scrapped');
    });
  });
});
