/**
 * Unit Tests for Strap Step Service
 * Story 6.7: Unit Test Suite Enhancement - Phase 4 AC 7
 */
import {
  completeStep,
  blockStrap,
  unblockStrap,
  skipStep,
  undoStep,
} from '../../../src/services/strap-step.service';
import { prisma } from '../../../src/utils/prisma';
import { AppError } from '../../../src/utils/errors';

// Mock prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    $transaction: jest.fn((fn) => fn(mockTx)),
    strap: { findUnique: jest.fn(), update: jest.fn() },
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

jest.mock('../../../src/services/helpers/strap-validation.helper', () => ({
  validateStrapNotBlocked: jest.fn(),
  validateUserRole: jest.fn(),
  validateNotOnLastStep: jest.fn(),
  validateNotOnFirstStep: jest.fn(),
  validatePreviousStepCompleted: jest.fn(),
  validateUndoTimeWindow: jest.fn(),
  validateStrapIsBlocked: jest.fn(),
}));

jest.mock('../../../src/services/helpers/strap-history.helper', () => ({
  completeCurrentStepHistory: jest.fn(() => ({
    updatedHistory: [{ stepIndex: 0, completedAt: new Date() }],
    duration: 3600000,
  })),
  addNextStepToHistory: jest.fn((h) => [...h, { stepIndex: 1, startedAt: new Date() }]),
  addBlockToHistory: jest.fn((h) => h),
  removeBlockFromHistory: jest.fn((h) => h),
  markStepAsSkipped: jest.fn((h) => h),
  undoStepInHistory: jest.fn((h) => h.slice(0, -1)),
  getPreviousHistoryEntry: jest.fn(() => ({ completedAt: new Date() })),
}));

jest.mock('../../../src/services/workflow-validation/formula-evaluation.service', () => ({
  FormulaEvaluationService: jest.fn().mockImplementation(() => ({
    shouldConsumeComponent: jest.fn(() => false),
  })),
}));

jest.mock('../../../src/services/inventory.service', () => ({
  consumeStepResources: jest.fn(),
  revertStepConsumption: jest.fn(),
}));

jest.mock('../../../src/services/helpers/strap-inventory.helper', () => ({
  deallocateComponents: jest.fn(),
}));

const mockTx = {
  strap: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};

