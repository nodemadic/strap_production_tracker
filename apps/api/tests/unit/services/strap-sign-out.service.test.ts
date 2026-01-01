/**
 * Unit Tests for StrapSignOutService
 * Story 5.7: Engineer Sign-Out System
 */

import strapSignOutService from '../../../src/services/strap-sign-out.service';
import { prisma } from '../../../src/utils/prisma';
import { AppError, ForbiddenError } from '../../../src/utils/errors';

// Mock Prisma and logger
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    strap: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    finishedStrap: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
    strapSignOutLog: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('StrapSignOutService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Setup transaction mock to pass prisma as tx
    (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => callback(prisma));
  });

  describe('signOutStrap', () => {
    const mockStrap = {
      uid: 'STRAP-001',
      status: 'Complete',
      finishedStrap: {
        strapUid: 'STRAP-001',
        isSignedOut: false,
        isAvailableForOrders: true,
      },
    };

    it('should successfully sign out a finished strap', async () => {
      const userId = 'user-123';
      const signOutData = {
        reason: 'Testing firmware compatibility',
        expectedReturnDate: '2024-12-15T00:00:00.000Z',
      };

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.finishedStrap.update as jest.Mock).mockResolvedValue({
        ...mockStrap.finishedStrap,
        isSignedOut: true,
        signedOutBy: userId,
        signedOutAt: new Date(),
        signOutReason: signOutData.reason,
        expectedReturnDate: new Date(signOutData.expectedReturnDate),
      });
      (prisma.strapSignOutLog.create as jest.Mock).mockResolvedValue({});

      const result = await strapSignOutService.signOutStrap('STRAP-001', userId, signOutData);

      expect(prisma.strap.findUnique).toHaveBeenCalledWith({
        where: { uid: 'STRAP-001' },
        include: expect.objectContaining({
          finishedStrap: true,
        }),
      });
      expect(prisma.finishedStrap.update).toHaveBeenCalledWith({
        where: { strapUid: 'STRAP-001' },
        data: expect.objectContaining({
          isSignedOut: true,
          signedOutBy: userId,
          signOutReason: signOutData.reason,
        }),
      });
      expect(prisma.strapSignOutLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          strapUid: 'STRAP-001',
          action: 'SIGN_OUT',
          performedBy: userId,
          reason: signOutData.reason,
        }),
      });
      expect(result.isSignedOut).toBe(true);
    });

    it('should throw error if strap not found', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        strapSignOutService.signOutStrap('INVALID-UID', 'user-123', { reason: 'test' })
      ).rejects.toThrow(AppError);
    });

    it('should throw error if strap is not complete', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue({
        ...mockStrap,
        finishedStrap: null,
      });

      await expect(
        strapSignOutService.signOutStrap('STRAP-001', 'user-123', { reason: 'test' })
      ).rejects.toThrow('Strap is not complete');
    });

    it('should throw error if strap is already signed out', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue({
        ...mockStrap,
        finishedStrap: {
          ...mockStrap.finishedStrap,
          isSignedOut: true,
        },
      });

      await expect(
        strapSignOutService.signOutStrap('STRAP-001', 'user-123', { reason: 'test' })
      ).rejects.toThrow('Strap is already signed out');
    });
  });

  describe('signInStrap', () => {
    const mockStrap = {
      uid: 'STRAP-001',
      finishedStrap: {
        strapUid: 'STRAP-001',
        isSignedOut: true,
        signedOutBy: 'user-123',
        signOutReason: 'Testing',
      },
    };

    it('should successfully sign in a strap by the borrower', async () => {
      const userId = 'user-123'; // Same as signedOutBy
      const signInData = { notes: 'Testing completed successfully' };

      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({});
      (prisma.finishedStrap.update as jest.Mock).mockResolvedValue({
        ...mockStrap.finishedStrap,
        isSignedOut: false,
        signedOutBy: null,
        signedOutAt: null,
        signOutReason: null,
        expectedReturnDate: null,
      });
      (prisma.strapSignOutLog.create as jest.Mock).mockResolvedValue({});

      const result = await strapSignOutService.signInStrap('STRAP-001', userId, 'Engineer', signInData);

      expect(prisma.finishedStrap.update).toHaveBeenCalledWith({
        where: { strapUid: 'STRAP-001' },
        data: {
          isSignedOut: false,
          signedOutBy: null,
          signedOutAt: null,
          signOutReason: null,
          expectedReturnDate: null,
        },
      });
      expect(prisma.strapSignOutLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          strapUid: 'STRAP-001',
          action: 'SIGN_IN',
          performedBy: userId,
          notes: signInData.notes,
        }),
      });
      expect(result.isSignedOut).toBe(false);
    });

    it('should allow admin to sign in any strap', async () => {
      const adminId = 'admin-456'; // Different from signedOutBy
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);
      (prisma.strap.update as jest.Mock).mockResolvedValue({});
      (prisma.finishedStrap.update as jest.Mock).mockResolvedValue({
        ...mockStrap.finishedStrap,
        isSignedOut: false,
      });
      (prisma.strapSignOutLog.create as jest.Mock).mockResolvedValue({});

      const result = await strapSignOutService.signInStrap('STRAP-001', adminId, 'Admin', {});

      expect(result.isSignedOut).toBe(false);
    });

    it('should throw error if non-borrower non-admin tries to sign in', async () => {
      const otherUserId = 'other-user-789';
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(mockStrap);

      await expect(
        strapSignOutService.signInStrap('STRAP-001', otherUserId, 'Engineer', {})
      ).rejects.toThrow(ForbiddenError);
    });

    it('should throw error if strap is not currently signed out', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue({
        ...mockStrap,
        finishedStrap: {
          ...mockStrap.finishedStrap,
          isSignedOut: false,
        },
      });

      await expect(
        strapSignOutService.signInStrap('STRAP-001', 'user-123', 'Engineer', {})
      ).rejects.toThrow('Strap is not currently signed out');
    });
  });

  describe('getSignedOutStraps', () => {
    const mockSignedOutItems = [
      {
        strapUid: 'STRAP-001',
        signedOutBy: 'user-123',
        signedOutAt: new Date('2024-12-01'),
        signOutReason: 'Testing',
        expectedReturnDate: new Date('2024-12-15'),
        signedOutByUser: { id: 'user-123', name: 'John Engineer', email: 'john@example.com' },
        strap: {
          uid: 'STRAP-001',
          workflow: { productLine: 'Respiration', productLineEntity: { id: 'pl-1', name: 'Respiration' } },
          pcb: { serialNumber: 'PCB-001' },
        },
      },
    ];

    it('should return list of signed-out straps', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue(mockSignedOutItems);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(1);

      const result = await strapSignOutService.getSignedOutStraps({});

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isSignedOut: true },
        })
      );
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should filter by engineerId', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(0);

      await strapSignOutService.getSignedOutStraps({ engineerId: 'user-123' });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isSignedOut: true, signedOutBy: 'user-123' },
        })
      );
    });

    it('should filter by date range', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(0);

      await strapSignOutService.getSignedOutStraps({
        fromDate: '2024-12-01',
        toDate: '2024-12-31',
      });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isSignedOut: true,
            signedOutAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        })
      );
    });

    it('should paginate results', async () => {
      (prisma.finishedStrap.findMany as jest.Mock).mockResolvedValue(mockSignedOutItems);
      (prisma.finishedStrap.count as jest.Mock).mockResolvedValue(100);

      const result = await strapSignOutService.getSignedOutStraps({ page: 2, limit: 25 });

      expect(prisma.finishedStrap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 25,
          take: 25,
        })
      );
      expect(result.page).toBe(2);
      expect(result.limit).toBe(25);
    });
  });

  describe('getSignOutHistory', () => {
    const mockLogs = [
      {
        id: 'log-1',
        strapUid: 'STRAP-001',
        action: 'SIGN_OUT',
        performedBy: 'user-123',
        performedAt: new Date('2024-12-01'),
        reason: 'Testing',
        user: { id: 'user-123', name: 'John', email: 'john@example.com' },
      },
      {
        id: 'log-2',
        strapUid: 'STRAP-001',
        action: 'SIGN_IN',
        performedBy: 'user-123',
        performedAt: new Date('2024-12-05'),
        notes: 'Testing complete',
        user: { id: 'user-123', name: 'John', email: 'john@example.com' },
      },
    ];

    it('should return sign-out history for a strap', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue({ uid: 'STRAP-001' });
      (prisma.strapSignOutLog.findMany as jest.Mock).mockResolvedValue(mockLogs);

      const result = await strapSignOutService.getSignOutHistory('STRAP-001');

      // Note: User relation was removed in schema update - no longer included
      expect(prisma.strapSignOutLog.findMany).toHaveBeenCalledWith({
        where: { strapUid: 'STRAP-001' },
        orderBy: { performedAt: 'asc' },
      });
      expect(result).toHaveLength(2);
      expect(result[0].action).toBe('SIGN_OUT');
      expect(result[1].action).toBe('SIGN_IN');
    });

    it('should throw error if strap not found', async () => {
      (prisma.strap.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        strapSignOutService.getSignOutHistory('INVALID-UID')
      ).rejects.toThrow(AppError);
    });
  });
});
