/**
 * Unit Tests for Strap PCB Service
 * Story 6.7: Unit Test Suite Enhancement - Phase 4 AC 7
 */
import {
  assignPCB,
  bulkAssignPCBs,
  getAvailablePCBs,
} from '../../../src/services/strap-pcb.service';
import { prisma } from '../../../src/utils/prisma';
import { AppError } from '../../../src/utils/errors';
import { PCBStatus } from '@prisma/client';

// Mock prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    strap: { findUnique: jest.fn(), update: jest.fn() },
    pCB: { findUnique: jest.fn(), update: jest.fn() },
  },
}));

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// Mock helpers
jest.mock('../../../src/services/helpers/strap-websocket.helper', () => ({
  broadcastPCBAssigned: jest.fn(),
}));

// Mock PCBService
const mockPCBService = {
  findBySerial: jest.fn(),
  checkCompatibility: jest.fn(),
  updateStatus: jest.fn(),
  getAvailable: jest.fn(),
};

jest.mock('../../../src/services/pcb.service', () => ({
  PCBService: jest.fn().mockImplementation(() => mockPCBService),
}));

// Mock scrap service (for forceScrap)
jest.mock('../../../src/services/strap-scrap.service', () => ({
  scrapStrap: jest.fn(),
}));

describe('Strap PCB Service', () => {
  const mockStrap = {
    uid: 'STR-2025-001',
    workflowId: 'wf-1',
    components: [{ componentId: 'comp-1' }, { componentId: 'comp-2' }],
    workflow: { id: 'wf-1' },
    pcb: null,
  };

  const mockPCB = {
    id: 'pcb-1',
    serialNumber: 'PCB-001',
    componentId: 'pcb-comp-1',
    status: 'Available',
    currentStrapId: null,
    history: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockPCBService.findBySerial.mockResolvedValue(mockPCB);
    mockPCBService.checkCompatibility.mockResolvedValue(true);
    mockPCBService.updateStatus.mockResolvedValue({ ...mockPCB, status: 'Assigned' });
    (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
    (prisma.strap.update as jest.Mock).mockResolvedValue({
      ...mockStrap,
      pcb: { ...mockPCB, status: 'Assigned' },
    });
  });

  describe('assignPCB', () => {
    it('should assign PCB to strap', async () => {
      const result = await assignPCB('STR-2025-001', { pcbSerialNumber: 'PCB-001' }, 'user-1');

      expect(prisma.strap.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            pcb: { connect: { id: 'pcb-1' } },
          }),
        })
      );
      expect(result.pcb.status).toBe('Assigned');
    });

    it('should throw if PCB not found', async () => {
      mockPCBService.findBySerial.mockResolvedValue(null);

      await expect(
        assignPCB('STR-2025-001', { pcbSerialNumber: 'INVALID' }, 'user-1')
      ).rejects.toThrow('not found');
    });

    it('should throw if PCB already assigned without forceScrap', async () => {
      mockPCBService.findBySerial.mockResolvedValue({
        ...mockPCB,
        status: 'Assigned',
        currentStrapId: 'OTHER-STRAP',
      });

      await expect(
        assignPCB('STR-2025-001', { pcbSerialNumber: 'PCB-001' }, 'user-1')
      ).rejects.toThrow('already assigned');
    });

    it('should scrap conflicting strap when forceScrap is true', async () => {
      const { scrapStrap } = require('../../../src/services/strap-scrap.service');
      mockPCBService.findBySerial.mockResolvedValue({
        ...mockPCB,
        status: 'Assigned',
        currentStrapId: 'OTHER-STRAP',
      });

      await assignPCB('STR-2025-001', { pcbSerialNumber: 'PCB-001', forceScrap: true }, 'user-1');

      expect(scrapStrap).toHaveBeenCalledWith(
        'OTHER-STRAP',
        'PCB reassigned',
        false,
        'user-1',
        undefined,
        undefined,
        undefined
      );
    });

    it('should throw if strap not found', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        assignPCB('INVALID', { pcbSerialNumber: 'PCB-001' }, 'user-1')
      ).rejects.toThrow('not found');
    });

    it('should check PCB compatibility with strap components', async () => {
      await assignPCB('STR-2025-001', { pcbSerialNumber: 'PCB-001' }, 'user-1');

      expect(mockPCBService.checkCompatibility).toHaveBeenCalledWith(
        'pcb-comp-1',
        ['comp-1', 'comp-2'],
        undefined
      );
    });

    it('should throw if PCB is incompatible', async () => {
      mockPCBService.checkCompatibility.mockResolvedValue(false);

      await expect(
        assignPCB('STR-2025-001', { pcbSerialNumber: 'PCB-001' }, 'user-1')
      ).rejects.toThrow('not compatible');
    });

    it('should update PCB status to Assigned', async () => {
      await assignPCB('STR-2025-001', { pcbSerialNumber: 'PCB-001' }, 'user-1');

      expect(mockPCBService.updateStatus).toHaveBeenCalledWith(
        'pcb-1',
        PCBStatus.Assigned,
        'STR-2025-001',
        'user-1',
        undefined
      );
    });

    it('should broadcast PCB assigned event', async () => {
      const { broadcastPCBAssigned } = require('../../../src/services/helpers/strap-websocket.helper');

      await assignPCB('STR-2025-001', { pcbSerialNumber: 'PCB-001' }, 'user-1');

      expect(broadcastPCBAssigned).toHaveBeenCalledWith('STR-2025-001', 'pcb-1');
    });
  });

  describe('bulkAssignPCBs', () => {
    it('should process multiple assignments', async () => {
      const assignments = [
        { strapUID: 'STR-001', pcbSerialNumber: 'PCB-001' },
        { strapUID: 'STR-002', pcbSerialNumber: 'PCB-002' },
      ];

      const result = await bulkAssignPCBs(assignments, 'user-1');

      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
    });

    it('should track failed assignments', async () => {
      mockPCBService.findBySerial
        .mockResolvedValueOnce(mockPCB)
        .mockResolvedValueOnce(null);

      const assignments = [
        { strapUID: 'STR-001', pcbSerialNumber: 'PCB-001' },
        { strapUID: 'STR-002', pcbSerialNumber: 'INVALID' },
      ];

      const result = await bulkAssignPCBs(assignments, 'user-1');

      expect(result.successful).toHaveLength(1);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toContain('not found');
    });

    it('should reject assignments with missing fields', async () => {
      const assignments = [
        { strapUID: 'STR-001', pcbSerialNumber: '' },
        { strapUID: '', pcbSerialNumber: 'PCB-002' },
      ];

      const result = await bulkAssignPCBs(assignments, 'user-1');

      expect(result.failed).toHaveLength(2);
      expect(result.failed[0].error).toContain('Missing required fields');
    });
  });

  describe('getAvailablePCBs', () => {
    beforeEach(() => {
      mockPCBService.getAvailable.mockResolvedValue({
        data: [
          { id: 'pcb-1', serialNumber: 'PCB-001' },
          { id: 'pcb-2', serialNumber: 'PCB-002' },
        ],
        total: 2,
      });
    });

    it('should return available PCBs', async () => {
      const result = await getAvailablePCBs();

      expect(result).toHaveLength(2);
      expect(mockPCBService.getAvailable).toHaveBeenCalled();
    });

    it('should filter by component IDs', async () => {
      await getAvailablePCBs(['comp-1', 'comp-2']);

      expect(mockPCBService.getAvailable).toHaveBeenCalledWith(
        ['comp-1', 'comp-2'],
        100,
        0
      );
    });

    it('should apply limit and offset', async () => {
      await getAvailablePCBs(undefined, 50, 10);

      expect(mockPCBService.getAvailable).toHaveBeenCalledWith(undefined, 50, 10);
    });

    it('should throw on service error', async () => {
      mockPCBService.getAvailable.mockRejectedValue(new Error('DB error'));

      await expect(getAvailablePCBs()).rejects.toThrow('Failed to get available PCBs');
    });
  });
});
