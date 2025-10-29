/**
 * Unit Tests for Strap Service
 * Story 4.1: Kanban Board Interface - Tasks 2, 3
 * Story 4.2: Strap Creation and Initialization
 */

import {
  getKanbanData,
  moveStrapToStep,
  generateStrapUID,
  checkInventoryAvailability,
  preAllocateComponents,
} from '../../../src/services/strap.service';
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
        { id: 'step-1', name: 'Assembly', order: 0, type: 'Manual' },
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
        where: expect.objectContaining({
          workflow: {
            productLine: 'Respiration',
          },
        }),
        orderBy: expect.any(Array),
      });
    });

    it('should apply status filter', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
      (prisma.strap.findMany as jest.Mock).mockResolvedValue([]);

      await getKanbanData('workflow-123', {
        status: [StrapStatus.InProgress, StrapStatus.Blocked],
      });

      expect(prisma.strap.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          status: { in: [StrapStatus.InProgress, StrapStatus.Blocked] },
        }),
        orderBy: expect.any(Array),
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
        { id: 'step-1', name: 'Assembly', order: 0, type: 'Manual' },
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
    it('should return available=true when stock sufficient', async () => {
      (prisma.component.findUnique as jest.Mock)
        .mockResolvedValueOnce({ currentStock: 100 })
        .mockResolvedValueOnce({ currentStock: 50 });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 10 },
        { componentId: 'comp-2', quantity: 20 },
      ]);

      expect(result.available).toBe(true);
      expect(result.missing).toBeUndefined();
    });

    it('should return missing components when stock insufficient', async () => {
      (prisma.component.findUnique as jest.Mock)
        .mockResolvedValueOnce({ currentStock: 5 });

      const result = await checkInventoryAvailability([
        { componentId: 'comp-1', quantity: 10 },
      ]);

      expect(result.available).toBe(false);
      expect(result.missing).toHaveLength(1);
      expect(result.missing![0]).toEqual({ componentId: 'comp-1', shortfall: 5 });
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
          type: StepType.ResourceConsumption,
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
});
