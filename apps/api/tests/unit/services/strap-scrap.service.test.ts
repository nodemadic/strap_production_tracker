/**
 * Unit Tests for Strap Scrap Service
 * Story 6.7: Unit Test Suite Enhancement - Phase 4 AC 7
 */
import {
  scrapStrap,
  bulkScrapStraps,
  unscrapStrap,
} from '../../../src/services/strap-scrap.service';
import { prisma } from '../../../src/utils/prisma';
import { AppError } from '../../../src/utils/errors';

// Mock prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    $transaction: jest.fn((fn) => fn(mockTx)),
    strap: { findUnique: jest.fn(), update: jest.fn() },
    pCB: { findUnique: jest.fn(), update: jest.fn() },
    component: { findUnique: jest.fn(), update: jest.fn() },
    inventoryAdjustment: { create: jest.fn() },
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
  broadcastStrapScrapped: jest.fn(),
  broadcastBulkScrap: jest.fn(),
  broadcastStrapUnscrapped: jest.fn(),
}));

jest.mock('../../../src/services/helpers/strap-validation.helper', () => ({
  validateStrapNotScrapped: jest.fn(),
  validateStrapIsScrapped: jest.fn(),
  validateScrapReversalWindow: jest.fn(),
  validateBulkOperationLimit: jest.fn(),
}));

jest.mock('../../../src/services/helpers/strap-history.helper', () => ({
  determineRestoredStatus: jest.fn(() => 'InProgress'),
}));

const mockTx = {
  strap: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  pCB: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  component: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  inventoryAdjustment: {
    create: jest.fn(),
  },
};

