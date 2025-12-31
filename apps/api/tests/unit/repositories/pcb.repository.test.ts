/**
 * Unit Tests for PCBRepository (Lifecycle Methods)
 * Story 2.5: PCB Lifecycle State Management
 */

import { PCBRepository } from '../../../src/repositories/pcb.repository';
import { PrismaClient, PCBStatus } from '@prisma/client';

describe('PCBRepository - Lifecycle Methods', () => {
  let repository: PCBRepository;
  let mockPrisma: any;

  beforeEach(() => {
    // Mock Prisma client
    mockPrisma = {
      pCB: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };

    repository = new PCBRepository(mockPrisma as unknown as PrismaClient);
  });

  describe('findByState', () => {
    it('should find PCBs by status', async () => {
      const mockPCBs = [
        {
          id: 'pcb-1',
          serialNumber: '000001',
          status: PCBStatus.Available,
          component: { id: 'comp-1', name: 'Test PCB' },
        },
        {
          id: 'pcb-2',
          serialNumber: '000002',
          status: PCBStatus.Available,
          component: { id: 'comp-1', name: 'Test PCB' },
        },
      ];

      mockPrisma.pCB.findMany.mockResolvedValue(mockPCBs);

      const result = await repository.findByState(PCBStatus.Available);

      expect(result).toEqual(mockPCBs);
      expect(mockPrisma.pCB.findMany).toHaveBeenCalledWith({
        where: { status: PCBStatus.Available },
        include: { component: true },
      });
    });

    it('should work with transaction client', async () => {
      const mockTx = { pCB: { findMany: jest.fn().mockResolvedValue([]) } };

      await repository.findByState(PCBStatus.Available, mockTx as any);

      expect(mockTx.pCB.findMany).toHaveBeenCalled();
    });
  });

  describe('findByStates', () => {
    it('should find PCBs by multiple statuses', async () => {
      const mockPCBs = [
        { id: 'pcb-1', status: PCBStatus.Available },
        { id: 'pcb-2', status: PCBStatus.Assigned },
      ];

      mockPrisma.pCB.findMany.mockResolvedValue(mockPCBs);

      const result = await repository.findByStates([
        PCBStatus.Available,
        PCBStatus.Assigned,
      ]);

      expect(result).toEqual(mockPCBs);
      expect(mockPrisma.pCB.findMany).toHaveBeenCalledWith({
        where: {
          status: {
            in: [PCBStatus.Available, PCBStatus.Assigned],
          },
        },
        include: { component: true },
      });
    });
  });

  describe('findQuarantined', () => {
    it('should find all quarantined PCBs without search term', async () => {
      const mockPCBs = [
        {
          id: 'pcb-1',
          status: PCBStatus.Quarantined,
          quarantineReason: 'Failed QA',
        },
      ];

      mockPrisma.pCB.findMany.mockResolvedValue(mockPCBs);

      const result = await repository.findQuarantined();

      expect(result).toEqual(mockPCBs);
      expect(mockPrisma.pCB.findMany).toHaveBeenCalledWith({
        where: {
          status: PCBStatus.Quarantined,
        },
        include: { component: true },
      });
    });

    it('should filter quarantined PCBs by search term', async () => {
      const mockPCBs = [
        {
          id: 'pcb-1',
          status: PCBStatus.Quarantined,
          quarantineReason: 'Failed QA test',
        },
      ];

      mockPrisma.pCB.findMany.mockResolvedValue(mockPCBs);

      const result = await repository.findQuarantined('Failed QA');

      expect(result).toEqual(mockPCBs);
      // SQLite doesn't support mode: 'insensitive', so just contains
      expect(mockPrisma.pCB.findMany).toHaveBeenCalledWith({
        where: {
          status: PCBStatus.Quarantined,
          quarantineReason: {
            contains: 'Failed QA',
          },
        },
        include: { component: true },
      });
    });
  });

  describe('updateState', () => {
    it('should update PCB state and append history entry', async () => {
      const mockPCB = {
        id: 'pcb-1',
        serialNumber: '000001',
        status: PCBStatus.Flashed,
        history: [
          {
            timestamp: '2025-01-01T00:00:00Z',
            fromState: 'Unflashed',
            toState: 'Flashed',
            userId: 'user-1',
            userName: 'Test User',
          },
        ],
      };

      const historyEntry = {
        timestamp: '2025-01-02T00:00:00Z',
        fromState: PCBStatus.Flashed,
        toState: PCBStatus.Available,
        userId: 'user-1',
        userName: 'Test User',
      };

      mockPrisma.pCB.findUnique.mockResolvedValue(mockPCB);
      mockPrisma.pCB.update.mockResolvedValue({
        ...mockPCB,
        status: PCBStatus.Available,
        history: [...mockPCB.history, historyEntry],
      });

      const result = await repository.updateState(
        'pcb-1',
        PCBStatus.Available,
        historyEntry
      );

      expect(result.status).toBe(PCBStatus.Available);
      expect(mockPrisma.pCB.findUnique).toHaveBeenCalledWith({
        where: { id: 'pcb-1' },
      });
      expect(mockPrisma.pCB.update).toHaveBeenCalledWith({
        where: { id: 'pcb-1' },
        data: {
          status: PCBStatus.Available,
          history: expect.arrayContaining([historyEntry]),
        },
        include: { component: true },
      });
    });

    it('should throw error if PCB not found', async () => {
      mockPrisma.pCB.findUnique.mockResolvedValue(null);

      await expect(
        repository.updateState('pcb-999', PCBStatus.Available, {})
      ).rejects.toThrow('PCB with id pcb-999 not found');
    });

    it('should handle empty history array', async () => {
      const mockPCB = {
        id: 'pcb-1',
        status: PCBStatus.Unflashed,
        history: [],
      };

      const historyEntry = {
        timestamp: '2025-01-01T00:00:00Z',
        fromState: PCBStatus.Unflashed,
        toState: PCBStatus.Flashed,
        userId: 'user-1',
        userName: 'Test User',
      };

      mockPrisma.pCB.findUnique.mockResolvedValue(mockPCB);
      mockPrisma.pCB.update.mockResolvedValue({
        ...mockPCB,
        status: PCBStatus.Flashed,
        history: [historyEntry],
      });

      const result = await repository.updateState(
        'pcb-1',
        PCBStatus.Flashed,
        historyEntry
      );

      expect(result.history).toHaveLength(1);
    });
  });

  describe('bulkUpdateState', () => {
    it('should update multiple PCBs with history', async () => {
      const pcb1 = {
        id: 'pcb-1',
        serialNumber: '000001',
        status: PCBStatus.Flashed,
        history: [],
      };
      const pcb2 = {
        id: 'pcb-2',
        serialNumber: '000002',
        status: PCBStatus.Flashed,
        history: [],
      };

      mockPrisma.pCB.findUnique
        .mockResolvedValueOnce(pcb1)
        .mockResolvedValueOnce(pcb2);

      mockPrisma.pCB.update
        .mockResolvedValueOnce({ ...pcb1, status: PCBStatus.Available })
        .mockResolvedValueOnce({ ...pcb2, status: PCBStatus.Available });

      const result = await repository.bulkUpdateState(
        ['pcb-1', 'pcb-2'],
        PCBStatus.Available,
        'user-1'
      );

      expect(result).toHaveLength(2);
      expect(result[0].status).toBe(PCBStatus.Available);
      expect(result[1].status).toBe(PCBStatus.Available);
      expect(mockPrisma.pCB.update).toHaveBeenCalledTimes(2);
    });

    it('should throw error if any PCB not found', async () => {
      mockPrisma.pCB.findUnique.mockResolvedValue(null);

      await expect(
        repository.bulkUpdateState(['pcb-999'], PCBStatus.Available, 'user-1')
      ).rejects.toThrow('PCB with id pcb-999 not found');
    });

    it('should create history entries for each PCB', async () => {
      const pcb1 = {
        id: 'pcb-1',
        status: PCBStatus.Flashed,
        history: [],
      };

      mockPrisma.pCB.findUnique.mockResolvedValue(pcb1);
      mockPrisma.pCB.update.mockResolvedValue({
        ...pcb1,
        status: PCBStatus.Available,
      });

      await repository.bulkUpdateState(['pcb-1'], PCBStatus.Available, 'user-1');

      expect(mockPrisma.pCB.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            history: expect.arrayContaining([
              expect.objectContaining({
                fromState: PCBStatus.Flashed,
                toState: PCBStatus.Available,
                userId: 'user-1',
              }),
            ]),
          }),
        })
      );
    });
  });
});
