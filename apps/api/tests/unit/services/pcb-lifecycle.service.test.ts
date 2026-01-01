/**
 * Unit Tests for PCBLifecycleService
 * Story 2.5: PCB Lifecycle State Management
 */

import { PCBLifecycleService } from '../../../src/services/pcb-lifecycle.service';
import { PCBRepository } from '../../../src/repositories/pcb.repository';
import { PrismaClient, PCBStatus } from '@prisma/client';
import { AppError } from '../../../src/utils/errors';

// Mock dependencies
jest.mock('../../../src/repositories/pcb.repository');
jest.mock('../../../src/utils/logger');

describe('PCBLifecycleService', () => {
  let lifecycleService: PCBLifecycleService;
  let mockPCBRepository: jest.Mocked<PCBRepository>;
  let mockPrisma: any;
  let mockPCBFindUnique: jest.Mock;
  let mockPCBUpdate: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();

    // Create mock Prisma client with user queries
    mockPCBFindUnique = jest.fn();
    mockPCBUpdate = jest.fn();
    const mockUserFindUnique = jest.fn().mockResolvedValue({ id: 'user-1', name: 'Test User' });

    mockPrisma = {
      $transaction: jest.fn((callback) => callback(mockPrisma)),
      user: {
        findUnique: mockUserFindUnique,
      },
      pCB: {
        findUnique: mockPCBFindUnique,
        update: mockPCBUpdate,
      },
    };

    // Create service instance
    lifecycleService = new PCBLifecycleService(mockPrisma);

    // Get mocked repository
    mockPCBRepository = (lifecycleService as any).pcbRepository as jest.Mocked<PCBRepository>;
  });

  describe('validateTransition', () => {
    it('should allow valid Unflashed → Flashed transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Unflashed, PCBStatus.Flashed)).toBe(true);
    });

    it('should allow valid Flashed → Available transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Flashed, PCBStatus.Available)).toBe(true);
    });

    it('should allow valid Flashed → Failed transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Flashed, PCBStatus.Failed)).toBe(true);
    });

    it('should allow valid Available → Assigned transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Available, PCBStatus.Assigned)).toBe(true);
    });

    it('should allow valid Assigned → InUse transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Assigned, PCBStatus.InUse)).toBe(true);
    });

    it('should allow valid InUse → Salvaged transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.InUse, PCBStatus.Salvaged)).toBe(true);
    });

    it('should allow valid InUse → Quarantined transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.InUse, PCBStatus.Quarantined)).toBe(true);
    });

    it('should allow valid Salvaged → Assigned transition (reuse)', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Salvaged, PCBStatus.Assigned)).toBe(true);
    });

    it('should reject invalid Failed → Assigned transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Failed, PCBStatus.Assigned)).toBe(false);
    });

    it('should reject invalid Quarantined → Assigned transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Quarantined, PCBStatus.Assigned)).toBe(false);
    });

    it('should reject invalid Unflashed → Available transition', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Unflashed, PCBStatus.Available)).toBe(false);
    });

    it('should reject invalid Available → InUse transition (must go through Assigned)', () => {
      expect(lifecycleService.validateTransition(PCBStatus.Available, PCBStatus.InUse)).toBe(false);
    });
  });

  describe('transitionPCBState', () => {
    const mockPCB = {
      id: 'pcb-123',
      serialNumber: '000001',
      status: PCBStatus.Flashed,
      history: [],
    };

    it('should successfully transition PCB state with history entry', async () => {
      mockPCBFindUnique.mockResolvedValue(mockPCB as any);
      mockPCBRepository.updateState.mockResolvedValue({ ...mockPCB, status: PCBStatus.Available } as any);

      const result = await lifecycleService.transitionPCBState(
        'pcb-123',
        PCBStatus.Available,
        'user-1',
        'Test notes'
      );

      expect(result.status).toBe(PCBStatus.Available);
      // Service looks up user by username, not id
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { username: 'user-1' },
        select: { name: true },
      });
      expect(mockPCBRepository.updateState).toHaveBeenCalledWith(
        'pcb-123',
        PCBStatus.Available,
        expect.objectContaining({
          fromState: PCBStatus.Flashed,
          toState: PCBStatus.Available,
          userId: 'user-1',
          userName: 'Test User',
          notes: 'Test notes',
        }),
        expect.anything() // Transaction client parameter
      );
    });

    it('should throw error if PCB not found', async () => {
      mockPCBFindUnique.mockResolvedValue(null);

      await expect(
        lifecycleService.transitionPCBState('pcb-999', PCBStatus.Available, 'user-1')
      ).rejects.toThrow(AppError);

      await expect(
        lifecycleService.transitionPCBState('pcb-999', PCBStatus.Available, 'user-1')
      ).rejects.toThrow('PCB with id pcb-999 not found');
    });

    it('should throw error for invalid transition', async () => {
      const failedPCB = { ...mockPCB, status: PCBStatus.Failed };
      mockPCBFindUnique.mockResolvedValue(failedPCB as any);

      await expect(
        lifecycleService.transitionPCBState('pcb-123', PCBStatus.Assigned, 'user-1')
      ).rejects.toThrow(AppError);

      await expect(
        lifecycleService.transitionPCBState('pcb-123', PCBStatus.Assigned, 'user-1')
      ).rejects.toThrow('Invalid state transition');
    });

    it('should require quarantine reason for Quarantined state', async () => {
      const inUsePCB = { ...mockPCB, status: PCBStatus.InUse };
      mockPCBFindUnique.mockResolvedValue(inUsePCB as any);

      await expect(
        lifecycleService.transitionPCBState('pcb-123', PCBStatus.Quarantined, 'user-1')
      ).rejects.toThrow(AppError);

      await expect(
        lifecycleService.transitionPCBState('pcb-123', PCBStatus.Quarantined, 'user-1')
      ).rejects.toThrow('Quarantine reason is required');
    });

    it('should include strapId in history when provided', async () => {
      mockPCBFindUnique.mockResolvedValue(mockPCB as any);
      mockPCBRepository.updateState.mockResolvedValue({ ...mockPCB, status: PCBStatus.Available } as any);

      await lifecycleService.transitionPCBState(
        'pcb-123',
        PCBStatus.Available,
        'user-1',
        undefined,
        undefined,
        'strap-456'
      );

      expect(mockPCBRepository.updateState).toHaveBeenCalledWith(
        'pcb-123',
        PCBStatus.Available,
        expect.objectContaining({
          strapId: 'strap-456',
        }),
        expect.anything() // Transaction client parameter
      );
    });
  });

  describe('bulkTransitionPCBState', () => {
    it('should successfully transition multiple PCBs', async () => {
      const pcb1 = { id: 'pcb-1', status: PCBStatus.Flashed, history: [] };
      const pcb2 = { id: 'pcb-2', status: PCBStatus.Flashed, history: [] };

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        mockPCBFindUnique
          .mockResolvedValueOnce(pcb1 as any)
          .mockResolvedValueOnce(pcb2 as any);
        return callback(mockPrisma);
      });

      mockPCBRepository.updateState
        .mockResolvedValueOnce({ ...pcb1, status: PCBStatus.Available } as any)
        .mockResolvedValueOnce({ ...pcb2, status: PCBStatus.Available } as any);

      const result = await lifecycleService.bulkTransitionPCBState(
        ['pcb-1', 'pcb-2'],
        PCBStatus.Available,
        'user-1'
      );

      expect(result.successful).toEqual(['pcb-1', 'pcb-2']);
      expect(result.failed).toEqual([]);
    });

    it('should return failed array for invalid transitions', async () => {
      const pcb1 = { id: 'pcb-1', status: PCBStatus.Failed, history: [] };

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        mockPCBFindUnique.mockResolvedValueOnce(pcb1 as any);
        await callback(mockPrisma);
        // Simulate transaction rollback by throwing
        throw new AppError('Some PCB transitions failed', 400);
      });

      const result = await lifecycleService.bulkTransitionPCBState(
        ['pcb-1'],
        PCBStatus.Assigned,
        'user-1'
      );

      expect(result.successful).toEqual([]);
      expect(result.failed.length).toBeGreaterThan(0);
    });
  });

  describe('getPCBHistory', () => {
    it('should return PCB history array', async () => {
      const history = [
        {
          timestamp: '2025-01-01T00:00:00Z',
          fromState: PCBStatus.Unflashed,
          toState: PCBStatus.Flashed,
          userId: 'user-1',
          userName: 'Test User',
        },
      ];

      mockPCBFindUnique.mockResolvedValue({ id: 'pcb-1', history } as any);

      const result = await lifecycleService.getPCBHistory('pcb-1');

      expect(result).toEqual(history);
    });

    it('should throw error if PCB not found', async () => {
      mockPCBFindUnique.mockResolvedValue(null);

      await expect(lifecycleService.getPCBHistory('pcb-999')).rejects.toThrow(AppError);
    });
  });

  describe('getPCBWarnings', () => {
    it('should return no warning for non-salvaged PCB', async () => {
      mockPCBFindUnique.mockResolvedValue({
        id: 'pcb-1',
        status: PCBStatus.Available,
        history: [],
      } as any);

      const result = await lifecycleService.getPCBWarnings('pcb-1');

      expect(result.hasWarning).toBe(false);
      expect(result.previousStraps).toEqual([]);
      expect(result.message).toBe('');
    });

    it('should return warning for salvaged PCB with previous strap assignments', async () => {
      const history = [
        {
          timestamp: '2025-01-01T00:00:00Z',
          fromState: PCBStatus.Assigned,
          toState: PCBStatus.InUse,
          userId: 'user-1',
          userName: 'Test User',
          strapId: 'strap-123',
        },
        {
          timestamp: '2025-01-02T00:00:00Z',
          fromState: PCBStatus.InUse,
          toState: PCBStatus.Salvaged,
          userId: 'user-1',
          userName: 'Test User',
        },
      ];

      mockPCBFindUnique.mockResolvedValue({
        id: 'pcb-1',
        status: PCBStatus.Salvaged,
        history,
      } as any);

      const result = await lifecycleService.getPCBWarnings('pcb-1');

      expect(result.hasWarning).toBe(true);
      expect(result.previousStraps).toEqual(['strap-123']);
      expect(result.message).toContain('previously used');
    });

    it('should return warning for salvaged PCB with no strap assignments', async () => {
      mockPCBFindUnique.mockResolvedValue({
        id: 'pcb-1',
        status: PCBStatus.Salvaged,
        history: [],
      } as any);

      const result = await lifecycleService.getPCBWarnings('pcb-1');

      expect(result.hasWarning).toBe(true);
      expect(result.previousStraps).toEqual([]);
      expect(result.message).toContain('no previous strap assignments');
    });
  });

  describe('quarantinePCB', () => {
    it('should quarantine PCB with reason', async () => {
      const pcb = { id: 'pcb-1', status: PCBStatus.InUse, history: [] };
      mockPCBFindUnique.mockResolvedValue(pcb as any);
      const quarantinedPCB = {
        ...pcb,
        status: PCBStatus.Quarantined,
        quarantineReason: 'Failed QA',
      };
      mockPCBRepository.updateState.mockResolvedValue(quarantinedPCB as any);
      // Mock the tx.pCB.update call that sets quarantine reason
      mockPCBUpdate.mockResolvedValue(quarantinedPCB as any);

      const result = await lifecycleService.quarantinePCB('pcb-1', 'Failed QA', 'user-1');

      expect(result.status).toBe(PCBStatus.Quarantined);
      // Verify transitionPCBState was called with quarantine details
      expect(mockPCBRepository.updateState).toHaveBeenCalledWith(
        'pcb-1',
        PCBStatus.Quarantined,
        expect.objectContaining({
          fromState: PCBStatus.InUse,
          toState: PCBStatus.Quarantined,
          userId: 'user-1',
          notes: 'Quarantined: Failed QA',
        }),
        expect.anything()
      );
    });

    it('should throw error if reason is empty', async () => {
      await expect(
        lifecycleService.quarantinePCB('pcb-1', '', 'user-1')
      ).rejects.toThrow(AppError);

      await expect(
        lifecycleService.quarantinePCB('pcb-1', '', 'user-1')
      ).rejects.toThrow('Quarantine reason is required');
    });
  });

  describe('getPCBsByState', () => {
    it('should return PCBs filtered by state', async () => {
      const pcbs = [
        { id: 'pcb-1', status: PCBStatus.Available },
        { id: 'pcb-2', status: PCBStatus.Available },
      ];

      mockPCBRepository.findByState.mockResolvedValue(pcbs as any);

      const result = await lifecycleService.getPCBsByState(PCBStatus.Available);

      expect(result).toEqual(pcbs);
      expect(mockPCBRepository.findByState).toHaveBeenCalledWith(PCBStatus.Available);
    });
  });

  describe('getPCBsByStates', () => {
    it('should return PCBs filtered by multiple states', async () => {
      const pcbs = [
        { id: 'pcb-1', status: PCBStatus.Available },
        { id: 'pcb-2', status: PCBStatus.Assigned },
      ];

      mockPCBRepository.findByStates.mockResolvedValue(pcbs as any);

      const result = await lifecycleService.getPCBsByStates([
        PCBStatus.Available,
        PCBStatus.Assigned,
      ]);

      expect(result).toEqual(pcbs);
      expect(mockPCBRepository.findByStates).toHaveBeenCalledWith([
        PCBStatus.Available,
        PCBStatus.Assigned,
      ]);
    });
  });

  describe('searchQuarantinedPCBs', () => {
    it('should search quarantined PCBs by reason', async () => {
      const pcbs = [{ id: 'pcb-1', status: PCBStatus.Quarantined }];

      mockPCBRepository.findQuarantined.mockResolvedValue(pcbs as any);

      const result = await lifecycleService.searchQuarantinedPCBs('Failed QA');

      expect(result).toEqual(pcbs);
      expect(mockPCBRepository.findQuarantined).toHaveBeenCalledWith('Failed QA');
    });
  });
});