describe('Strap Scrap Service', () => {
  const mockStrap = {
    uid: 'STR-2025-001',
    status: 'InProgress',
    workflowId: 'wf-1',
    pcbId: null,
    components: [
      { componentId: 'comp-1', quantity: 2 },
    ],
    productionNotes: null,
    stepHistory: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockTx.strap.findUnique.mockResolvedValue({ ...mockStrap, workflow: { id: 'wf-1' } });
    mockTx.strap.update.mockResolvedValue({ ...mockStrap, status: 'Scrapped' });
    (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(mockTx));
  });

  describe('scrapStrap', () => {
    it('should update strap status to Scrapped', async () => {
      const result = await scrapStrap('STR-2025-001', 'Defective', false, 'user-1');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'Scrapped',
            scrapReason: 'Defective',
          }),
        })
      );
    });

    it('should throw if strap not found', async () => {
      mockTx.strap.findUnique.mockResolvedValue(null);

      await expect(scrapStrap('INVALID', 'reason', false, 'user-1')).rejects.toThrow('not found');
    });

    it('should validate strap is not already scrapped', async () => {
      const { validateStrapNotScrapped } = require('../../../src/services/helpers/strap-validation.helper');

      await scrapStrap('STR-2025-001', 'Defective', false, 'user-1');

      expect(validateStrapNotScrapped).toHaveBeenCalled();
    });

    it('should salvage PCB when requested', async () => {
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { id: 'pcb-1', serialNumber: 'PCB-001', testStatus: 'Pass' },
        workflow: { id: 'wf-1' },
      });
      mockTx.pCB.findUnique.mockResolvedValue({
        id: 'pcb-1',
        serialNumber: 'PCB-001',
        testStatus: 'Pass',
        history: [],
      });

      await scrapStrap('STR-2025-001', 'Defective', true, 'user-1');

      expect(mockTx.pCB.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'Salvaged' }),
        })
      );
    });

    it('should not salvage PCB with failed test status', async () => {
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        pcbId: 'pcb-1',
        pcb: { id: 'pcb-1', serialNumber: 'PCB-001' },
        workflow: { id: 'wf-1' },
      });
      mockTx.pCB.findUnique.mockResolvedValue({
        id: 'pcb-1',
        serialNumber: 'PCB-001',
        testStatus: 'Fail',
        history: [],
      });

      await scrapStrap('STR-2025-001', 'Defective', true, 'user-1');

      expect(mockTx.pCB.update).not.toHaveBeenCalled();
    });

    it('should salvage specified components', async () => {
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        components: [{ componentId: 'comp-1', quantity: 2 }],
        workflow: { id: 'wf-1' },
      });
      mockTx.component.findUnique.mockResolvedValue({
        id: 'comp-1',
        name: 'Test Component',
        category: 'Enclosure',
        currentStock: 10,
        metadata: { isSalvageable: true },
      });

      await scrapStrap('STR-2025-001', 'Defective', false, 'user-1', ['comp-1']);

      expect(mockTx.component.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ currentStock: 12 }),
        })
      );
      expect(mockTx.inventoryAdjustment.create).toHaveBeenCalled();
    });

    it('should broadcast WebSocket event', async () => {
      const { broadcastStrapScrapped } = require('../../../src/services/helpers/strap-websocket.helper');

      await scrapStrap('STR-2025-001', 'Defective', false, 'user-1');

      expect(broadcastStrapScrapped).toHaveBeenCalled();
    });
  });

  describe('bulkScrapStraps', () => {
    beforeEach(() => {
      mockTx.strap.findUnique.mockResolvedValue({ ...mockStrap, workflow: { id: 'wf-1' } });
    });

    it('should validate bulk operation limit', async () => {
      const { validateBulkOperationLimit } = require('../../../src/services/helpers/strap-validation.helper');

      await bulkScrapStraps(['STR-001', 'STR-002'], 'Defective', false, 'user-1');

      expect(validateBulkOperationLimit).toHaveBeenCalled();
    });

    it('should scrap all straps in transaction', async () => {
      const result = await bulkScrapStraps(['STR-001', 'STR-002'], 'Defective', false, 'user-1');

      expect(result.successCount).toBe(2);
      expect(result.totalCount).toBe(2);
    });

    it('should broadcast bulk scrap event', async () => {
      const { broadcastBulkScrap } = require('../../../src/services/helpers/strap-websocket.helper');
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue({ workflowId: 'wf-1' });

      await bulkScrapStraps(['STR-001', 'STR-002'], 'Defective', false, 'user-1');

      expect(broadcastBulkScrap).toHaveBeenCalled();
    });
  });

  describe('unscrapStrap', () => {
    beforeEach(() => {
      mockTx.strap.findUnique.mockResolvedValue({
        ...mockStrap,
        status: 'Scrapped',
        scrappedAt: new Date(),
      });
      mockTx.strap.update.mockResolvedValue({ ...mockStrap, status: 'InProgress' });
    });

    it('should validate strap is scrapped', async () => {
      const { validateStrapIsScrapped } = require('../../../src/services/helpers/strap-validation.helper');

      await unscrapStrap('STR-2025-001', 'Error in judgment', 'user-1');

      expect(validateStrapIsScrapped).toHaveBeenCalled();
    });

    it('should validate reversal time window', async () => {
      const { validateScrapReversalWindow } = require('../../../src/services/helpers/strap-validation.helper');

      await unscrapStrap('STR-2025-001', 'Error in judgment', 'user-1');

      expect(validateScrapReversalWindow).toHaveBeenCalled();
    });

    it('should restore strap to previous status', async () => {
      await unscrapStrap('STR-2025-001', 'Error in judgment', 'user-1');

      expect(mockTx.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'InProgress',
            scrapReason: null,
            scrappedAt: null,
          }),
        })
      );
    });

    it('should broadcast unscrapped event', async () => {
      const { broadcastStrapUnscrapped } = require('../../../src/services/helpers/strap-websocket.helper');

      await unscrapStrap('STR-2025-001', 'Error in judgment', 'user-1');

      expect(broadcastStrapUnscrapped).toHaveBeenCalled();
    });
  });
});
