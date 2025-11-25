/**
 * Integration Tests for PCB Assignment
 * Story 4.3: PCB Assignment at Production Stage
 */

import request from 'supertest';
import { prisma } from '../../../src/utils/prisma';
import { io as ioClient, Socket } from 'socket.io-client';
import { createTestUser, generateTestToken, cleanupDatabase } from '../helpers';
import { StrapStatus, StepType } from '@strap-tracker/shared/src/types';
import { PCBStatus } from '@prisma/client';
import {
  initializeWebSocketTestServer,
  getWebSocketUrl,
  WebSocketTestServer
} from '../helpers/websocket-test-server';

// Import the app
import app from '../../../src/app';

describe('PCB Assignment Integration Tests', () => {
  let authToken: string;
  let userId: string;
  let workflowId: string;
  let workflow: any; // Store workflow for workflowSnapshot
  let strapId: string;
  let strapUid: string;
  let pcbId: string;
  let wsClient: Socket;
  let wsServer: WebSocketTestServer;
  let testRunId: string; // Unique identifier for this test run
  let pcbSerial1: string;
  let pcbSerial2: string;

  // Helper to generate unique 6-digit PCB serial numbers (format: ^[0-9]{6}$)
  const generatePcbSerial = () => Math.floor(100000 + Math.random() * 900000).toString();

  beforeAll(async () => {
    // Clean database
    await cleanupDatabase();

    // Generate short unique test run identifier
    testRunId = Math.random().toString(36).substring(2, 8).toUpperCase();
    pcbSerial1 = generatePcbSerial();
    pcbSerial2 = generatePcbSerial();

    // Create test user
    const user = await createTestUser();
    userId = user.id;
    authToken = generateTestToken(userId);

    // Create test workflow with PCB assignment step
    workflow = await prisma.workflow.create({
      data: {
        name: `Test PCB Workflow ${testRunId}`,
        version: 1,
        description: 'Workflow for PCB assignment testing',
        productLine: 'Respiration',
        steps: [
          { type: StepType.Manual, name: 'Assembly', order: 0 },
          { type: StepType.Manual, name: 'Testing', order: 1 },
          { type: StepType.PCBAssignment, name: 'PCB Install', order: 2 },
          { type: StepType.Manual, name: 'Final QC', order: 3 },
        ],
        isActive: true,
        isDefault: false,
        createdBy: userId,
      },
    });
    workflowId = workflow.id;

    // Create test component
    const component = await prisma.component.create({
      data: {
        name: `Test PCB Component ${testRunId}`,
        sku: `PCB-TEST-${testRunId}`,
        category: 'PCB',
        unitCost: 100.00,
        currentStock: 100,
        reorderThreshold: 10,
        compatibilityRules: {
          requiredFirmware: '1.0.0',
        },
        createdBy: userId,
      },
    });

    // Create test strap
    const strap = await prisma.strap.create({
      data: {
        uid: `STR-${testRunId}-001`,
        workflowId,
        workflowVersion: 1,
        workflowSnapshot: workflow as any, // Full workflow object with steps
        status: StrapStatus.InProgress,
        currentStepIndex: 2, // At PCB assignment step
        priority: 'Normal',
        components: [],
        stepHistory: [],
        startedAt: new Date(),
        createdBy: userId,
      },
    });
    strapId = strap.uid;  // uid is the primary key for Strap
    strapUid = strap.uid;

    // Create available PCBs
    const pcb = await prisma.pCB.create({
      data: {
        serialNumber: pcbSerial1,
        firmwareVersion: '1.2.0',
        componentId: component.id,
        status: PCBStatus.Available,
        testStatus: 'Pass',
        history: [],
        createdBy: userId,
      },
    });
    pcbId = pcb.id;

    // Create another PCB for later tests (not assigned yet)
    await prisma.pCB.create({
      data: {
        serialNumber: pcbSerial2,
        firmwareVersion: '1.2.0',
        componentId: component.id,
        status: PCBStatus.Available,  // Available, not assigned
        testStatus: 'Pass',
        // currentStrapId: null,  // Not assigned to any strap yet
        history: [],
        createdBy: userId,
      },
    });
  });

  afterEach(async () => {
    // Clean up test-created data ONLY - preserve beforeAll data (workflow, component)
    // 1. Clear PCB relationships first
    await prisma.pCB.updateMany({
      data: { currentStrapId: null },
    });

    // 2. Delete Straps EXCEPT the original test strap created in beforeAll
    await prisma.strap.deleteMany({
      where: {
        workflowId,
        uid: { not: strapUid } // Keep the original test strap
      },
    });

    // 3. Delete PCBs EXCEPT the two created in beforeAll (pcbSerial1, pcbSerial2)
    await prisma.pCB.deleteMany({
      where: {
        AND: [
          { createdBy: userId },
          { serialNumber: { not: pcbSerial1 } },
          { serialNumber: { not: pcbSerial2 } },
        ]
      },
    });
  });

  afterAll(async () => {
    if (wsClient) {
      wsClient.disconnect();
    }
    await cleanupDatabase();
    await prisma.$disconnect();
  });

  describe('POST /api/v1/straps/:uid/assign-pcb', () => {
    it('should assign PCB to strap successfully', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${strapUid}/assign-pcb`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          pcbSerialNumber: pcbSerial1,
          notes: 'Test assignment',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.strap.pcbId).toBeTruthy();
      expect(response.body.data.pcb.serialNumber).toBe(pcbSerial1);
      expect(response.body.data.pcb.status).toBe(PCBStatus.Assigned);

      // Verify database update
      const updatedStrap = await prisma.strap.findUnique({
        where: { uid: strapId },
        include: { pcb: true },
      });
      expect(updatedStrap?.pcb?.serialNumber).toBe(pcbSerial1);
    });

    it('should detect PCB conflict when already assigned', async () => {
      // First, assign pcbSerial2 to a strap
      const strap2 = await prisma.strap.create({
        data: {
          uid: `STR-${testRunId}-002`,
          workflowId,
          workflowVersion: 1,
          workflowSnapshot: workflow as any,
          status: StrapStatus.InProgress,
          currentStepIndex: 2,
          priority: 'Normal',
          components: [],
          stepHistory: [],
          startedAt: new Date(),
          createdBy: userId,
        },
      });

      // Assign pcbSerial2 to strap2
      await prisma.pCB.update({
        where: { serialNumber: pcbSerial2 },
        data: {
          status: PCBStatus.Assigned,
          currentStrapId: strap2.uid,
        },
      });
      await prisma.strap.update({
        where: { uid: strap2.uid },
        data: { pcbId: (await prisma.pCB.findUnique({ where: { serialNumber: pcbSerial2 } }))!.id },
      });

      // Now create a third strap and try to assign the same PCB
      const strap3 = await prisma.strap.create({
        data: {
          uid: `STR-${testRunId}-002C`,
          workflowId,
          workflowVersion: 1,
          workflowSnapshot: workflow as any,
          status: StrapStatus.InProgress,
          currentStepIndex: 2,
          priority: 'Normal',
          components: [],
          stepHistory: [],
          startedAt: new Date(),
          createdBy: userId,
        },
      });

      const response = await request(app)
        .post(`/api/v1/straps/${strap3.uid}/assign-pcb`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          pcbSerialNumber: pcbSerial2, // Already assigned to strap2
        });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(response.body.error.details.conflictingStrapUid).toBe(strap2.uid);
    });

    it('should handle force scrap for conflicting PCB', async () => {
      // Create a new PCB for this test
      const component = await prisma.component.findFirst({ where: { name: { contains: testRunId } } });
      const pcbSerial3 = generatePcbSerial();
      const newPcb = await prisma.pCB.create({
        data: {
          serialNumber: pcbSerial3,
          firmwareVersion: '1.2.0',
          componentId: component!.id,
          status: PCBStatus.Available,
          testStatus: 'Pass',
          history: [],
          createdBy: userId,
        },
      });

      // Create strap that will own the PCB initially
      const strapToScrap = await prisma.strap.create({
        data: {
          uid: `STR-${testRunId}-002B`,
          workflowId,
          workflowVersion: 1,
          workflowSnapshot: workflow as any,
          status: StrapStatus.InProgress,
          currentStepIndex: 2,
          priority: 'Normal',
          components: [],
          stepHistory: [],
          startedAt: new Date(),
          createdBy: userId,
          pcbId: newPcb.id,  // Assign PCB to this strap
        },
      });

      // Update PCB to be assigned
      await prisma.pCB.update({
        where: { id: newPcb.id },
        data: {
          status: PCBStatus.Assigned,
          currentStrapId: strapToScrap.uid,
        },
      });

      // Create another strap that wants the same PCB
      const strap3 = await prisma.strap.create({
        data: {
          uid: `STR-${testRunId}-003`,
          workflowId,
          workflowVersion: 1,
          workflowSnapshot: workflow as any,
          status: StrapStatus.InProgress,
          currentStepIndex: 2,
          priority: 'Normal',
          components: [],
          stepHistory: [],
          startedAt: new Date(),
          createdBy: userId,
        },
      });

      const response = await request(app)
        .post(`/api/v1/straps/${strap3.uid}/assign-pcb`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          pcbSerialNumber: pcbSerial3,
          forceScrap: true,
          scrapReason: 'Needed for higher priority',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Verify old strap is scrapped
      const oldStrap = await prisma.strap.findUnique({
        where: { uid: strapToScrap.uid },
      });
      expect(oldStrap?.status).toBe(StrapStatus.Scrapped);
    });

    it('should return 404 for non-existent strap', async () => {
      const response = await request(app)
        .post('/api/v1/straps/STR-INVALID/assign-pcb')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          pcbSerialNumber: '123456',
        });

      expect(response.status).toBe(404);
    });

    it('should return 400 for invalid PCB serial', async () => {
      const response = await request(app)
        .post(`/api/v1/straps/${strapUid}/assign-pcb`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          pcbSerialNumber: 'INVALD',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/v1/pcbs/available', () => {
    let pcbSerial4: string;
    let pcbSerial5: string;
    let pcbSerial6: string;

    beforeEach(async () => {
      // Create more test PCBs with unique identifiers
      pcbSerial4 = generatePcbSerial();
      pcbSerial5 = generatePcbSerial();
      pcbSerial6 = generatePcbSerial();

      const component = await prisma.component.findFirst({ where: { name: { contains: testRunId } } });
      await prisma.pCB.createMany({
        data: [
          {
            serialNumber: pcbSerial4,
            firmwareVersion: '1.2.0',
            componentId: component!.id,
            status: PCBStatus.Available,
            testStatus: 'Pass',
          },
          {
            serialNumber: pcbSerial5,
            firmwareVersion: '1.2.0',
            componentId: component!.id,
            status: PCBStatus.Salvaged,
            testStatus: 'Pass',
          },
          {
            serialNumber: pcbSerial6,
            firmwareVersion: '1.2.0',
            componentId: component!.id,
            status: PCBStatus.Available,
            testStatus: 'Fail', // Should be filtered out
          },
        ],
      });
    });

    it('should return available PCBs with compatibility filtering', async () => {
      const component = await prisma.component.findFirst({ where: { name: { contains: testRunId } } });

      const response = await request(app)
        .get('/api/v1/pcbs/available')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ componentIds: [component!.id] });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);

      // Should include Available and Salvaged with Pass test status
      const pcbs = response.body.data;
      expect(pcbs.some((p: any) => p.serialNumber === pcbSerial4)).toBe(true);
      expect(pcbs.some((p: any) => p.serialNumber === pcbSerial5)).toBe(true);
      expect(pcbs.some((p: any) => p.serialNumber === pcbSerial6)).toBe(false); // Failed test
    });

    it('should return empty array when no compatible PCBs', async () => {
      const response = await request(app)
        .get('/api/v1/pcbs/available')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ componentIds: ['non-existent-id'] });

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
    });
  });

  describe('POST /api/v1/straps/batch/assign-pcbs', () => {
    let pcbSerial7: string;
    let pcbSerial8: string;
    let strapBatch1: string;
    let strapBatch2: string;

    beforeEach(async () => {
      // Generate unique serials for this test
      pcbSerial7 = generatePcbSerial();
      pcbSerial8 = generatePcbSerial();
      strapBatch1 = `STR-${testRunId}-100`;
      strapBatch2 = `STR-${testRunId}-101`;

      // Create test straps and PCBs for bulk assignment with unique identifiers
      await prisma.strap.createMany({
        data: [
          {
            uid: strapBatch1,
            workflowId,
            workflowVersion: 1,
            workflowSnapshot: workflow as any,
            status: StrapStatus.InProgress,
            currentStepIndex: 2,
            priority: 'Normal',
            components: [],
            stepHistory: [],
            startedAt: new Date(),
          },
          {
            uid: strapBatch2,
            workflowId,
            workflowVersion: 1,
            workflowSnapshot: workflow as any,
            status: StrapStatus.InProgress,
            currentStepIndex: 2,
            priority: 'Normal',
            components: [],
            stepHistory: [],
            startedAt: new Date(),
          },
        ],
      });

      const component = await prisma.component.findFirst({ where: { name: { contains: testRunId } } });
      await prisma.pCB.createMany({
        data: [
          {
            serialNumber: pcbSerial7,
            firmwareVersion: '1.2.0',
            componentId: component!.id,
            status: PCBStatus.Available,
            testStatus: 'Pass',
          },
          {
            serialNumber: pcbSerial8,
            firmwareVersion: '1.2.0',
            componentId: component!.id,
            status: PCBStatus.Available,
            testStatus: 'Pass',
          },
        ],
      });
    });

    it('should handle bulk PCB assignment successfully', async () => {
      const response = await request(app)
        .post('/api/v1/straps/batch/assign-pcbs')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          assignments: [
            { strapUid: strapBatch1, pcbSerialNumber: pcbSerial7 },
            { strapUid: strapBatch2, pcbSerialNumber: pcbSerial8 },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.successful).toHaveLength(2);
      expect(response.body.data.failed).toHaveLength(0);
    });

    it('should handle partial failures in bulk assignment', async () => {
      // Create a new available PCB for this test
      const component = await prisma.component.findFirst({ where: { name: { contains: testRunId } } });
      const pcbSerial9 = generatePcbSerial();
      await prisma.pCB.create({
        data: {
          serialNumber: pcbSerial9,
          firmwareVersion: '1.2.0',
          componentId: component!.id,
          status: PCBStatus.Available,
          testStatus: 'Pass',
        },
      });

      const response = await request(app)
        .post('/api/v1/straps/batch/assign-pcbs')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          assignments: [
            { strapUid: strapBatch1, pcbSerialNumber: pcbSerial9 }, // Will succeed (PCB available, strap already has pcbSerial7 but that should be replaced)
            { strapUid: `STR-INVALID-${testRunId}`, pcbSerialNumber: pcbSerial8 }, // Will fail (invalid strap)
          ],
        });

      expect(response.status).toBe(207); // Multi-status
      expect(response.body.data.successful).toHaveLength(1);
      expect(response.body.data.failed).toHaveLength(1);
    });

    it('should validate duplicate PCB serials in bulk request', async () => {
      const pcbSerial10 = generatePcbSerial();
      const response = await request(app)
        .post('/api/v1/straps/batch/assign-pcbs')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          assignments: [
            { strapUid: strapBatch1, pcbSerialNumber: pcbSerial10 },
            { strapUid: strapBatch2, pcbSerialNumber: pcbSerial10 }, // Duplicate
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain('Duplicate');
    });
  });

  describe('WebSocket Events for PCB Assignment', () => {
    beforeAll(async () => {
      // Initialize WebSocket test server
      wsServer = await initializeWebSocketTestServer();
    });

    beforeEach((done) => {
      // Connect to the WebSocket test server
      wsClient = ioClient(getWebSocketUrl(wsServer.port), {
        auth: { token: authToken },
        transports: ['websocket'],
      });

      wsClient.on('connect', () => {
        wsClient.emit('join-workflow', workflowId);
        done();
      });

      wsClient.on('connect_error', (error) => {
        done(error);
      });
    });

    afterEach(() => {
      if (wsClient) {
        wsClient.disconnect();
      }
    });

    afterAll(async () => {
      if (wsServer) {
        await wsServer.close();
      }
    });

    it('should broadcast strap.pcb_assigned event on successful assignment', (done) => {
      wsClient.on('strap.pcb_assigned', (event) => {
        expect(event.strapUid).toBeDefined();
        expect(event.pcbSerialNumber).toBeDefined();
        expect(event.workflowId).toBe(workflowId);
        done();
      });

      // Create a new PCB first
      const pcbSerial11 = generatePcbSerial();
      const component = prisma.component.findFirst({ where: { name: { contains: testRunId } } });
      component.then((comp) => {
        return prisma.pCB.create({
          data: {
            serialNumber: pcbSerial11,
            firmwareVersion: '1.2.0',
            componentId: comp!.id,
            status: PCBStatus.Available,
            testStatus: 'Pass',
            history: [],
            createdBy: userId,
          },
        });
      }).then(() => {
        // Create a new strap and assign PCB
        return prisma.strap.create({
          data: {
            uid: `STR-${testRunId}-200`,
            workflowId,
            workflowVersion: 1,
            workflowSnapshot: workflow as any,
            status: StrapStatus.InProgress,
            currentStepIndex: 2,
            priority: 'Normal',
            components: [],
            stepHistory: [],
            startedAt: new Date(),
            createdBy: userId,
          },
        });
      }).then((strap) => {
        return request(app)
          .post(`/api/v1/straps/${strap.uid}/assign-pcb`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            pcbSerialNumber: pcbSerial11,
          });
      });
    });
  });
});