describe('Strap Step Service', () => {
  const mockStrap = {
    uid: 'STR-2025-001',
    status: 'InProgress',
    currentStepIndex: 0,
    workflowSnapshot: {
      steps: [
        { id: 's1', type: 'Action', requiredComponents: [] },
        { id: 's2', type: 'Action', requiredComponents: [] },
      ],
    },
    stepHistory: [{ stepIndex: 0, startedAt: new Date(), completedAt: null }],
    components: [],
    productionNotes: null,
    workflowId: 'wf-1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockTx.strap.findUnique.mockResolvedValue(mockStrap);
    mockTx.strap.update.mockResolvedValue({ ...mockStrap, currentStepIndex: 1, status: 'InProgress' });
    (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(mockTx));
  });

  describe('completeStep', () => {
    it('should complete current step and advance to next', async () => {
      const result = await completeStep('STR-2025-001', undefined, undefined, 'user-1');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { uid: 'STR-2025-001' },
          data: expect.objectContaining({ currentStepIndex: 1 }),
        })
      );
      expect(result.currentStepIndex).toBe(1);
    });

    it('should throw if strap not found', async () => {
      mockTx.strap.findUnique.mockResolvedValue(null);

      await expect(completeStep('INVALID', undefined, undefined, 'user-1')).rejects.toThrow('not found');
    });

    it('should validate strap is not blocked', async () => {
      const { validateStrapNotBlocked } = require('../../../src/services/helpers/strap-validation.helper');

      await completeStep('STR-2025-001', undefined, undefined, 'user-1');

      expect(validateStrapNotBlocked).toHaveBeenCalled();
    });

    it('should mark strap as Complete on last step', async () => {
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        currentStepIndex: 1,
        workflowSnapshot: { steps: [{ id: 's1' }, { id: 's2' }] },
      });
      mockTx.strap.update.mockResolvedValue({ ...mockStrap, status: 'Complete' });

      const result = await completeStep('STR-2025-001', undefined, undefined, 'user-1');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'Complete' }),
        })
      );
    });

    it('should add notes to step history', async () => {
      const { completeCurrentStepHistory } = require('../../../src/services/helpers/strap-history.helper');

      await completeStep('STR-2025-001', 'Test notes', undefined, 'user-1');

      expect(completeCurrentStepHistory).toHaveBeenCalledWith(
        expect.any(Array),
        0,
        'user-1',
        'Test notes'
      );
    });
  });

  describe('blockStrap', () => {
    beforeEach(() => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({ ...mockStrap, status: 'Blocked' });
    });

    it('should update strap status to Blocked', async () => {
      const result = await blockStrap('STR-2025-001', 'Missing PCB', 'user-1');

      expect(prisma.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'Blocked',
            productionNotes: 'Missing PCB',
          }),
        })
      );
    });

    it('should throw if strap not found', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(blockStrap('INVALID', 'reason', 'user-1')).rejects.toThrow('not found');
    });

    it('should add block to step history', async () => {
      const { addBlockToHistory } = require('../../../src/services/helpers/strap-history.helper');

      await blockStrap('STR-2025-001', 'Missing PCB', 'user-1');

      expect(addBlockToHistory).toHaveBeenCalledWith(expect.any(Array), 0, 'Missing PCB');
    });
  });

  describe('unblockStrap', () => {
    beforeEach(() => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue({ ...mockStrap, status: 'Blocked' });
      (prisma.strap.update as jest.Mock).mockResolvedValue({ ...mockStrap, status: 'InProgress' });
    });

    it('should update strap status to InProgress', async () => {
      const result = await unblockStrap('STR-2025-001', 'Issue resolved', 'user-1');

      expect(prisma.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'InProgress' }),
        })
      );
    });

    it('should validate strap is blocked', async () => {
      const { validateStrapIsBlocked } = require('../../../src/services/helpers/strap-validation.helper');

      await unblockStrap('STR-2025-001', 'Issue resolved', 'user-1');

      expect(validateStrapIsBlocked).toHaveBeenCalled();
    });
  });

  describe('skipStep', () => {
    beforeEach(() => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({ ...mockStrap, currentStepIndex: 1 });
    });

    it('should validate user role', async () => {
      const { validateUserRole } = require('../../../src/services/helpers/strap-validation.helper');

      await skipStep('STR-2025-001', 'Equipment unavailable', 'user-1', 'Engineer');

      expect(validateUserRole).toHaveBeenCalledWith('Engineer', ['Engineer', 'Admin']);
    });

    it('should validate not on last step', async () => {
      const { validateNotOnLastStep } = require('../../../src/services/helpers/strap-validation.helper');

      await skipStep('STR-2025-001', 'Equipment unavailable', 'user-1', 'Admin');

      expect(validateNotOnLastStep).toHaveBeenCalled();
    });

    it('should advance to next step', async () => {
      await skipStep('STR-2025-001', 'Equipment unavailable', 'user-1', 'Admin');

      expect(prisma.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ currentStepIndex: 1 }),
        })
      );
    });
  });

  describe('undoStep', () => {
    const strapWithHistory = {
      ...mockStrap,
      currentStepIndex: 1,
      stepHistory: [
        { stepIndex: 0, startedAt: new Date(), completedAt: new Date() },
        { stepIndex: 1, startedAt: new Date(), completedAt: null },
      ],
    };

    beforeEach(() => {
      mockTx.strap.findUnique.mockResolvedValue(strapWithHistory);
      mockTx.strap.update.mockResolvedValue({ ...strapWithHistory, currentStepIndex: 0 });
    });

    it('should validate not on first step', async () => {
      const { validateNotOnFirstStep } = require('../../../src/services/helpers/strap-validation.helper');

      await undoStep('STR-2025-001', 'Mistake', 'user-1');

      expect(validateNotOnFirstStep).toHaveBeenCalled();
    });

    it('should validate undo time window', async () => {
      const { validateUndoTimeWindow } = require('../../../src/services/helpers/strap-validation.helper');

      await undoStep('STR-2025-001', 'Mistake', 'user-1');

      expect(validateUndoTimeWindow).toHaveBeenCalled();
    });

    it('should revert to previous step', async () => {
      await undoStep('STR-2025-001', 'Mistake', 'user-1');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ currentStepIndex: 0 }),
        })
      );
    });

    it('should clear completedAt if strap was Complete', async () => {
      mockTx.strap.findUnique.mockResolvedValue({ ...strapWithHistory, status: 'Complete' });

      await undoStep('STR-2025-001', 'Mistake', 'user-1');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ completedAt: null }),
        })
      );
    });
  });
});
