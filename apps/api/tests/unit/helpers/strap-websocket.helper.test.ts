/**
 * Unit Tests for Strap WebSocket Helper
 * Story 6.7: Unit Test Suite Enhancement - Phase 3 AC 6
 */
import {
  broadcastStrapMoved,
  broadcastStrapCreated,
  broadcastStrapBatchCreated,
  broadcastPCBAssigned,
  broadcastStrapScrapped,
  broadcastBulkScrap,
  broadcastStrapUnscrapped,
  broadcastStrapCompleted,
  broadcastStrapQuarantined,
} from '../../../src/services/helpers/strap-websocket.helper';
import { getBroadcaster } from '../../../src/websocket/broadcaster-factory';

// Mock broadcaster factory
jest.mock('../../../src/websocket/broadcaster-factory', () => ({
  getBroadcaster: jest.fn(),
}));

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: { debug: jest.fn() },
}));

describe('Strap WebSocket Helper', () => {
  let mockBroadcaster: { broadcastToRoom: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    mockBroadcaster = { broadcastToRoom: jest.fn() };
    (getBroadcaster as jest.Mock).mockReturnValue(mockBroadcaster);
  });

  describe('broadcastStrapMoved', () => {
    it('should broadcast strap moved event to workflow room', async () => {
      await broadcastStrapMoved('wf-1', 'STR-001', 0, 1, 'user-1');

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'workflow:wf-1',
        'strap.moved',
        expect.objectContaining({
          type: 'strap.moved',
          strapUid: 'STR-001',
          fromStep: 0,
          toStep: 1,
          movedBy: 'user-1',
        })
      );
    });

    it('should skip broadcast when no broadcaster available', async () => {
      (getBroadcaster as jest.Mock).mockReturnValue(null);

      await broadcastStrapMoved('wf-1', 'STR-001', 0, 1, 'user-1');

      expect(mockBroadcaster.broadcastToRoom).not.toHaveBeenCalled();
    });
  });

  describe('broadcastStrapCreated', () => {
    it('should broadcast strap created event with strap data', async () => {
      const strap = {
        uid: 'STR-001',
        workflowId: 'wf-1',
        workflowVersion: 1,
        workflowSnapshot: {},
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
        createdBy: 'admin',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await broadcastStrapCreated('wf-1', strap);

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'workflow:wf-1',
        'strap.created',
        expect.objectContaining({
          type: 'strap.created',
          strap: expect.objectContaining({ uid: 'STR-001' }),
        })
      );
    });
  });

  describe('broadcastStrapBatchCreated', () => {
    it('should broadcast batch creation event', async () => {
      await broadcastStrapBatchCreated('wf-1', 3, ['STR-001', 'STR-002', 'STR-003']);

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'workflow:wf-1',
        'strap.batch.created',
        expect.objectContaining({
          type: 'strap.batch.created',
          workflowId: 'wf-1',
          count: 3,
          uids: ['STR-001', 'STR-002', 'STR-003'],
        })
      );
    });
  });

  describe('broadcastPCBAssigned', () => {
    it('should broadcast PCB assigned to global room', async () => {
      await broadcastPCBAssigned('STR-001', 'pcb-1');

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'global',
        'strap:pcb-assigned',
        { strapId: 'STR-001', pcbId: 'pcb-1' }
      );
    });

    it('should skip when no broadcaster available', async () => {
      (getBroadcaster as jest.Mock).mockReturnValue(null);

      await broadcastPCBAssigned('STR-001', 'pcb-1');

      expect(mockBroadcaster.broadcastToRoom).not.toHaveBeenCalled();
    });
  });

  describe('broadcastStrapScrapped', () => {
    it('should broadcast strap scrapped event', async () => {
      await broadcastStrapScrapped(
        'wf-1',
        'STR-001',
        'Defective',
        new Date(),
        true,
        ['comp-1'],
        ['Salvaged comp-1'],
        'user-1'
      );

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'workflow:wf-1',
        'strap.scrapped',
        expect.objectContaining({
          type: 'strap.scrapped',
          data: expect.objectContaining({
            uid: 'STR-001',
            scrapReason: 'Defective',
            salvagePCB: true,
          }),
        })
      );
    });
  });

  describe('broadcastBulkScrap', () => {
    it('should broadcast bulk scrap results', async () => {
      const successful = [
        { uid: 'STR-001', scrapReason: 'Defective', salvagePCB: true },
        { uid: 'STR-002', scrapReason: 'Defective', salvagePCB: false },
      ];

      await broadcastBulkScrap('wf-1', successful, 2, 2, 0, 'admin');

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'workflow:wf-1',
        'strap.bulk-scrapped',
        expect.objectContaining({
          type: 'strap.bulk-scrapped',
          data: expect.objectContaining({
            totalCount: 2,
            successCount: 2,
            failureCount: 0,
          }),
        })
      );
    });
  });

  describe('broadcastStrapUnscrapped', () => {
    it('should broadcast strap unscrapped event', async () => {
      await broadcastStrapUnscrapped('wf-1', 'STR-001', 'InProgress', 2, 'admin');

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'workflow:wf-1',
        'strap.unscrapped',
        expect.objectContaining({
          type: 'strap.unscrapped',
          data: expect.objectContaining({
            uid: 'STR-001',
            restoredStatus: 'InProgress',
            restoredStepIndex: 2,
          }),
        })
      );
    });
  });

  describe('broadcastStrapCompleted', () => {
    it('should broadcast strap completed event', async () => {
      const metrics = { totalDuration: 3600000 };

      await broadcastStrapCompleted('wf-1', 'STR-001', 'admin', metrics);

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'workflow:wf-1',
        'strap.completed',
        expect.objectContaining({
          type: 'strap.completed',
          strapUid: 'STR-001',
          completedBy: 'admin',
          isAvailableForOrders: true,
        })
      );
    });
  });

  describe('broadcastStrapQuarantined', () => {
    it('should broadcast strap quarantined event', async () => {
      await broadcastStrapQuarantined('wf-1', 'STR-001', 'Quality Issue', 'Defect found', 'admin');

      expect(mockBroadcaster.broadcastToRoom).toHaveBeenCalledWith(
        'workflow:wf-1',
        'strap.quarantined',
        expect.objectContaining({
          type: 'strap.quarantined',
          strapUid: 'STR-001',
          reason: 'Quality Issue',
          issueDescription: 'Defect found',
          quarantinedBy: 'admin',
        })
      );
    });
  });
});
