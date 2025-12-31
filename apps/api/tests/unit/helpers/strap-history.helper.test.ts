/**
 * Unit Tests for Strap History Helper
 * Story 6.7: Unit Test Suite Enhancement - Phase 3 AC 6
 */
import {
  completeCurrentStepHistory,
  addNextStepToHistory,
  addBlockToHistory,
  removeBlockFromHistory,
  markStepAsSkipped,
  undoStepInHistory,
  getLastCompletedStep,
  determineRestoredStatus,
  getCurrentHistoryEntry,
  getPreviousHistoryEntry,
} from '../../../src/services/helpers/strap-history.helper';

describe('Strap History Helper', () => {
  beforeEach(() => { jest.clearAllMocks(); jest.useFakeTimers().setSystemTime(new Date('2024-01-15T12:00:00Z')); });
  afterEach(() => { jest.useRealTimers(); });

  describe('completeCurrentStepHistory', () => {
    it('should mark current step as completed with duration', () => {
      const startedAt = new Date('2024-01-15T11:00:00Z');
      const stepHistory = [{ stepIndex: 0, startedAt, completedAt: null, completedBy: null, notes: null }];

      const result = completeCurrentStepHistory(stepHistory, 0, 'user-1', 'Done');

      expect(result.updatedHistory[0].completedAt).toBeInstanceOf(Date);
      expect(result.updatedHistory[0].completedBy).toBe('user-1');
      expect(result.updatedHistory[0].notes).toBe('Done');
      expect(result.duration).toBeGreaterThan(0);
    });

    it('should handle step not found gracefully', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: new Date(), completedBy: 'user-1' }];

      const result = completeCurrentStepHistory(stepHistory, 1, 'user-1');

      expect(result.duration).toBeUndefined();
    });

    it('should not add notes if not provided', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date('2024-01-15T11:00:00Z'), completedAt: null, completedBy: null, notes: null }];

      const result = completeCurrentStepHistory(stepHistory, 0, 'user-1');

      expect(result.updatedHistory[0].notes).toBeNull();
    });
  });

  describe('addNextStepToHistory', () => {
    it('should add new step entry to history', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: new Date(), completedBy: 'user-1' }];

      const result = addNextStepToHistory(stepHistory, 1);

      expect(result).toHaveLength(2);
      expect(result[1].stepIndex).toBe(1);
      expect(result[1].startedAt).toBeInstanceOf(Date);
      expect(result[1].completedAt).toBeNull();
      expect(result[1].completedBy).toBeNull();
    });

    it('should preserve existing entries', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: new Date(), completedBy: 'user-1', notes: 'test' }];

      const result = addNextStepToHistory(stepHistory, 1);

      expect(result[0].notes).toBe('test');
    });
  });

  describe('addBlockToHistory', () => {
    it('should add block reason to current step', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: null, completedBy: null }];

      const result = addBlockToHistory(stepHistory, 0, 'Missing PCB');

      expect(result[0].blockReason).toBe('Missing PCB');
    });

    it('should not modify completed steps', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: new Date(), completedBy: 'user-1' }];

      const result = addBlockToHistory(stepHistory, 0, 'Missing PCB');

      expect(result[0].blockReason).toBeUndefined();
    });
  });

  describe('removeBlockFromHistory', () => {
    it('should remove block reason and add unblock notes', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: null, completedBy: null, blockReason: 'Missing PCB', notes: null }];

      const result = removeBlockFromHistory(stepHistory, 0, 'PCB now available');

      expect(result[0].blockReason).toBeUndefined();
      expect(result[0].notes).toContain('Unblocked');
      expect(result[0].notes).toContain('PCB now available');
    });

    it('should append to existing notes', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: null, completedBy: null, blockReason: 'Issue', notes: 'Previous note' }];

      const result = removeBlockFromHistory(stepHistory, 0, 'Resolved');

      expect(result[0].notes).toContain('Previous note');
      expect(result[0].notes).toContain('Unblocked');
    });
  });

  describe('markStepAsSkipped', () => {
    it('should mark step as skipped with reason', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: null, completedBy: null }];

      const result = markStepAsSkipped(stepHistory, 0, 'user-1', 'Equipment unavailable');

      expect(result[0].skipped).toBe(true);
      expect(result[0].completedAt).toBeInstanceOf(Date);
      expect(result[0].completedBy).toBe('user-1');
      expect(result[0].notes).toContain('Skipped');
    });
  });

  describe('undoStepInHistory', () => {
    it('should remove current step and reopen previous', () => {
      const stepHistory = [
        { stepIndex: 0, startedAt: new Date(), completedAt: new Date(), completedBy: 'user-1', notes: null },
        { stepIndex: 1, startedAt: new Date(), completedAt: null, completedBy: null, notes: null },
      ];

      const result = undoStepInHistory(stepHistory, 1, 'Mistake');

      expect(result).toHaveLength(1);
      expect(result[0].stepIndex).toBe(0);
      expect(result[0].completedAt).toBeNull();
      expect(result[0].notes).toContain('Undone');
    });
  });

  describe('getLastCompletedStep', () => {
    it('should return the most recently completed step', () => {
      const stepHistory = [
        { stepIndex: 0, startedAt: new Date(), completedAt: new Date('2024-01-15T10:00:00Z') },
        { stepIndex: 1, startedAt: new Date(), completedAt: new Date('2024-01-15T11:00:00Z') },
        { stepIndex: 2, startedAt: new Date(), completedAt: null },
      ];

      const result = getLastCompletedStep(stepHistory);

      expect(result.stepIndex).toBe(1);
    });

    it('should return null if no steps completed', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: null }];

      const result = getLastCompletedStep(stepHistory);

      expect(result).toBeNull();
    });
  });

  describe('determineRestoredStatus', () => {
    it('should return InProgress if steps completed', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: new Date() }];

      const result = determineRestoredStatus(stepHistory);

      expect(result).toBe('InProgress');
    });

    it('should return Queued if no steps completed', () => {
      const stepHistory: any[] = [];

      const result = determineRestoredStatus(stepHistory);

      expect(result).toBe('Queued');
    });
  });

  describe('getCurrentHistoryEntry', () => {
    it('should return current uncompleted entry', () => {
      const stepHistory = [
        { stepIndex: 0, startedAt: new Date(), completedAt: new Date() },
        { stepIndex: 1, startedAt: new Date(), completedAt: null },
      ];

      const result = getCurrentHistoryEntry(stepHistory, 1);

      expect(result).not.toBeNull();
      expect(result.stepIndex).toBe(1);
    });

    it('should return null if not found', () => {
      const stepHistory = [{ stepIndex: 0, startedAt: new Date(), completedAt: new Date() }];

      const result = getCurrentHistoryEntry(stepHistory, 1);

      expect(result).toBeNull();
    });
  });

  describe('getPreviousHistoryEntry', () => {
    it('should return previous step entry', () => {
      const stepHistory = [
        { stepIndex: 0, startedAt: new Date(), completedAt: new Date() },
        { stepIndex: 1, startedAt: new Date(), completedAt: null },
      ];

      const result = getPreviousHistoryEntry(stepHistory, 1);

      expect(result).not.toBeNull();
      expect(result.stepIndex).toBe(0);
    });

    it('should return null if no previous entry', () => {
      const stepHistory = [{ stepIndex: 1, startedAt: new Date(), completedAt: null }];

      const result = getPreviousHistoryEntry(stepHistory, 1);

      expect(result).toBeNull();
    });
  });
});
