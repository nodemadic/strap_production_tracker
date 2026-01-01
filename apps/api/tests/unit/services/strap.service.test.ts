/**
 * Unit Tests for Strap Service
 * Story 4.1: Kanban Board Interface - Tasks 2, 3
 * Story 4.2: Strap Creation and Initialization
 * Story 4.4: Production Step Execution - Task 17
 */

import {
  getKanbanData,
  moveStrapToStep,
  generateStrapUID,
  preAllocateComponents,
  completeStep,
  blockStrap,
  unblockStrap,
  skipStep,
  undoStep,
  scrapStrap,
  bulkScrapStraps,
  unscrapStrap,
} from '../../../src/services/strap.service';
// Import checkInventoryAvailability directly from helper for proper testing
import { checkInventoryAvailability } from '../../../src/services/helpers/strap-inventory.helper';
import { prisma } from '../../../src/utils/prisma';
import { AppError } from '../../../src/utils/errors';
import { StrapStatus, Workflow, ProductLine, StepType } from '@strap-tracker/shared/src/types';
import { StrapRepository } from '../../../src/repositories/strap.repository';

// Mock dependencies
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    workflow: {
      findUnique: jest.fn(),
    },
    strap: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    strapStep: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    finishedStrap: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    pCB: {
      findMany: jest.fn(),
    },
    component: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));
jest.mock('../../../src/utils/logger');
jest.mock('../../../src/repositories/strap.repository');

// Don't mock the helper - let it use the real implementation with mocked prisma

// Mock PCBService
jest.mock('../../../src/services/pcb.service', () => ({
  PCBService: jest.fn().mockImplementation(() => ({
    findBySerial: jest.fn(),
    checkCompatibility: jest.fn(),
    updateStatus: jest.fn(),
    getAvailable: jest.fn(),
  })),
}));

