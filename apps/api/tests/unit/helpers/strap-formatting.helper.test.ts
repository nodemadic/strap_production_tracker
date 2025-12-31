/**
 * Unit Tests for Strap Formatting Helper
 * Story 6.7: Unit Test Suite Enhancement - Phase 3 AC 6
 */
import {
  formatStrapResponse,
  formatStrapsResponse,
  formatStrapForKanban,
} from '../../../src/services/helpers/strap-formatting.helper';

describe('Strap Formatting Helper', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  const mockStrap = {
    uid: 'STR-2024-001',
    workflowId: 'wf-1',
    workflowVersion: 1,
    workflowSnapshot: { steps: [] },
    currentStepIndex: 0,
    status: 'InProgress',
    priority: 'Normal',
    components: [],
    pcbId: null,
    orderId: null,
    productionNotes: 'Test notes',
    assignedTo: 'user-1',
    stepHistory: [],
    scrapReason: null,
    size: 'Medium',
    isAllocated: false,
    isSignedOut: false,
    startedAt: new Date('2024-01-01'),
    completedAt: null,
    scrappedAt: null,
    createdBy: 'admin',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-02'),
  };

  describe('formatStrapResponse', () => {
    it('should return formatted strap with all required fields', () => {
      const result = formatStrapResponse(mockStrap);
      expect(result.uid).toBe('STR-2024-001');
      expect(result.workflowId).toBe('wf-1');
      expect(result.currentStepIndex).toBe(0);
      expect(result.status).toBe('InProgress');
      expect(result.priority).toBe('Normal');
    });

    it('should handle null optional fields', () => {
      const strapWithNulls = { ...mockStrap, pcbId: null, orderId: null, scrapReason: null };
      const result = formatStrapResponse(strapWithNulls);
      expect(result.pcbId).toBeNull();
      expect(result.orderId).toBeNull();
      expect(result.scrapReason).toBeNull();
    });

    it('should include isAllocated flag', () => {
      const allocatedStrap = { ...mockStrap, isAllocated: true };
      const result = formatStrapResponse(allocatedStrap);
      expect(result.isAllocated).toBe(true);
    });

    it('should include isSignedOut flag', () => {
      const signedOutStrap = { ...mockStrap, isSignedOut: true };
      const result = formatStrapResponse(signedOutStrap);
      expect(result.isSignedOut).toBe(true);
    });

    it('should default isAllocated to false when undefined', () => {
      const strapNoAlloc = { ...mockStrap };
      delete (strapNoAlloc as any).isAllocated;
      const result = formatStrapResponse(strapNoAlloc);
      expect(result.isAllocated).toBe(false);
    });

    it('should include size field for prototype straps', () => {
      const result = formatStrapResponse(mockStrap);
      expect(result.size).toBe('Medium');
    });
  });

  describe('formatStrapsResponse', () => {
    it('should format multiple straps', () => {
      const straps = [mockStrap, { ...mockStrap, uid: 'STR-2024-002' }];
      const result = formatStrapsResponse(straps);
      expect(result).toHaveLength(2);
      expect(result[0].uid).toBe('STR-2024-001');
      expect(result[1].uid).toBe('STR-2024-002');
    });

    it('should handle empty array', () => {
      const result = formatStrapsResponse([]);
      expect(result).toHaveLength(0);
    });
  });

  describe('formatStrapForKanban', () => {
    it('should include base strap fields', () => {
      const result = formatStrapForKanban(mockStrap);
      expect(result.uid).toBe('STR-2024-001');
      expect(result.currentStepIndex).toBe(0);
    });

    it('should include PCB serial number when PCB is assigned', () => {
      const strapWithPcb = { ...mockStrap, pcb: { serialNumber: 'PCB-123' } };
      const result = formatStrapForKanban(strapWithPcb);
      expect((result as any).pcbSerialNumber).toBe('PCB-123');
    });

    it('should not include PCB serial number when no PCB', () => {
      const result = formatStrapForKanban(mockStrap);
      expect((result as any).pcbSerialNumber).toBeUndefined();
    });
  });
});
