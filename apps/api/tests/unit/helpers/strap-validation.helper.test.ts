/**
 * Unit Tests for Strap Validation Helper
 * Story 6.7: Unit Test Suite Enhancement - Phase 3 AC 6
 */
import {
  validateStrapNotBlocked,
  validateStrapNotScrapped,
  validateStrapIsScrapped,
  validateStrapNotCompleted,
  validateStepIndex,
  validateOnFinalStep,
  validateNotOnLastStep,
  validateNotOnFirstStep,
  validateUserRole,
  validateScrapReversalWindow,
  validateUndoTimeWindow,
  validatePreviousStepCompleted,
  validateBulkOperationLimit,
  validateWorkflowActive,
  validateQualityCheck,
  validateStrapIsBlocked,
} from '../../../src/services/helpers/strap-validation.helper';
import { AppError } from '../../../src/utils/errors';
import { Workflow } from '@strap-tracker/shared/types';

describe('Strap Validation Helper', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  describe('validateStrapNotBlocked', () => {
    it('should not throw when strap status is InProgress', () => {
      expect(() => validateStrapNotBlocked({ status: 'InProgress', productionNotes: null })).not.toThrow();
    });
    it('should throw AppError with 409 when strap is Blocked', () => {
      expect(() => validateStrapNotBlocked({ status: 'Blocked', productionNotes: 'Missing' })).toThrow(AppError);
    });
  });

  describe('validateStrapNotScrapped', () => {
    it('should not throw when strap status is InProgress', () => {
      expect(() => validateStrapNotScrapped({ uid: 'STR-001', status: 'InProgress' })).not.toThrow();
    });
    it('should throw AppError with 409 when strap is Scrapped', () => {
      expect(() => validateStrapNotScrapped({ uid: 'STR-001', status: 'Scrapped' })).toThrow(AppError);
    });
  });

  describe('validateStrapIsScrapped', () => {
    it('should not throw when strap status is Scrapped', () => {
      expect(() => validateStrapIsScrapped({ uid: 'STR-001', status: 'Scrapped' })).not.toThrow();
    });
    it('should throw AppError when strap is not Scrapped', () => {
      expect(() => validateStrapIsScrapped({ uid: 'STR-001', status: 'InProgress' })).toThrow(AppError);
    });
  });

  describe('validateStrapNotCompleted', () => {
    it('should not throw when strap status is InProgress', () => {
      expect(() => validateStrapNotCompleted({ uid: 'STR-001', status: 'InProgress' })).not.toThrow();
    });
    it('should throw AppError when strap is Complete', () => {
      expect(() => validateStrapNotCompleted({ uid: 'STR-001', status: 'Complete' })).toThrow(AppError);
    });
  });

  describe('validateStepIndex', () => {
    const mockWorkflow: Workflow = {
      id: 'wf-1', name: 'Test', version: 1, productLine: 'Respiration' as any,
      steps: [{ id: 's0', order: 0, name: 'S1', type: 'Action' as any, estimatedDuration: 600, requiredComponents: [] }],
      isActive: true, isDefault: false, createdBy: 'u1', createdAt: new Date(), updatedAt: new Date(),
    };
    it('should not throw for valid step index', () => {
      expect(() => validateStepIndex(0, mockWorkflow)).not.toThrow();
    });
    it('should throw AppError for invalid step index', () => {
      expect(() => validateStepIndex(-1, mockWorkflow)).toThrow(AppError);
    });
  });

  describe('validateOnFinalStep', () => {
    it('should not throw when on final step', () => {
      expect(() => validateOnFinalStep({ currentStepIndex: 0, workflowSnapshot: { steps: [{}] } })).not.toThrow();
    });
    it('should throw when not on final step', () => {
      expect(() => validateOnFinalStep({ currentStepIndex: 0, workflowSnapshot: { steps: [{}, {}] } })).toThrow(AppError);
    });
  });

  describe('validateNotOnLastStep', () => {
    it('should not throw when not on last step', () => {
      expect(() => validateNotOnLastStep({ currentStepIndex: 0, workflowSnapshot: { steps: [{}, {}] } })).not.toThrow();
    });
    it('should throw when on last step', () => {
      expect(() => validateNotOnLastStep({ currentStepIndex: 1, workflowSnapshot: { steps: [{}, {}] } })).toThrow(AppError);
    });
  });

  describe('validateNotOnFirstStep', () => {
    it('should not throw when not on first step', () => {
      expect(() => validateNotOnFirstStep({ currentStepIndex: 1 })).not.toThrow();
    });
    it('should throw when on first step', () => {
      expect(() => validateNotOnFirstStep({ currentStepIndex: 0 })).toThrow(AppError);
    });
  });

  describe('validateUserRole', () => {
    it('should not throw when user has required role', () => {
      expect(() => validateUserRole('Admin', ['Admin'])).not.toThrow();
    });
    it('should throw when user lacks required role', () => {
      expect(() => validateUserRole('Technician', ['Admin'])).toThrow(AppError);
    });
  });

  describe('validateScrapReversalWindow', () => {
    it('should not throw when within window', () => {
      expect(() => validateScrapReversalWindow(new Date(Date.now() - 60*60*1000), 24)).not.toThrow();
    });
    it('should throw when window elapsed', () => {
      expect(() => validateScrapReversalWindow(new Date(Date.now() - 25*60*60*1000), 24)).toThrow(AppError);
    });
    it('should throw when scrappedAt is null', () => {
      expect(() => validateScrapReversalWindow(null, 24)).toThrow(AppError);
    });
  });

  describe('validateUndoTimeWindow', () => {
    it('should not throw when within window', () => {
      expect(() => validateUndoTimeWindow(new Date(Date.now() - 5*60*1000), 30)).not.toThrow();
    });
    it('should throw when window elapsed', () => {
      expect(() => validateUndoTimeWindow(new Date(Date.now() - 60*60*1000), 30)).toThrow(AppError);
    });
  });

  describe('validatePreviousStepCompleted', () => {
    it('should not throw when previous step completed', () => {
      expect(() => validatePreviousStepCompleted([{ stepIndex: 0, completedAt: new Date() }], 1)).not.toThrow();
    });
    it('should throw when previous step not completed', () => {
      expect(() => validatePreviousStepCompleted([{ stepIndex: 0, completedAt: null }], 1)).toThrow(AppError);
    });
  });

  describe('validateBulkOperationLimit', () => {
    it('should not throw when within limit', () => {
      expect(() => validateBulkOperationLimit(10, 50)).not.toThrow();
    });
    it('should throw when exceeds limit', () => {
      expect(() => validateBulkOperationLimit(51, 50)).toThrow(AppError);
    });
  });

  describe('validateWorkflowActive', () => {
    it('should not throw when workflow is active', () => {
      expect(() => validateWorkflowActive({ isActive: true })).not.toThrow();
    });
    it('should throw when workflow is null', () => {
      expect(() => validateWorkflowActive(null)).toThrow(AppError);
    });
    it('should throw when workflow is not active', () => {
      expect(() => validateWorkflowActive({ isActive: false })).toThrow(AppError);
    });
  });

  describe('validateQualityCheck', () => {
    it('should not throw when confirmed', () => {
      expect(() => validateQualityCheck(true)).not.toThrow();
    });
    it('should throw when not confirmed', () => {
      expect(() => validateQualityCheck(false)).toThrow(AppError);
    });
  });

  describe('validateStrapIsBlocked', () => {
    it('should not throw when strap is Blocked', () => {
      expect(() => validateStrapIsBlocked({ status: 'Blocked' })).not.toThrow();
    });
    it('should throw when strap is not Blocked', () => {
      expect(() => validateStrapIsBlocked({ status: 'InProgress' })).toThrow(AppError);
    });
  });
});