describe('Strap Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetAllMocks();
  });

  describe('getKanbanData', () => {
    const mockWorkflow = {
      id: 'workflow-123',
      name: 'Test Workflow',
      version: 1,
      productLine: 'Respiration',
      steps: [
        { id: 'step-1', name: 'Assembly', order: 0, type: 'Action' },
        { id: 'step-2', name: 'Testing', order: 1, type: 'QualityGate' },
      ],
    };

    const mockStraps = [
      {
        uid: 'STRAP-001',
        workflowId: 'workflow-123',
        workflowVersion: 1,
        currentStepIndex: 0,
        status: 'InProgress',
        priority: 'Normal',
        components: [],
        pcbId: null,
        orderId: null,
        productionNotes: null,
        assignedTo: null,
        stepHistory: [],
        scrapReason: null,
        startedAt: new Date(),
        completedAt: null,
        scrappedAt: null,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        workflowSnapshot: { steps: mockWorkflow.steps },
      },
      {
        uid: 'STRAP-002',
        workflowId: 'workflow-123',
        workflowVersion: 1,
        currentStepIndex: 1,
        status: 'InProgress',
        priority: 'High',
        components: [],
        pcbId: null,
        orderId: null,
        productionNotes: null,
        assignedTo: null,
        stepHistory: [],
        scrapReason: null,
        startedAt: new Date(),
        completedAt: null,
        scrappedAt: null,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        workflowSnapshot: { steps: mockWorkflow.steps },
      },
    ];

    it('should retrieve kanban data grouped by steps', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
      (prisma.strap.findMany as jest.Mock).mockResolvedValue(mockStraps);

      const result = await getKanbanData('workflow-123');

      expect(result.workflowId).toBe('workflow-123');
      expect(result.workflowName).toBe('Test Workflow');
      expect(result.columns).toHaveLength(2);
      expect(result.columns[0].stepName).toBe('Assembly');
      expect(result.columns[0].strapCount).toBe(1);
      expect(result.columns[1].stepName).toBe('Testing');
      expect(result.columns[1].strapCount).toBe(1);
    });

    it('should apply product line filter', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([]);

      await getKanbanData('workflow-123', { productLine: 'Respiration' });

      expect(prisma.strap.findMany).toHaveBeenCalledWith({
        where: {
          workflowId: 'workflow-123',
          workflow: {
            productLine: 'Respiration',
          },
        },
        include: {
          pcb: true,
        },
        orderBy: [
          { priority: 'desc' },
          { startedAt: 'asc' },
        ],
      });
    });

    it('should apply status filter', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([]);

      await getKanbanData('workflow-123', {
        status: [StrapStatus.InProgress, StrapStatus.Blocked],
      });

      expect(prisma.strap.findMany).toHaveBeenCalledWith({
        where: {
          workflowId: 'workflow-123',
          status: { in: [StrapStatus.InProgress, StrapStatus.Blocked] },
        },
        include: {
          pcb: true,
        },
        orderBy: [
          { priority: 'desc' },
          { startedAt: 'asc' },
        ],
      });
    });

    it('should throw error when workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(getKanbanData('invalid-id')).rejects.toThrow(AppError);
      await expect(getKanbanData('invalid-id')).rejects.toMatchObject({
        statusCode: 404,
        message: 'Workflow not found',
      });
    });
  });

  describe('moveStrapToStep', () => {
    const mockWorkflow = {
      steps: [
        { id: 'step-1', name: 'Assembly', order: 0, type: 'Action' },
        { id: 'step-2', name: 'Testing', order: 1, type: 'QualityGate' },
        { id: 'step-3', name: 'PCB Assignment', order: 2, type: 'PCBAssignment' },
      ],
    };

    const mockStrap = {
      uid: 'STRAP-001',
      workflowId: 'workflow-123',
      workflowVersion: 1,
      currentStepIndex: 0,
      status: 'InProgress',
      priority: 'Normal',
      components: [],
      pcbId: null,
      orderId: null,
      productionNotes: null,
      assignedTo: null,
      stepHistory: [
        {
          stepIndex: 0,
          startedAt: new Date(),
          completedAt: null,
          completedBy: null,
          notes: null,
        },
      ],
      scrapReason: null,
      startedAt: new Date(),
      completedAt: null,
      scrappedAt: null,
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      workflowSnapshot: mockWorkflow,
    };

    it('should move strap to valid step', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);

      const mockUpdatedStrap = {
        ...mockStrap,
        currentStepIndex: 1,
        stepHistory: [
          { ...mockStrap.stepHistory[0], completedAt: new Date(), completedBy: 'user-123' },
          {
            stepIndex: 1,
            startedAt: expect.any(Date),
            completedAt: null,
            completedBy: null,
            notes: null,
          },
        ],
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return callback({
          strap: {
            update: jest.fn().mockResolvedValue(mockUpdatedStrap),
          },
        });
      });

      const result = await moveStrapToStep('STRAP-001', 1, 'Test note', 'user-123');

      expect(result.strap.currentStepIndex).toBe(1);
      expect(result.requiresPCB).toBe(false);
    });

    it('should identify when PCB is required', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);

      const mockPCBs = [
        {
          id: 'pcb-1',
          serialNumber: 'PCB-001',
          status: 'Available',
          assemblyDate: new Date(),
          testDate: null,
          isActive: true,
          metadata: {},
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      (prisma.pCB.findMany as jest.Mock).mockResolvedValue(mockPCBs);

      const mockUpdatedStrap = {
        ...mockStrap,
        currentStepIndex: 2,
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return callback({
          strap: {
            update: jest.fn().mockResolvedValue(mockUpdatedStrap),
          },
        });
      });

      const result = await moveStrapToStep('STRAP-001', 2, undefined, 'user-123');

      expect(result.requiresPCB).toBe(true);
      expect(result.availablePCBs).toHaveLength(1);
      expect(prisma.pCB.findMany).toHaveBeenCalledWith({
        where: { status: 'Available', currentStrapId: null },
        take: 10,
      });
    });

    it('should throw error for invalid step index', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);

      await expect(moveStrapToStep('STRAP-001', 99, undefined, 'user-123')).rejects.toThrow(
        AppError
      );
      await expect(moveStrapToStep('STRAP-001', 99, undefined, 'user-123')).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringContaining('Invalid step index'),
      });
    });

    it('should throw error when strap not found', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(moveStrapToStep('INVALID', 1, undefined, 'user-123')).rejects.toThrow(AppError);
      await expect(moveStrapToStep('INVALID', 1, undefined, 'user-123')).rejects.toMatchObject({
        statusCode: 404,
        message: 'Strap not found',
      });
    });

    it('should throw error for negative step index', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);

      await expect(moveStrapToStep('STRAP-001', -1, undefined, 'user-123')).rejects.toThrow(
        AppError
      );
    });
  });

  // Story 4.2 Tests
  describe('generateStrapUID - Story 4.2', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      (StrapRepository as jest.MockedClass<typeof StrapRepository>).mockClear();
      // Mock global.setTimeout to avoid actual delays in tests
      jest.spyOn(global, 'setTimeout').mockImplementation((fn: any) => {
        fn();
        return 0 as any;
      });
    });

    afterEach(() => {
      // Restore global.setTimeout
      jest.restoreAllMocks();
    });

    it('should generate UID with format STR-{YYYY}-{###}', async () => {
      const mockGetMaxUid = jest.fn().mockResolvedValue(null);
      (StrapRepository as jest.MockedClass<typeof StrapRepository>).mockImplementation(() => ({
        getMaxUid: mockGetMaxUid,
      } as any));

      // Reset and mock prisma.strap.findUnique to return null (UID doesn't exist)
      (prisma.strap.findUnique as jest.Mock).mockReset();
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(null);

      const uid = await generateStrapUID();
      const year = new Date().getFullYear();

      expect(uid).toMatch(new RegExp(`^STR-${year}-\\d{3}$`));
      expect(uid).toBe(`STR-${year}-001`);
    });

    it('should increment UID from existing max', async () => {
      const year = new Date().getFullYear();
      const mockGetMaxUid = jest.fn().mockResolvedValue(`STR-${year}-042`);
      (StrapRepository as jest.MockedClass<typeof StrapRepository>).mockImplementation(() => ({
        getMaxUid: mockGetMaxUid,
      } as any));

      // Reset and mock prisma.strap.findUnique to return null (UID doesn't exist)
      (prisma.strap.findUnique as jest.Mock).mockReset();
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(null);

      const uid = await generateStrapUID();
      expect(uid).toBe(`STR-${year}-043`);
    });
  });

  describe('checkInventoryAvailability - Story 4.2', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      // Reset the mock implementation completely
      (prisma.component.findUnique as jest.Mock).mockReset();
    });

    it('should return available=true when stock sufficient', async () => {
      (prisma.component.findUnique as jest.Mock)
        .mockResolvedValueOnce({ currentStock: 100, allocatedQuantity: 0 })
        .mockResolvedValueOnce({ currentStock: 50, allocatedQuantity: 0 });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 10 },
        { componentId: 'comp-2', quantity: 20 },
      ]);

      expect(result.available).toBe(true);
      expect(result.missing).toBeUndefined();
    });

    it('should return missing components when stock insufficient', async () => {
      // Reset and setup mock
      jest.clearAllMocks();
      (prisma.component.findUnique as jest.Mock).mockResolvedValue({
        currentStock: 5,
        allocatedQuantity: 0
      });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 10 },
      ]);

      expect(result.available).toBe(false);
      expect(result.missing).toHaveLength(1);
      expect(result.missing![0]).toEqual({ componentId: 'comp-1', shortfall: 5 });
    });

    it('should account for allocated quantity when checking availability', async () => {
      // Reset and setup mock
      jest.clearAllMocks();
      // 100 in stock but 80 allocated = only 20 available
      (prisma.component.findUnique as jest.Mock).mockResolvedValue({
        currentStock: 100,
        allocatedQuantity: 80
      });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 30 }, // Requesting 30 but only 20 available
      ]);

      expect(result.available).toBe(false);
      expect(result.missing).toHaveLength(1);
      expect(result.missing![0]).toEqual({ componentId: 'comp-1', shortfall: 10 });
    });
  });

  describe('preAllocateComponents - Story 4.2', () => {
    it('should extract components from step 0', () => {
      const workflow: Workflow = {
        id: 'wf-1',
        name: 'Test',
        version: 1,
        productLine: ProductLine.Respiration,
        steps: [{
          id: 'step-0',
          order: 0,
          name: 'Assembly',
          type: StepType.Action,
          requiredComponents: [
            { componentId: 'comp-1', quantity: 2, consumeOnComplete: true },
          ],
          estimatedDuration: 600,
        }],
        isActive: true,
        isDefault: false,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const components = preAllocateComponents(workflow);

      expect(components).toHaveLength(1);
      expect(components[0]).toEqual({
        componentId: 'comp-1',
        quantity: 2,
        consumedAt: null,
      });
    });
  });

  // Story 4.3: PCB Assignment Tests
  describe('assignPCB - Story 4.3', () => {
    const mockStrap = {
      id: 'strap-1',
      uid: 'STR-2024-001',
      status: StrapStatus.InProgress,
      currentStepIndex: 2,
      pcbId: null,
      workflow: {
        steps: [
          { type: StepType.Action, name: 'Assembly' },
          { type: StepType.Action, name: 'Testing' },
          { type: StepType.PCBAssignment, name: 'PCB Install' },
        ],
      },
      components: [],
    };

    const mockPCB = {
      id: 'pcb-1',
      serialNumber: '123456',
      status: 'Available',
      testStatus: 'Pass',
      currentStrapId: null,
      componentId: 'comp-pcb-1',
    };

    let mockPCBService: any;

    beforeEach(() => {
      const { PCBService } = require('../../../src/services/pcb.service');
      mockPCBService = {
        findBySerial: jest.fn(),
        checkCompatibility: jest.fn(),
        updateStatus: jest.fn(),
        getAvailable: jest.fn(),
      };
      (PCBService as jest.MockedClass<any>).mockImplementation(() => mockPCBService);
    });

    it('should assign PCB to strap successfully', async () => {
      const assignPCB = require('../../../src/services/strap.service').assignPCB;

      mockPCBService.findBySerial.mockResolvedValue(mockPCB);
      mockPCBService.checkCompatibility.mockResolvedValue(true);
      mockPCBService.updateStatus.mockResolvedValue({
        ...mockPCB,
        status: 'Assigned',
        currentStrapId: 'strap-1',
        history: [{
          timestamp: new Date().toISOString(),
          action: 'assigned',
          strapId: 'strap-1',
          userId: 'user-123',
        }],
      });

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);

      const updatedStrap = {
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { ...mockPCB, status: 'Assigned', currentStrapId: 'strap-1' },
      };

      (prisma.strap.update as jest.Mock).mockResolvedValue(updatedStrap);

      const result = await assignPCB('STR-2024-001', {
        pcbSerialNumber: '123456',
        notes: 'Test assignment',
      }, 'user-123');

      expect(mockPCBService.findBySerial).toHaveBeenCalledWith('123456', undefined);
      expect(mockPCBService.checkCompatibility).toHaveBeenCalledWith('comp-pcb-1', [], undefined);
      expect(mockPCBService.updateStatus).toHaveBeenCalledWith('pcb-1', 'Assigned', 'STR-2024-001', 'user-123', undefined);
      expect(result.strap.pcbId).toBe('pcb-1');
      expect(result.strap.pcb.status).toBe('Assigned');
    });

    it('should detect PCB conflict when already assigned', async () => {
      const assignPCB = require('../../../src/services/strap.service').assignPCB;

      const conflictingPCB = {
        ...mockPCB,
        currentStrapId: 'strap-other',
        status: 'Assigned',
        currentStrap: {
          uid: 'STR-2024-999',
          status: StrapStatus.InProgress,
        },
      };

      mockPCBService.findBySerial.mockResolvedValue(conflictingPCB);

      await expect(
        assignPCB('STR-2024-001', { pcbSerialNumber: '123456' }, 'user-123')
      ).rejects.toThrow(AppError);

      expect(mockPCBService.findBySerial).toHaveBeenCalledWith('123456', undefined);
      expect(mockPCBService.checkCompatibility).not.toHaveBeenCalled();
      expect(mockPCBService.updateStatus).not.toHaveBeenCalled();
    });

    it('should handle force scrap option for conflicting PCB', async () => {
      const assignPCB = require('../../../src/services/strap.service').assignPCB;
      const scrapStrap = require('../../../src/services/strap.service').scrapStrap;

      // Mock scrapStrap function
      jest.mock('../../../src/services/strap.service', () => {
        const actualModule = jest.requireActual('../../../src/services/strap.service');
        return {
          ...actualModule,
          scrapStrap: jest.fn().mockResolvedValue(undefined),
        };
      });

      const conflictingPCB = {
        ...mockPCB,
        currentStrapId: 'strap-other',
        status: 'Assigned',
        currentStrap: {
          uid: 'STR-2024-999',
          status: StrapStatus.InProgress,
        },
      };

      mockPCBService.findBySerial.mockResolvedValue(conflictingPCB);
      mockPCBService.checkCompatibility.mockResolvedValue(true);
      mockPCBService.updateStatus.mockResolvedValue({
        ...mockPCB,
        status: 'Assigned',
        currentStrapId: 'strap-1',
      });

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);

      const updatedStrap = {
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { ...mockPCB, status: 'Assigned', currentStrapId: 'strap-1' },
      };

      (prisma.strap.update as jest.Mock).mockResolvedValue(updatedStrap);

      const result = await assignPCB('STR-2024-001', {
        pcbSerialNumber: '123456',
        forceScrap: true,
        scrapReason: 'PCB needed for priority production',
      }, 'user-123');

      expect(result.strap.pcbId).toBe('pcb-1');
      expect(mockPCBService.updateStatus).toHaveBeenCalled();
    });

    it('should validate PCB compatibility', async () => {
      const assignPCB = require('../../../src/services/strap.service').assignPCB;

      const incompatiblePCB = {
        ...mockPCB,
        component: {
          compatibilityRules: {
            requiredFirmware: '2.0.0',
          },
        },
      };

      const strapWithComponents = {
        ...mockStrap,
        components: [
          { componentId: 'comp-1', quantity: 1 },
          { componentId: 'comp-2', quantity: 2 },
        ],
      };

      mockPCBService.findBySerial.mockResolvedValue(incompatiblePCB);
      mockPCBService.checkCompatibility.mockResolvedValue(false);

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(strapWithComponents);

      await expect(
        assignPCB('STR-2024-001', { pcbSerialNumber: '123456' }, 'user-123')
      ).rejects.toThrow(AppError);

      expect(mockPCBService.checkCompatibility).toHaveBeenCalledWith('comp-pcb-1', ['comp-1', 'comp-2'], undefined);
    });

    it('should update PCB history on assignment', async () => {
      const assignPCB = require('../../../src/services/strap.service').assignPCB;

      const pcbWithHistory = {
        ...mockPCB,
        history: [
          {
            timestamp: new Date().toISOString(),
            action: 'assigned',
            strapId: 'strap-1',
            userId: 'user-123',
          },
        ],
      };

      mockPCBService.findBySerial.mockResolvedValue(mockPCB);
      mockPCBService.checkCompatibility.mockResolvedValue(true);
      mockPCBService.updateStatus.mockResolvedValue(pcbWithHistory);

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);

      const updatedStrap = {
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: pcbWithHistory,
      };

      (prisma.strap.update as jest.Mock).mockResolvedValue(updatedStrap);

      const result = await assignPCB('STR-2024-001', {
        pcbSerialNumber: '123456',
      }, 'user-123');

      expect(mockPCBService.updateStatus).toHaveBeenCalledWith('pcb-1', 'Assigned', 'STR-2024-001', 'user-123', undefined);
      expect(result.strap.pcb.history).toBeDefined();
      expect(result.strap.pcb.history).toHaveLength(1);
      expect(result.strap.pcb.history[0].action).toBe('assigned');
    });
  });

  describe('bulkAssignPCBs - Story 4.3', () => {
    let mockPCBService: any;

    beforeEach(() => {
      const { PCBService } = require('../../../src/services/pcb.service');
      mockPCBService = {
        findBySerial: jest.fn(),
        checkCompatibility: jest.fn(),
        updateStatus: jest.fn(),
        getAvailable: jest.fn(),
      };
      (PCBService as jest.MockedClass<any>).mockImplementation(() => mockPCBService);
    });

    it('should handle bulk PCB assignment successfully', async () => {
      const bulkAssignPCBs = require('../../../src/services/strap.service').bulkAssignPCBs;

      // Mock PCBService for successful assignments
      mockPCBService.findBySerial
        .mockResolvedValueOnce({ id: 'pcb-1', serialNumber: '123456', status: 'Available', componentId: 'comp-1' })
        .mockResolvedValueOnce({ id: 'pcb-2', serialNumber: '123457', status: 'Available', componentId: 'comp-1' });
      mockPCBService.checkCompatibility.mockResolvedValue(true);
      mockPCBService.updateStatus.mockResolvedValue({ status: 'Assigned' });

      (prisma.strap.findUnique as jest.Mock)
        .mockResolvedValueOnce({ uid: 'STR-2024-001', components: [] })
        .mockResolvedValueOnce({ uid: 'STR-2024-002', components: [] });
      (prisma.strap.update as jest.Mock).mockResolvedValue({});

      const assignments = [
        { strapUID: 'STR-2024-001', pcbSerialNumber: '123456' },
        { strapUID: 'STR-2024-002', pcbSerialNumber: '123457' },
      ];

      const result = await bulkAssignPCBs(assignments, 'user-123');

      expect(result.successful).toHaveLength(2);
      expect(result.successful[0].strapUID).toBe('STR-2024-001');
      expect(result.successful[1].strapUID).toBe('STR-2024-002');
      expect(result.failed).toHaveLength(0);
    });

    it('should handle partial failures in bulk assignment', async () => {
      const bulkAssignPCBs = require('../../../src/services/strap.service').bulkAssignPCBs;

      // Mock PCBService - first succeeds, second fails
      mockPCBService.findBySerial
        .mockResolvedValueOnce({ id: 'pcb-1', serialNumber: '123456', status: 'Available', componentId: 'comp-1' })
        .mockResolvedValueOnce(null); // PCB not found
      mockPCBService.checkCompatibility.mockResolvedValue(true);
      mockPCBService.updateStatus.mockResolvedValue({ status: 'Assigned' });

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue({ uid: 'STR-2024-001', components: [] });
      (prisma.strap.update as jest.Mock).mockResolvedValue({});

      const assignments = [
        { strapUID: 'STR-2024-001', pcbSerialNumber: '123456' },
        { strapUID: 'STR-2024-002', pcbSerialNumber: '999999' }, // Will fail
      ];

      const result = await bulkAssignPCBs(assignments, 'user-123');

      expect(result.successful).toHaveLength(1);
      expect(result.successful[0].strapUID).toBe('STR-2024-001');
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].strapUID).toBe('STR-2024-002');
      expect(result.failed[0].error).toContain('not found');
    });

    it('should validate all PCBs before starting transaction', async () => {
      const bulkAssignPCBs = require('../../../src/services/strap.service').bulkAssignPCBs;

      // Test with missing fields
      const assignments = [
        { strapUID: '', pcbSerialNumber: '123456' },
        { strapUID: 'STR-2024-002', pcbSerialNumber: '' },
      ];

      const result = await bulkAssignPCBs(assignments, 'user-123');

      expect(result.failed).toHaveLength(2);
      expect(result.failed[0].error).toBe('Missing required fields');
      expect(result.failed[1].error).toBe('Missing required fields');
      expect(result.successful).toHaveLength(0);
    });
  });

  // Story 4.4: Step Execution Tests - Task 17
  describe('completeStep - Story 4.4', () => {
    let mockWorkflow: any;
    let mockStrap: any;

    beforeEach(() => {
      jest.clearAllMocks();

      mockWorkflow = {
        steps: [
          { id: 'step-0', order: 0, name: 'Assembly', type: 'Action', requiredComponents: [{ componentId: 'comp-1', quantity: 1, consumeOnComplete: true }], estimatedDuration: 600 },
          { id: 'step-1', order: 1, name: 'Testing', type: 'Action', requiredComponents: [], estimatedDuration: 300 },
          { id: 'step-2', order: 2, name: 'Final QC', type: 'QualityGate', requiredComponents: [], estimatedDuration: 180 },
        ],
      };

      mockStrap = {
        uid: 'STR-2024-001',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        currentStepIndex: 0,
        status: 'InProgress',
        priority: 'Normal',
        components: [],
        pcbId: null,
        orderId: null,
        productionNotes: null,
        assignedTo: null,
        stepHistory: [{
          stepIndex: 0,
          startedAt: new Date(Date.now() - 600000), // Started 10 minutes ago
          completedAt: null,
          completedBy: null,
          notes: null,
        }],
        scrapReason: null,
        startedAt: new Date(),
        completedAt: null,
        scrappedAt: null,
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        workflowSnapshot: mockWorkflow,
      };

      // Mock inventory service
      jest.mock('../../../src/services/inventory.service', () => ({
        consumeStepResources: jest.fn().mockResolvedValue(undefined),
        revertStepConsumption: jest.fn().mockResolvedValue(undefined),
      }));

      // Mock inventory helper
      jest.mock('../../../src/services/helpers/strap-inventory.helper', () => ({
        deallocateComponents: jest.fn().mockResolvedValue(undefined),
        allocateComponents: jest.fn().mockResolvedValue(undefined),
        checkInventoryAvailability: jest.fn().mockResolvedValue({ available: true }),
      }));
    });

    it('should complete step successfully with resource consumption (AC #1)', async () => {
      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(mockStrap),
            update: jest.fn().mockResolvedValue({
              ...mockStrap,
              currentStepIndex: 1,
              stepHistory: [
                { ...mockStrap.stepHistory[0], completedAt: new Date(), completedBy: 'user-123', duration: 600000 },
                { stepIndex: 1, startedAt: new Date(), completedAt: null, completedBy: null, notes: null },
              ],
            }),
          },
          strapStep: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'step-record-1',
              strapUid: 'STR-2024-001',
              stepIndex: 0,
              startedAt: mockStrap.stepHistory[0].startedAt,
              completedAt: null,
            }),
            update: jest.fn().mockResolvedValue({
              id: 'step-record-1',
              completedAt: new Date(),
              completedBy: 'user-123',
            }),
            create: jest.fn().mockResolvedValue({
              id: 'step-record-2',
              strapUid: 'STR-2024-001',
              stepIndex: 1,
              startedAt: new Date(),
            }),
          },
        };
        return callback(mockTx);
      });

      const result = await completeStep('STR-2024-001', 'Test notes', undefined, 'user-123');

      expect(result.currentStepIndex).toBe(1);
      expect(result.status).toBe('InProgress');
    });

    it('should calculate and record step duration (AC #2)', async () => {
      const completeStep = require('../../../src/services/strap.service').completeStep;

      const startTime = Date.now() - 900000; // Started 15 minutes ago
      const strapWithTiming = {
        ...mockStrap,
        stepHistory: [{
          stepIndex: 0,
          startedAt: new Date(startTime),
          completedAt: null,
          completedBy: null,
          notes: null,
        }],
      };

      let capturedStepHistory: any;

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(strapWithTiming),
            update: jest.fn().mockImplementation(({ data }) => {
              capturedStepHistory = data.stepHistory;
              return Promise.resolve({
                ...strapWithTiming,
                currentStepIndex: 1,
                stepHistory: data.stepHistory,
              });
            }),
          },
          strapStep: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'step-record-1',
              strapUid: 'STR-2024-001',
              stepIndex: 0,
              startedAt: new Date(startTime),
              completedAt: null,
            }),
            update: jest.fn().mockResolvedValue({}),
            create: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      await completeStep('STR-2024-001', undefined, undefined, 'user-123');

      // Check that duration was calculated
      expect(capturedStepHistory[0].duration).toBeGreaterThan(0);
      expect(capturedStepHistory[0].duration).toBeLessThanOrEqual(900000 + 1000); // Allow 1s margin
    });

    it('should save notes in stepHistory (AC #3)', async () => {
      const completeStep = require('../../../src/services/strap.service').completeStep;

      let capturedStepHistory: any;

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(mockStrap),
            update: jest.fn().mockImplementation(({ data }) => {
              capturedStepHistory = data.stepHistory;
              return Promise.resolve({
                ...mockStrap,
                currentStepIndex: 1,
                stepHistory: data.stepHistory,
              });
            }),
          },
          strapStep: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'step-record-1',
              strapUid: 'STR-2024-001',
              stepIndex: 0,
              startedAt: mockStrap.stepHistory[0].startedAt,
              completedAt: null,
            }),
            update: jest.fn().mockResolvedValue({}),
            create: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const testNotes = 'Component installed successfully';
      await completeStep('STR-2024-001', testNotes, undefined, 'user-123');

      expect(capturedStepHistory[0].notes).toBe(testNotes);
    });

    it('should fail when strap is blocked', async () => {
      const completeStep = require('../../../src/services/strap.service').completeStep;

      const blockedStrap = { ...mockStrap, status: 'Blocked', productionNotes: 'Missing component' };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(blockedStrap),
          },
        };
        return callback(mockTx);
      });

      await expect(completeStep('STR-2024-001', undefined, undefined, 'user-123')).rejects.toThrow(AppError);
      await expect(completeStep('STR-2024-001', undefined, undefined, 'user-123')).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringContaining('blocked'),
      });
    });

    it('should mark strap as Complete on final step', async () => {
      const completeStep = require('../../../src/services/strap.service').completeStep;

      const finalStepStrap = {
        ...mockStrap,
        currentStepIndex: 2, // Last step
        stepHistory: [{
          stepIndex: 2,
          startedAt: new Date(),
          completedAt: null,
          completedBy: null,
          notes: null,
        }],
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(finalStepStrap),
            update: jest.fn().mockResolvedValue({
              ...finalStepStrap,
              status: 'Complete',
              completedAt: new Date(),
            }),
          },
        };
        return callback(mockTx);
      });

      const result = await completeStep('STR-2024-001', undefined, undefined, 'user-123');

      expect(result.status).toBe('Complete');
      expect(result.completedAt).toBeDefined();
    });
  });

  describe('blockStrap - Story 4.4', () => {
    const mockStrap = {
      uid: 'STR-2024-001',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 0,
      status: 'InProgress',
      priority: 'Normal',
      components: [],
      pcbId: null,
      orderId: null,
      productionNotes: null,
      assignedTo: null,
      stepHistory: [{
        stepIndex: 0,
        startedAt: new Date(),
        completedAt: null,
        completedBy: null,
        notes: null,
      }],
      scrapReason: null,
      startedAt: new Date(),
      completedAt: null,
      scrappedAt: null,
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      workflowSnapshot: { steps: [] },
    };

    it('should update status to Blocked and record reason (AC #4)', async () => {
      const blockStrap = require('../../../src/services/strap.service').blockStrap;

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({
        ...mockStrap,
        status: 'Blocked',
        productionNotes: 'Missing PCB',
      });

      const result = await blockStrap('STR-2024-001', 'Missing PCB', 'user-123');

      expect(result.status).toBe('Blocked');
      expect(result.productionNotes).toBe('Missing PCB');
    });

    it('should throw error when strap not found', async () => {
      const blockStrap = require('../../../src/services/strap.service').blockStrap;

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(blockStrap('INVALID-UID', 'Test reason', 'user-123')).rejects.toThrow(AppError);
      await expect(blockStrap('INVALID-UID', 'Test reason', 'user-123')).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe('unblockStrap - Story 4.4', () => {
    const mockBlockedStrap = {
      uid: 'STR-2024-001',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 0,
      status: 'Blocked',
      priority: 'Normal',
      components: [],
      pcbId: null,
      orderId: null,
      productionNotes: 'Missing PCB',
      assignedTo: null,
      stepHistory: [{
        stepIndex: 0,
        startedAt: new Date(),
        completedAt: null,
        completedBy: null,
        notes: null,
        blockReason: 'Missing PCB',
      }],
      scrapReason: null,
      startedAt: new Date(),
      completedAt: null,
      scrappedAt: null,
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      workflowSnapshot: { steps: [] },
    };

    it('should change status from Blocked to InProgress (AC #4)', async () => {
      const unblockStrap = require('../../../src/services/strap.service').unblockStrap;

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockBlockedStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({
        ...mockBlockedStrap,
        status: 'InProgress',
      });

      const result = await unblockStrap('STR-2024-001', 'PCB now available', 'user-123');

      expect(result.status).toBe('InProgress');
    });

    it('should fail when strap is not blocked', async () => {
      const unblockStrap = require('../../../src/services/strap.service').unblockStrap;

      const inProgressStrap = { ...mockBlockedStrap, status: 'InProgress' };
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(inProgressStrap);

      await expect(unblockStrap('STR-2024-001', 'Test notes', 'user-123')).rejects.toThrow(AppError);
      await expect(unblockStrap('STR-2024-001', 'Test notes', 'user-123')).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringContaining('not blocked'),
      });
    });
  });

  describe('skipStep - Story 4.4', () => {
    const mockWorkflow = {
      steps: [
        { id: 'step-0', order: 0, name: 'Assembly', type: 'Action' },
        { id: 'step-1', order: 1, name: 'Testing', type: 'Action' },
      ],
    };

    const mockStrap = {
      uid: 'STR-2024-001',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 0,
      status: 'InProgress',
      priority: 'Normal',
      components: [],
      pcbId: null,
      orderId: null,
      productionNotes: null,
      assignedTo: null,
      stepHistory: [{
        stepIndex: 0,
        startedAt: new Date(),
        completedAt: null,
        completedBy: null,
        notes: null,
      }],
      scrapReason: null,
      startedAt: new Date(),
      completedAt: null,
      scrappedAt: null,
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      workflowSnapshot: mockWorkflow,
    };

    it('should advance without resource consumption (AC #5)', async () => {
      const skipStep = require('../../../src/services/strap.service').skipStep;

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({
        ...mockStrap,
        currentStepIndex: 1,
      });

      const result = await skipStep('STR-2024-001', 'Equipment unavailable', 'user-123', 'Engineer');

      expect(result.currentStepIndex).toBe(1);
    });

    it('should fail without proper authorization (AC #5)', async () => {
      const skipStep = require('../../../src/services/strap.service').skipStep;

      await expect(skipStep('STR-2024-001', 'Test reason', 'user-123', 'Technician')).rejects.toThrow(AppError);
      await expect(skipStep('STR-2024-001', 'Test reason', 'user-123', 'Technician')).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Engineer|Admin/),
      });
    });

    it('should allow Engineer role to skip step', async () => {
      const skipStep = require('../../../src/services/strap.service').skipStep;

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({
        ...mockStrap,
        currentStepIndex: 1,
      });

      const result = await skipStep('STR-2024-001', 'Test skip', 'user-123', 'Engineer');
      expect(result).toBeDefined();
    });

    it('should allow Admin role to skip step', async () => {
      const skipStep = require('../../../src/services/strap.service').skipStep;

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({
        ...mockStrap,
        currentStepIndex: 1,
      });

      const result = await skipStep('STR-2024-001', 'Test skip', 'user-123', 'Admin');
      expect(result).toBeDefined();
    });
  });

  describe('undoStep - Story 4.4', () => {
    const mockWorkflow = {
      steps: [
        { id: 'step-0', order: 0, name: 'Assembly', type: 'Action', requiredComponents: [{ componentId: 'comp-1', quantity: 1, consumeOnComplete: true }] },
        { id: 'step-1', order: 1, name: 'Testing', type: 'Action' },
      ],
    };

    const mockStrap = {
      uid: 'STR-2024-001',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 1,
      status: 'InProgress',
      priority: 'Normal',
      components: [],
      pcbId: null,
      orderId: null,
      productionNotes: null,
      assignedTo: null,
      stepHistory: [
        {
          stepIndex: 0,
          startedAt: new Date(Date.now() - 900000),
          completedAt: new Date(Date.now() - 300000), // Completed 5 minutes ago
          completedBy: 'user-123',
          notes: null,
        },
        {
          stepIndex: 1,
          startedAt: new Date(Date.now() - 300000),
          completedAt: null,
          completedBy: null,
          notes: null,
        },
      ],
      scrapReason: null,
      startedAt: new Date(),
      completedAt: null,
      scrappedAt: null,
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      workflowSnapshot: mockWorkflow,
    };

    beforeEach(() => {
      process.env.UNDO_TIME_WINDOW_MINUTES = '30';
      jest.clearAllMocks();
      // Mock inventory service
      jest.mock('../../../src/services/inventory.service', () => ({
        revertStepConsumption: jest.fn().mockResolvedValue(undefined),
      }));
    });

    it('should revert inventory and stepIndex (AC #6)', async () => {
      const undoStep = require('../../../src/services/strap.service').undoStep;

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(mockStrap),
            update: jest.fn().mockResolvedValue({
              ...mockStrap,
              currentStepIndex: 0,
            }),
          },
          strapStep: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'step-record-1',
              strapUid: 'STR-2024-001',
              stepIndex: 1,
              startedAt: new Date(),
              completedAt: null,
            }),
            update: jest.fn().mockResolvedValue({}),
            create: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const result = await undoStep('STR-2024-001', 'Mistake in assembly', 'user-123');

      expect(result.currentStepIndex).toBe(0);
    });

    it('should fail when outside time window (AC #6)', async () => {
      const undoStep = require('../../../src/services/strap.service').undoStep;

      const oldStrap = {
        ...mockStrap,
        stepHistory: [
          {
            stepIndex: 0,
            startedAt: new Date(Date.now() - 7200000),
            completedAt: new Date(Date.now() - 3600000), // Completed 60 minutes ago (outside 30 min window)
            completedBy: 'user-123',
            notes: null,
          },
          {
            stepIndex: 1,
            startedAt: new Date(Date.now() - 3600000),
            completedAt: null,
            completedBy: null,
            notes: null,
          },
        ],
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(oldStrap),
          },
        };
        return callback(mockTx);
      });

      await expect(undoStep('STR-2024-001', 'Test undo', 'user-123')).rejects.toThrow(AppError);
      await expect(undoStep('STR-2024-001', 'Test undo', 'user-123')).rejects.toMatchObject({
        statusCode: 422,
        message: expect.stringContaining('Time window expired'),
      });
    });

    it('should fail when at step 0', async () => {
      const undoStep = require('../../../src/services/strap.service').undoStep;

      const step0Strap = {
        ...mockStrap,
        currentStepIndex: 0,
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(step0Strap),
          },
        };
        return callback(mockTx);
      });

      await expect(undoStep('STR-2024-001', 'Test undo', 'user-123')).rejects.toThrow(AppError);
      await expect(undoStep('STR-2024-001', 'Test undo', 'user-123')).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringContaining('first step'),
      });
    });
  });

  /**
   * Story 4.5: Strap Completion and Inventory Entry
   * Tests for completeStrap(), quarantineStrap(), and getFinishedInventory()
   */
  describe('completeStrap - Story 4.5', () => {
    const mockStrap = {
      uid: 'STR-2024-001',
      workflowId: 'wf-123',
      status: 'InProgress' as StrapStatus,
      currentStepIndex: 2, // On final step (0, 1, 2)
      startedAt: new Date(Date.now() - 3600000), // Started 1 hour ago
      completedAt: null,
      components: [{ componentId: 'comp-1', quantity: 2 }],
      pcbId: 'pcb-123',
      stepHistory: [
        { stepIndex: 0, startedAt: new Date(Date.now() - 3600000), completedAt: new Date(Date.now() - 3000000) },
        { stepIndex: 1, startedAt: new Date(Date.now() - 3000000), completedAt: new Date(Date.now() - 1800000) },
        { stepIndex: 2, startedAt: new Date(Date.now() - 1800000), completedAt: null },
      ],
      workflowSnapshot: {
        name: 'Test Workflow',
        steps: [
          { index: 0, name: 'Step 1' },
          { index: 1, name: 'Step 2' },
          { index: 2, name: 'Step 3' }, // Final step
        ],
      },
    };

    it('should complete strap on final step with quality check (AC #1, #2, #3, #4)', async () => {
      const { completeStrap } = require('../../../src/services/strap.service');

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(mockStrap),
            update: jest.fn().mockResolvedValue({
              ...mockStrap,
              status: 'Complete',
              completedAt: new Date(),
            }),
          },
          finishedStrap: {
            create: jest.fn().mockResolvedValue({
              strapUid: mockStrap.uid,
              completedAt: new Date(),
              qualityVerifiedBy: 'user-123',
              isAvailableForOrders: true,
            }),
          },
          pCB: {
            update: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const result = await completeStrap('STR-2024-001', true, 'user-123');

      expect(result.status).toBe('Complete');
      expect(result.completedAt).toBeTruthy();
    });

    it('should allow completion from any step when QC confirmed (AC #1)', async () => {
      // Service was updated to allow completion from any step as long as QC is confirmed
      // Component consumption happens during moveStrapToStep, not at completion
      const { completeStrap } = require('../../../src/services/strap.service');

      const midStepStrap = {
        ...mockStrap,
        currentStepIndex: 1, // Not on final step - but should still work
        status: 'InProgress',
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(midStepStrap),
            update: jest.fn().mockResolvedValue({
              ...midStepStrap,
              status: 'Complete',
              completedAt: new Date(),
            }),
          },
          finishedStrap: {
            create: jest.fn().mockResolvedValue({
              strapUid: midStepStrap.uid,
              completedAt: new Date(),
              qualityVerifiedBy: 'user-123',
              isAvailableForOrders: true,
            }),
          },
          pCB: {
            update: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const result = await completeStrap('STR-2024-001', true, 'user-123');
      expect(result.status).toBe('Complete');
    });

    it('should fail without quality check confirmation (AC #2)', async () => {
      const { completeStrap } = require('../../../src/services/strap.service');

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(mockStrap),
          },
        };
        return callback(mockTx);
      });

      await expect(completeStrap('STR-2024-001', false, 'user-123')).rejects.toThrow(AppError);
      await expect(completeStrap('STR-2024-001', false, 'user-123')).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringMatching(/quality.*check/i),
      });
    });

    it('should update PCB status to InUse if assigned', async () => {
      const { completeStrap } = require('../../../src/services/strap.service');

      const pcbUpdateMock = jest.fn().mockResolvedValue({});

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(mockStrap),
            update: jest.fn().mockResolvedValue({
              ...mockStrap,
              status: 'Complete',
              completedAt: new Date(),
            }),
          },
          finishedStrap: {
            create: jest.fn().mockResolvedValue({}),
          },
          pCB: {
            update: pcbUpdateMock,
          },
        };
        return callback(mockTx);
      });

      await completeStrap('STR-2024-001', true, 'user-123');

      expect(pcbUpdateMock).toHaveBeenCalledWith({
        where: { id: 'pcb-123' },
        data: expect.objectContaining({
          status: 'InUse',
        }),
      });
    });
  });

  describe('quarantineStrap - Story 4.5', () => {
    const mockStrap = {
      uid: 'STR-2024-001',
      workflowId: 'wf-123',
      status: 'InProgress' as StrapStatus,
      currentStepIndex: 1,
      startedAt: new Date(),
      completedAt: null,
      components: [],
      pcbId: 'pcb-123',
      stepHistory: [],
      workflowSnapshot: { steps: [] },
    };

    beforeEach(() => {
      // Mock metrics service
      jest.mock('../../../src/services/metrics.service', () => ({
        metricsService: {
          calculateCompletionMetrics: jest.fn().mockResolvedValue({
            totalDuration: 3600000,
            stepDurations: [],
          }),
        },
      }));
    });

    it('should quarantine strap and mark unavailable (AC #7)', async () => {
      const { quarantineStrap } = require('../../../src/services/strap.service');

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(mockStrap),
            update: jest.fn().mockResolvedValue({
              ...mockStrap,
              status: 'Complete',
            }),
          },
          finishedStrap: {
            create: jest.fn().mockResolvedValue({
              strapUid: mockStrap.uid,
              isAvailableForOrders: false,
              quarantineReason: 'Quality Issue',
            }),
          },
          pCB: {
            update: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const result = await quarantineStrap('STR-2024-001', 'Quality Issue', 'Defect found', 'user-123', null);

      expect(result.status).toBe('Complete');
    });

    it('should update PCB status to Quarantined if assigned (AC #7)', async () => {
      const { quarantineStrap } = require('../../../src/services/strap.service');

      const pcbUpdateMock = jest.fn().mockResolvedValue({});

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(mockStrap),
            update: jest.fn().mockResolvedValue({
              ...mockStrap,
              status: 'Complete',
            }),
          },
          finishedStrap: {
            create: jest.fn().mockResolvedValue({}),
          },
          pCB: {
            update: pcbUpdateMock,
          },
        };
        return callback(mockTx);
      });

      await quarantineStrap('STR-2024-001', 'PCB Failure', 'PCB defective', 'user-123', null);

      expect(pcbUpdateMock).toHaveBeenCalledWith({
        where: { id: 'pcb-123' },
        data: expect.objectContaining({
          status: 'Quarantined',
        }),
      });
    });

    it('should allow quarantine from any step (AC #7)', async () => {
      const { quarantineStrap } = require('../../../src/services/strap.service');

      const earlyStepStrap = {
        ...mockStrap,
        currentStepIndex: 0, // Early in workflow
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const mockTx = {
          strap: {
            findUnique: jest.fn().mockResolvedValue(earlyStepStrap),
            update: jest.fn().mockResolvedValue({
              ...earlyStepStrap,
              status: 'Complete',
            }),
          },
          finishedStrap: {
            create: jest.fn().mockResolvedValue({}),
          },
          pCB: {
            update: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const result = await quarantineStrap('STR-2024-001', 'Component Defect', 'Bad component', 'user-123', null);

      expect(result.status).toBe('Complete');
    });
  });

  describe('getFinishedInventory - Story 4.5', () => {
    it('should return finished straps with filters (AC #3, #5)', async () => {
      const { getFinishedInventory } = require('../../../src/services/strap.service');

      const mockFinishedStraps = [
        {
          strapUid: 'STR-2024-001',
          completedAt: new Date(),
          isAvailableForOrders: true,
          quarantineReason: null,
        },
        {
          strapUid: 'STR-2024-002',
          completedAt: new Date(),
          isAvailableForOrders: false,
          quarantineReason: 'Quality Issue',
        },
      ];

      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue(mockFinishedStraps);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(2);

      const result = await getFinishedInventory({ availableForOrders: true });

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  /**
   * Story 4.6: Scrap and Salvage Operations - Unit Tests
   * Tests for scrapStrap, bulkScrapStraps, and unscrapStrap functions
   */
  describe('scrapStrap', () => {
    const mockStrap = {
      uid: 'STR-2024-001',
      workflowId: 'workflow-123',
      workflowVersion: 1,
      currentStepIndex: 2,
      status: 'InProgress',
      priority: 'Normal',
      components: [
        { componentId: 'comp-enclosure-1', quantity: 1 },
        { componentId: 'comp-fiber-1', quantity: 1 },
        { componentId: 'comp-material-1', quantity: 2 },
      ],
      pcbId: 'pcb-123',
      orderId: null,
      productionNotes: 'Some notes',
      assignedTo: null,
      stepHistory: [],
      scrapReason: null,
      startedAt: new Date(),
      completedAt: null,
      scrappedAt: null,
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      updatedBy: 'user-1',
      workflowSnapshot: { steps: [] },
    };

    const mockPCB = {
      id: 'pcb-123',
      serialNumber: 'PCB-000123',
      status: 'InUse',
      testStatus: 'Pass',
      currentStrapId: 'STR-2024-001',
      history: [],
    };

    const mockComponent = {
      id: 'comp-enclosure-1',
      name: 'Blue Housing',
      sku: 'ENC-001',
      category: 'Enclosure',
      currentStock: 10,
      metadata: { isSalvageable: true },
    };

    it('should scrap strap without salvaging components', async () => {
      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...mockStrap, pcb: mockPCB, workflow: {} }),
          update: jest.fn().mockResolvedValue({
            ...mockStrap,
            status: 'Scrapped',
            scrapReason: 'Assembly Error',
            scrappedAt: new Date(),
          }),
        },
        pCB: { findUnique: jest.fn(), update: jest.fn() },
        component: { findUnique: jest.fn(), update: jest.fn() },
        inventoryAdjustment: { create: jest.fn() },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });

      const result = await scrapStrap('STR-2024-001', 'Assembly Error', false, 'user-admin');

      expect(result.status).toBe('Scrapped');
      expect(result.scrapReason).toBe('Assembly Error');
      expect(mockTxClient.strap.update).toHaveBeenCalledWith({
        where: { uid: 'STR-2024-001' },
        data: expect.objectContaining({
          status: 'Scrapped',
          scrapReason: 'Assembly Error',
          scrappedAt: expect.any(Date),
        }),
      });
      expect(mockTxClient.pCB.update).not.toHaveBeenCalled();
    });

    it('should scrap strap and salvage PCB', async () => {
      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...mockStrap, pcb: mockPCB, workflow: {} }),
          update: jest.fn().mockResolvedValue({
            ...mockStrap,
            status: 'Scrapped',
            scrapReason: 'Quality Failure',
            scrappedAt: new Date(),
          }),
        },
        pCB: {
          findUnique: jest.fn().mockResolvedValue(mockPCB),
          update: jest.fn().mockResolvedValue({
            ...mockPCB,
            status: 'Salvaged',
            currentStrapId: null,
          }),
        },
        component: { findUnique: jest.fn(), update: jest.fn() },
        inventoryAdjustment: { create: jest.fn() },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });

      const result = await scrapStrap('STR-2024-001', 'Quality Failure', true, 'user-admin');

      expect(result.status).toBe('Scrapped');
      expect(mockTxClient.pCB.update).toHaveBeenCalledWith({
        where: { id: 'pcb-123' },
        data: expect.objectContaining({
          status: 'Salvaged',
          currentStrapId: null,
          history: expect.arrayContaining([
            expect.objectContaining({
              action: 'Salvaged from scrapped strap',
              strapId: 'STR-2024-001',
            }),
          ]),
        }),
      });
    });

    it('should not salvage PCB if testStatus is Fail', async () => {
      const failedPCB = { ...mockPCB, testStatus: 'Fail' };
      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...mockStrap, pcb: failedPCB, workflow: {} }),
          update: jest.fn().mockResolvedValue({
            ...mockStrap,
            status: 'Scrapped',
            scrapReason: 'PCB Failure',
            scrappedAt: new Date(),
          }),
        },
        pCB: {
          findUnique: jest.fn().mockResolvedValue(failedPCB),
          update: jest.fn(),
        },
        component: { findUnique: jest.fn(), update: jest.fn() },
        inventoryAdjustment: { create: jest.fn() },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });

      await scrapStrap('STR-2024-001', 'PCB Failure', true, 'user-admin');

      expect(mockTxClient.pCB.update).not.toHaveBeenCalled();
    });

    it('should salvage components and update inventory', async () => {
      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...mockStrap, pcb: mockPCB, workflow: {} }),
          update: jest.fn().mockResolvedValue({
            ...mockStrap,
            status: 'Scrapped',
            scrappedAt: new Date(),
          }),
        },
        pCB: { findUnique: jest.fn(), update: jest.fn() },
        component: {
          findUnique: jest.fn().mockResolvedValue(mockComponent),
          update: jest.fn().mockResolvedValue({
            ...mockComponent,
            currentStock: 11,
          }),
        },
        inventoryAdjustment: {
          create: jest.fn().mockResolvedValue({
            id: 'adj-1',
            componentId: 'comp-enclosure-1',
            adjustmentType: 'Increment',
            previousQuantity: 10,
            newQuantity: 11,
            quantity: 1,
          }),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });

      await scrapStrap(
        'STR-2024-001',
        'Damaged',
        false,
        'user-admin',
        ['comp-enclosure-1']
      );

      expect(mockTxClient.component.update).toHaveBeenCalledWith({
        where: { id: 'comp-enclosure-1' },
        data: {
          currentStock: 11,
          updatedAt: expect.any(Date),
        },
      });

      expect(mockTxClient.inventoryAdjustment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          componentId: 'comp-enclosure-1',
          adjustmentType: 'Increment',
          previousQuantity: 10,
          newQuantity: 11,
          quantityChange: 1,
          reason: 'Salvaged from scrapped strap STR-2024-001',
          relatedStrapId: 'STR-2024-001',
          performedBy: 'user-admin',
        }),
      });
    });

    it('should not salvage non-salvageable components', async () => {
      const nonSalvageableComponent = {
        ...mockComponent,
        category: 'Material',
        metadata: { isSalvageable: false },
      };

      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...mockStrap, pcb: null, workflow: {} }),
          update: jest.fn().mockResolvedValue({
            ...mockStrap,
            status: 'Scrapped',
            scrappedAt: new Date(),
          }),
        },
        pCB: { findUnique: jest.fn(), update: jest.fn() },
        component: {
          findUnique: jest.fn().mockResolvedValue(nonSalvageableComponent),
          update: jest.fn(),
        },
        inventoryAdjustment: { create: jest.fn() },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });

      await scrapStrap(
        'STR-2024-001',
        'Damaged',
        false,
        'user-admin',
        ['comp-material-1']
      );

      expect(mockTxClient.component.update).not.toHaveBeenCalled();
      expect(mockTxClient.inventoryAdjustment.create).not.toHaveBeenCalled();
    });

    it('should throw error if strap not found', async () => {
      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });


      await expect(
        scrapStrap('NONEXISTENT', 'Assembly Error', false, 'user-admin')
      ).rejects.toThrow('Strap NONEXISTENT not found');
    });

    it('should throw error if strap is already scrapped', async () => {
      const scrappedStrap = { ...mockStrap, status: 'Scrapped', scrappedAt: new Date() };
      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...scrappedStrap, pcb: null, workflow: {} }),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });


      await expect(
        scrapStrap('STR-2024-001', 'Assembly Error', false, 'user-admin')
      ).rejects.toThrow('is already scrapped');
    });
  });

  describe('bulkScrapStraps', () => {
    it('should scrap multiple straps in transaction', async () => {
      const mockStrap1 = {
        uid: 'STR-2024-001',
        workflowId: 'workflow-123',
        status: 'InProgress',
        pcbId: null,
        components: [],
        stepHistory: [],
      };

      const mockStrap2 = {
        uid: 'STR-2024-002',
        workflowId: 'workflow-123',
        status: 'InProgress',
        pcbId: null,
        components: [],
        stepHistory: [],
      };

      const mockTxClient = {
        strap: {
          findUnique: jest.fn()
            .mockResolvedValueOnce({ ...mockStrap1, pcb: null, workflow: {} })
            .mockResolvedValueOnce({ ...mockStrap2, pcb: null, workflow: {} })
            .mockResolvedValueOnce({ uid: 'STR-2024-001', workflowId: 'workflow-123' }),
          update: jest.fn()
            .mockResolvedValueOnce({ ...mockStrap1, status: 'Scrapped', scrappedAt: new Date() })
            .mockResolvedValueOnce({ ...mockStrap2, status: 'Scrapped', scrappedAt: new Date() }),
        },
        pCB: { findUnique: jest.fn(), update: jest.fn() },
        component: { findUnique: jest.fn(), update: jest.fn() },
        inventoryAdjustment: { create: jest.fn() },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue({
        uid: 'STR-2024-001',
        workflowId: 'workflow-123',
      });

      const result = await bulkScrapStraps(
        ['STR-2024-001', 'STR-2024-002'],
        'Assembly Error',
        false,
        'user-admin'
      );

      expect(result.totalCount).toBe(2);
      expect(result.successCount).toBe(2);
      expect(result.failureCount).toBe(0);
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
    });

    it('should rollback transaction if any strap fails', async () => {
      const mockTxClient = {
        strap: {
          findUnique: jest.fn()
            .mockResolvedValueOnce({ uid: 'STR-2024-001', status: 'InProgress', pcb: null, workflow: {} })
            .mockResolvedValueOnce(null), // Second strap not found
          update: jest.fn(),
        },
        pCB: { findUnique: jest.fn(), update: jest.fn() },
        component: { findUnique: jest.fn(), update: jest.fn() },
        inventoryAdjustment: { create: jest.fn() },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        try {
          return await callback(mockTxClient);
        } catch (error) {
          throw error;
        }
      });


      await expect(
        bulkScrapStraps(
          ['STR-2024-001', 'NONEXISTENT'],
          'Assembly Error',
          false,
          'user-admin'
        )
      ).rejects.toThrow();
    });

    it('should enforce bulk operation limit', async () => {
      const strapUids = Array.from({ length: 51 }, (_, i) => `STR-${i}`);
      process.env.MAX_BULK_SCRAP_OPERATIONS = '50';


      await expect(
        bulkScrapStraps(strapUids, 'Assembly Error', false, 'user-admin')
      ).rejects.toThrow('Bulk operation limited to 50 items per operation');
    });
  });

  describe('unscrapStrap', () => {
    const mockScrappedStrap = {
      uid: 'STR-2024-001',
      workflowId: 'workflow-123',
      workflowVersion: 1,
      currentStepIndex: 2,
      status: 'Scrapped',
      priority: 'Normal',
      components: [],
      pcbId: null,
      orderId: null,
      productionNotes: 'Notes',
      assignedTo: null,
      stepHistory: [
        {
          stepIndex: 0,
          stepName: 'Assembly',
          startedAt: new Date(Date.now() - 86400000),
          completedAt: new Date(Date.now() - 86400000 + 3600000),
        },
        {
          stepIndex: 1,
          stepName: 'Testing',
          startedAt: new Date(Date.now() - 3600000),
          completedAt: new Date(Date.now() - 1800000),
        },
      ],
      scrapReason: 'Assembly Error',
      startedAt: new Date(),
      completedAt: null,
      scrappedAt: new Date(Date.now() - 3600000), // 1 hour ago
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      updatedBy: 'user-1',
    };

    it('should unscrap strap within time window', async () => {
      process.env.SCRAP_REVERSAL_WINDOW_HOURS = '24';

      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...mockScrappedStrap, pcb: null }),
          update: jest.fn().mockResolvedValue({
            ...mockScrappedStrap,
            status: 'InProgress',
            scrapReason: null,
            scrappedAt: null,
          }),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });

      const result = await unscrapStrap('STR-2024-001', 'Mistake in scrapping', 'user-admin');

      expect(result.status).toBe('InProgress');
      expect(mockTxClient.strap.update).toHaveBeenCalledWith({
        where: { uid: 'STR-2024-001' },
        data: expect.objectContaining({
          status: 'InProgress',
          scrapReason: null,
          scrappedAt: null,
          productionNotes: expect.stringContaining('[UNSCRAP]'),
        }),
      });
    });

    it('should restore to Queued if no steps completed', async () => {
      const queuedStrap = {
        ...mockScrappedStrap,
        stepHistory: [],
        scrappedAt: new Date(Date.now() - 3600000),
      };

      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...queuedStrap, pcb: null }),
          update: jest.fn().mockResolvedValue({
            ...queuedStrap,
            status: 'Queued',
            scrapReason: null,
            scrappedAt: null,
          }),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });

      const result = await unscrapStrap('STR-2024-001', 'Mistake', 'user-admin');

      expect(result.status).toBe('Queued');
    });

    it('should throw error if time window elapsed', async () => {
      process.env.SCRAP_REVERSAL_WINDOW_HOURS = '24';
      const oldScrappedStrap = {
        ...mockScrappedStrap,
        scrappedAt: new Date(Date.now() - 25 * 60 * 60 * 1000), // 25 hours ago
      };

      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...oldScrappedStrap, pcb: null }),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });


      await expect(
        unscrapStrap('STR-2024-001', 'Mistake', 'user-admin')
      ).rejects.toThrow('Scrap reversal window of 24 hours has elapsed');
    });

    it('should throw error if strap is not scrapped', async () => {
      const activeStrap = { ...mockScrappedStrap, status: 'InProgress', scrappedAt: null };

      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue({ ...activeStrap, pcb: null }),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });


      await expect(
        unscrapStrap('STR-2024-001', 'Mistake', 'user-admin')
      ).rejects.toThrow('is not scrapped');
    });

    it('should throw error if strap not found', async () => {
      const mockTxClient = {
        strap: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
        return await callback(mockTxClient);
      });


      await expect(
        unscrapStrap('NONEXISTENT', 'Mistake', 'user-admin')
      ).rejects.toThrow('Strap NONEXISTENT not found');
    });
  });
});
