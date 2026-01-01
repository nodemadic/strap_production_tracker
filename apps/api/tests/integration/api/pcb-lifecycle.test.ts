/**
 * Integration Tests for PCB Lifecycle Management Endpoints
 * Story 2.5: PCB Lifecycle State Management
 */

import request from 'supertest';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { PCBStatus } from '@prisma/client';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('PCB Lifecycle API', () => {
  let engineerUser: any;
  let engineerToken: string;
  let testComponent: any;
  let testPCB: any;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();


    engineerUser = await prisma.user.create({
      data: {
        username: 'engineer-lifecycle-test',
        email: 'engineer-lifecycle-test@example.com',
        name: 'Engineer Lifecycle User',
        role: 'Engineer',
        isActive: true,
      },
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-lifecycle-test@example.com', password: 'Test123!' });
    engineerToken = res.body.token;

    testComponent = await prisma.component.create({
      data: {
        name: 'Test Lifecycle PCB',
        sku: 'LIFECYCLE-PCB-001',
        category: 'PCB',
        unitOfMeasure: 'ea',
        currentStock: 100,
        reorderThreshold: 10,
        isActive: true,
        createdBy: engineerUser.username,
      },
    });

    testPCB = await prisma.pCB.create({
      data: {
        serialNumber: '999001',
        componentId: testComponent.id,
        status: PCBStatus.Flashed,
        firmwareVersion: 'v1.0.0',
        history: [],
        createdBy: engineerUser.username,
      },
    });
  });

  afterEach(async () => {
    // Cleanup after each test
    await cleanupDatabase();
  });

  describe('POST /api/v1/pcbs/:id/transition', () => {
    it('should transition PCB state successfully', async () => {
      const res = await request(app)
        .post(`/api/v1/pcbs/${testPCB.id}/transition`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ newState: PCBStatus.Available, notes: 'Test transition' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(PCBStatus.Available);

      const updated = await prisma.pCB.findUnique({ where: { id: testPCB.id } });
      const history = updated?.history as any[];
      expect(history.length).toBeGreaterThan(0);
      expect(history[0].toState).toBe(PCBStatus.Available);
      expect(history[0].userName).toBe('Engineer Lifecycle User');
    });

    it('should reject invalid state transition', async () => {
      // Create Failed PCB
      const failedPCB = await prisma.pCB.create({
        data: {
          serialNumber: '999002',
          componentId: testComponent.id,
          status: PCBStatus.Failed,
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${failedPCB.id}/transition`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ newState: PCBStatus.Assigned });

      expect(res.status).toBe(400);
      // Error is properly returned with 400 status
    });

    it('should return 404 for non-existent PCB', async () => {
      const res = await request(app)
        .post('/api/v1/pcbs/00000000-0000-0000-0000-000000000000/transition')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ newState: PCBStatus.Available });

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/v1/pcbs/bulk-transition', () => {
    it('should bulk transition multiple PCBs', async () => {
      const pcb2 = await prisma.pCB.create({
        data: {
          serialNumber: '999003',
          componentId: testComponent.id,
          status: PCBStatus.Flashed,
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post('/api/v1/pcbs/bulk-transition')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          pcbIds: [testPCB.id, pcb2.id],
          newState: PCBStatus.Available,
        });

      expect(res.status).toBe(200);
      expect(res.body.successful).toHaveLength(2);
      expect(res.body.failed).toHaveLength(0);
    });
  });

  describe('GET /api/v1/pcbs/:id/history', () => {
    it('should retrieve PCB history', async () => {
      // Add a transition
      await request(app)
        .post(`/api/v1/pcbs/${testPCB.id}/transition`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ newState: PCBStatus.Available });

      const res = await request(app)
        .get(`/api/v1/pcbs/${testPCB.id}/history`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0]).toHaveProperty('timestamp');
      expect(res.body[0]).toHaveProperty('fromState');
      expect(res.body[0]).toHaveProperty('toState');
      expect(res.body[0]).toHaveProperty('userName');
    });
  });

  describe('GET /api/v1/pcbs?status=<state>', () => {
    it('should query PCBs by state', async () => {
      const res = await request(app)
        .get('/api/v1/pcbs?status=Flashed')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.every((pcb: any) => pcb.status === PCBStatus.Flashed)).toBe(true);
      expect(res.body.pagination).toBeDefined();
    });
  });

  describe('POST /api/v1/pcbs/:id/quarantine', () => {
    it('should quarantine PCB with reason', async () => {
      // First transition to InUse so we can quarantine
      const inUsePCB = await prisma.pCB.create({
        data: {
          serialNumber: '999004',
          componentId: testComponent.id,
          status: PCBStatus.InUse,
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${inUsePCB.id}/quarantine`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ reason: 'Failed QA inspection' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(PCBStatus.Quarantined);

      const updated = await prisma.pCB.findUnique({ where: { id: inUsePCB.id } });
      expect(updated?.quarantineReason).toBe('Failed QA inspection');
    });

    it('should reject quarantine without reason', async () => {
      const inUsePCB = await prisma.pCB.create({
        data: {
          serialNumber: '999005',
          componentId: testComponent.id,
          status: PCBStatus.InUse,
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${inUsePCB.id}/quarantine`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ reason: '' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/pcbs/quarantined', () => {
    it('should search quarantined PCBs', async () => {
      const quarantinedPCB = await prisma.pCB.create({
        data: {
          serialNumber: '999006',
          componentId: testComponent.id,
          status: PCBStatus.Quarantined,
          quarantineReason: 'Component failure detected',
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .get('/api/v1/pcbs/quarantined?search=component')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.some((pcb: any) => pcb.id === quarantinedPCB.id)).toBe(true);
    });
  });

  describe('GET /api/v1/pcbs/:id/warnings', () => {
    it('should return warnings for salvaged PCB with previous strap', async () => {
      const salvagedPCB = await prisma.pCB.create({
        data: {
          serialNumber: '999007',
          componentId: testComponent.id,
          status: PCBStatus.Salvaged,
          firmwareVersion: 'v1.0.0',
          history: [
            {
              timestamp: new Date().toISOString(),
              fromState: 'Assigned',
              toState: 'InUse',
              userId: engineerUser.username,
              userName: 'Engineer User',
              strapId: 'strap-123',
            },
          ],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .get(`/api/v1/pcbs/${salvagedPCB.id}/warnings`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.hasWarning).toBe(true);
      expect(res.body.previousStraps).toContain('strap-123');
      expect(res.body.message).toContain('previously used');
    });

    it('should return no warnings for available PCB', async () => {
      const availablePCB = await prisma.pCB.create({
        data: {
          serialNumber: '999008',
          componentId: testComponent.id,
          status: PCBStatus.Available,
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .get(`/api/v1/pcbs/${availablePCB.id}/warnings`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.hasWarning).toBe(false);
      expect(res.body.previousStraps).toEqual([]);
    });
  });

  /**
   * Story 2.6: PCB Testing Dialog - Test Result Endpoint
   */
  describe('POST /api/v1/pcbs/:id/test-result', () => {
    it('should record Pass result and transition to Available', async () => {
      // Create a Flashed PCB with Pending testStatus
      const flashedPCB = await prisma.pCB.create({
        data: {
          serialNumber: '999009',
          componentId: testComponent.id,
          status: PCBStatus.Flashed,
          testStatus: 'Pending',
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${flashedPCB.id}/test-result`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ result: 'Pass', notes: 'All tests passed successfully' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(PCBStatus.Available);
      expect(res.body.testStatus).toBe('Pass');
      expect(res.body.testedAt).toBeDefined();
      expect(res.body.testedBy).toBe(engineerUser.username);

      // Verify history entry
      const updated = await prisma.pCB.findUnique({ where: { id: flashedPCB.id } });
      const history = updated?.history as any[];
      expect(history.length).toBeGreaterThan(0);
      expect(history[history.length - 1].toState).toBe(PCBStatus.Available);
      expect(history[history.length - 1].notes).toContain('Test Pass');
    });

    it('should record Fail result and transition to Failed', async () => {
      const flashedPCB = await prisma.pCB.create({
        data: {
          serialNumber: '999010',
          componentId: testComponent.id,
          status: PCBStatus.Flashed,
          testStatus: 'Pending',
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${flashedPCB.id}/test-result`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ result: 'Fail', notes: 'LED test failed' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(PCBStatus.Failed);
      expect(res.body.testStatus).toBe('Fail');
      expect(res.body.testedAt).toBeDefined();
      expect(res.body.testedBy).toBe(engineerUser.username);
    });

    it('should return 400 if PCB not in Flashed state', async () => {
      const availablePCB = await prisma.pCB.create({
        data: {
          serialNumber: '999011',
          componentId: testComponent.id,
          status: PCBStatus.Available,
          testStatus: 'Pass',
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${availablePCB.id}/test-result`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ result: 'Pass' });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain('Flashed');
    });

    it('should return 400 if testStatus not Pending', async () => {
      const testedPCB = await prisma.pCB.create({
        data: {
          serialNumber: '999012',
          componentId: testComponent.id,
          status: PCBStatus.Flashed,
          testStatus: 'Pass', // Already tested
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${testedPCB.id}/test-result`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ result: 'Pass' });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain('Pending');
    });

    it('should return 400 for invalid result value', async () => {
      const flashedPCB = await prisma.pCB.create({
        data: {
          serialNumber: '999013',
          componentId: testComponent.id,
          status: PCBStatus.Flashed,
          testStatus: 'Pending',
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${flashedPCB.id}/test-result`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ result: 'Invalid' });

      expect(res.status).toBe(400);
    });

    it('should return 404 for non-existent PCB', async () => {
      const res = await request(app)
        .post('/api/v1/pcbs/00000000-0000-0000-0000-000000000000/test-result')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ result: 'Pass' });

      expect(res.status).toBe(404);
    });

    it('should return 401 without authentication', async () => {
      const flashedPCB = await prisma.pCB.create({
        data: {
          serialNumber: '999014',
          componentId: testComponent.id,
          status: PCBStatus.Flashed,
          testStatus: 'Pending',
          firmwareVersion: 'v1.0.0',
          history: [],
          createdBy: engineerUser.username,
        },
      });

      const res = await request(app)
        .post(`/api/v1/pcbs/${flashedPCB.id}/test-result`)
        .send({ result: 'Pass' });

      expect(res.status).toBe(401);
    });
  });
});
