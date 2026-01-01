/**
 * Unit Tests for Strap Completion Service
 * Story 6.7: Unit Test Suite Enhancement - Phase 4 AC 7
 */
import {
  completeStrap,
  quarantineStrap,
  getFinishedInventory,
} from '../../../src/services/strap-completion.service';
import { prisma } from '../../../src/utils/prisma';
import { AppError } from '../../../src/utils/errors';

// Mock prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    $transaction: jest.fn((fn) => fn(mockTx)),
    strap: { findUnique: jest.fn(), update: jest.fn() },
    finishedStrap: { create: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    pCB: { update: jest.fn() },
  },
}));

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// Mock helpers
jest.mock('../../../src/services/helpers/strap-formatting.helper', () => ({
  formatStrapResponse: jest.fn((s) => s),
}));

jest.mock('../../../src/services/helpers/strap-websocket.helper', () => ({
  broadcastStrapCompleted: jest.fn(),
  broadcastStrapQuarantined: jest.fn(),
}));

jest.mock('../../../src/services/helpers/strap-validation.helper', () => ({
  validateStrapNotCompleted: jest.fn(),
  validateQualityCheck: jest.fn(),
}));

jest.mock('../../../src/services/helpers/strap-inventory.helper', () => ({
  deallocateComponents: jest.fn(),
}));

jest.mock('../../../src/services/metrics.service', () => ({
  metricsService: {
    calculateCompletionMetrics: jest.fn().mockResolvedValue({
      totalDurationMs: 3600000,
      stepDurations: [],
      resourcesConsumed: [],
      bottleneckSteps: [],
    }),
  },
}));

jest.mock('../../../src/services/standing-inventory.service', () => ({
  __esModule: true,
  default: {
    autoIncrementOnCompletion: jest.fn().mockResolvedValue(undefined),
  },
}));

const mockTx = {
  strap: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  finishedStrap: {
    create: jest.fn(),
  },
  pCB: {
    update: jest.fn(),
  },
};

describe('Strap Completion Service', () => {
  const mockStrap = {
    uid: 'STR-2025-001',
    status: 'InProgress',
    currentStepIndex: 2,
    workflowId: 'wf-1',
    workflowSnapshot: {
      steps: [
        { id: 's1', requiredComponents: [] },
        { id: 's2', requiredComponents: [] },
        { id: 's3', requiredComponents: [] },
      ],
    },
    stepHistory: [
      { stepIndex: 0, completedAt: new Date() },
      { stepIndex: 1, completedAt: new Date() },
      { stepIndex: 2, startedAt: new Date(), completedAt: null },
    ],
    components: [],
    pcbId: null,
    startedAt: new Date(Date.now() - 3600000),
    workflow: { id: 'wf-1', status: 'Published' },
    size: 'Medium',
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset all mockTx function implementations after clearAllMocks
    const completedStrap = {
      ...mockStrap,
      status: 'Complete',
      completedAt: new Date(),
      completedBy: 'verifier-1',
      workflowId: 'wf-1',
      workflow: { id: 'wf-1', status: 'Published' },
      pcb: null,
      components: [], // Ensure components array exists
      startedAt: new Date(Date.now() - 3600000),
    };

    mockTx.strap.findUnique.mockResolvedValue(mockStrap);
    mockTx.strap.update.mockResolvedValue(completedStrap);
    mockTx.finishedStrap.create.mockResolvedValue({});
    mockTx.pCB.update.mockResolvedValue({});

    (prisma.$transaction as jest.Mock).mockImplementation(async (fn) => fn(mockTx));
  });

  describe('completeStrap', () => {
    it('should validate quality check confirmation', async () => {
      const { validateQualityCheck } = require('../../../src/services/helpers/strap-validation.helper');

      await completeStrap('STR-2025-001', true, 'verifier-1');

      expect(validateQualityCheck).toHaveBeenCalledWith(true);
    });

    it('should update strap status to Complete', async () => {
      await completeStrap('STR-2025-001', true, 'verifier-1');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'Complete' }),
        })
      );
    });

    it('should create FinishedStrap record', async () => {
      await completeStrap('STR-2025-001', true, 'verifier-1');

      expect(mockTx.finishedStrap.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            strapUid: 'STR-2025-001',
            isAvailableForOrders: true,
          }),
        })
      );
    });

    it('should throw if strap not found', async () => {
      mockTx.strap.findUnique.mockResolvedValue(null);

      await expect(completeStrap('INVALID', true, 'verifier-1')).rejects.toThrow('not found');
    });

    it('should update PCB status to InUse if assigned', async () => {
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { id: 'pcb-1', notes: '' },
      });
      mockTx.strap.update.mockResolvedValue({
        ...mockStrap,
        status: 'Complete',
        completedAt: new Date(),
        pcbId: 'pcb-1',
        pcb: { id: 'pcb-1', notes: '' },
      });

      await completeStrap('STR-2025-001', true, 'verifier-1');

      expect(mockTx.pCB.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'InUse' }),
        })
      );
    });

    it('should deallocate unconsumed components', async () => {
      const { deallocateComponents } = require('../../../src/services/helpers/strap-inventory.helper');
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        workflowSnapshot: {
          steps: [
            { id: 's1', requiredComponents: [{ componentId: 'comp-1', quantity: 5 }] },
            { id: 's2', requiredComponents: [] },
            { id: 's3', requiredComponents: [{ componentId: 'comp-2', quantity: 3 }] },
          ],
        },
        currentStepIndex: 1, // Only step 0 and 1 completed
        stepHistory: [
          { stepIndex: 0, completedAt: new Date() },
          { stepIndex: 1, completedAt: new Date() },
        ],
      });

      await completeStrap('STR-2025-001', true, 'verifier-1');

      expect(deallocateComponents).toHaveBeenCalled();
    });

    it('should broadcast completion event', async () => {
      const { broadcastStrapCompleted } = require('../../../src/services/helpers/strap-websocket.helper');

      await completeStrap('STR-2025-001', true, 'verifier-1');

      expect(broadcastStrapCompleted).toHaveBeenCalled();
    });

    it('should include notes in production notes', async () => {
      await completeStrap('STR-2025-001', true, 'verifier-1', 'Quality verified');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            productionNotes: expect.stringContaining('Quality verified'),
          }),
        })
      );
    });
  });

  describe('quarantineStrap', () => {
    beforeEach(() => {
      mockTx.strap.update.mockResolvedValue({
        ...mockStrap,
        status: 'Complete',
        scrapReason: '[QUARANTINED] Quality Issue',
      });
    });

    it('should mark strap as Complete with quarantine reason', async () => {
      await quarantineStrap('STR-2025-001', 'Quality Issue', 'Defect found', 'inspector-1');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'Complete',
            scrapReason: expect.stringContaining('QUARANTINED'),
          }),
        })
      );
    });

    it('should create FinishedStrap with isAvailableForOrders false', async () => {
      await quarantineStrap('STR-2025-001', 'Quality Issue', 'Defect found', 'inspector-1');

      expect(mockTx.finishedStrap.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isAvailableForOrders: false,
            quarantineReason: expect.stringContaining('Quality Issue'),
          }),
        })
      );
    });

    it('should update PCB status to Quarantined by default', async () => {
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { id: 'pcb-1', notes: '' },
      });
      mockTx.strap.update.mockResolvedValue({
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { id: 'pcb-1', notes: '' },
      });

      await quarantineStrap('STR-2025-001', 'Quality Issue', 'Defect found', 'inspector-1');

      expect(mockTx.pCB.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'Quarantined' }),
        })
      );
    });

    it('should salvage PCB when requested', async () => {
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { id: 'pcb-1', notes: '' },
      });
      mockTx.strap.update.mockResolvedValue({
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { id: 'pcb-1', notes: '' },
      });

      await quarantineStrap('STR-2025-001', 'Quality Issue', 'Defect found', 'inspector-1', true);

      expect(mockTx.pCB.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'Salvaged' }),
        })
      );
    });

    it('should broadcast quarantine event', async () => {
      const { broadcastStrapQuarantined } = require('../../../src/services/helpers/strap-websocket.helper');

      await quarantineStrap('STR-2025-001', 'Quality Issue', 'Defect found', 'inspector-1');

      expect(broadcastStrapQuarantined).toHaveBeenCalled();
    });
  });

  describe('getFinishedInventory', () => {
    beforeEach(() => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([
        { strapUid: 'STR-001', completedAt: new Date() },
        { strapUid: 'STR-002', completedAt: new Date() },
      ]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(2);
    });

    it('should return paginated results', async () => {
      const result = await getFinishedInventory({ page: 1, limit: 10 });

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
    });

    it('should filter by date range', async () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      await getFinishedInventory({ startDate, endDate });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            completedAt: { gte: startDate, lte: endDate },
          }),
        })
      );
    });

    it('should filter by availableForOrders', async () => {
      await getFinishedInventory({ availableForOrders: true });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ isAvailableForOrders: true }),
        })
      );
    });

    it('should exclude shipped straps', async () => {
      await getFinishedInventory();

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            strap: expect.objectContaining({ status: { not: 'Shipped' } }),
          }),
        })
      );
    });
  });
});
