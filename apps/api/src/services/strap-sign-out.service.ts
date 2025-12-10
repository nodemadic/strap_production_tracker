/**
 * Strap Sign-Out Service
 * Story 5.7: Engineer Sign-Out System
 * Handles sign-out/sign-in of finished straps for engineer borrowing
 */

import { prisma } from '../utils/prisma';
import { AppError, ForbiddenError } from '../utils/errors';
import { logger } from '../utils/logger';
import type { Prisma, FinishedStrap, StrapSignOutLog, UserRole } from '@prisma/client';

// Types for sign-out/sign-in requests
export interface SignOutStrapRequest {
  reason: string;
  expectedReturnDate?: string;
}

export interface SignInStrapRequest {
  notes?: string;
}

export interface SignedOutStrapsFilter {
  engineerId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}

// Response type for signed-out straps list
export interface SignedOutStrapListItem {
  strapUid: string;
  signedOutBy: string;
  signedOutAt: string;
  signOutReason: string;
  expectedReturnDate?: string;
  borrower: {
    id: string;
    name: string;
    email: string;
  };
  strap: {
    uid: string;
    serialNumber?: string;
    productLine?: {
      id: string;
      name: string;
    };
  };
}

/**
 * Task 2: Sign out a finished strap for engineer borrowing
 * AC #1, #2, #6
 */
export async function signOutStrap(
  uid: string,
  username: string,
  data: SignOutStrapRequest
): Promise<FinishedStrap> {
  try {
    // Use transaction for atomicity
    const result = await prisma.$transaction(async (tx) => {
      // Find the strap and its finished record
      const strap = await tx.strap.findUnique({
        where: { uid },
        include: {
          finishedStrap: true,
          workflow: {
            select: {
              productLineEntity: true,
            },
          },
        },
      });

      if (!strap) {
        throw new AppError(`Strap with UID ${uid} not found`, 404, 'STRAP_NOT_FOUND');
      }

      // Validate strap is complete (has FinishedStrap record)
      if (!strap.finishedStrap) {
        throw new AppError('Strap is not complete', 400, 'STRAP_NOT_COMPLETE');
      }

      // Validate strap is not already signed out
      if (strap.finishedStrap.isSignedOut) {
        throw new AppError('Strap is already signed out', 400, 'STRAP_ALREADY_SIGNED_OUT');
      }

      // Parse expected return date if provided
      const expectedReturn = data.expectedReturnDate ? new Date(data.expectedReturnDate) : null;

      // Update FinishedStrap with sign-out information
      // Store username (not userId) for display purposes
      const now = new Date();
      const updatedFinishedStrap = await tx.finishedStrap.update({
        where: { strapUid: uid },
        data: {
          isSignedOut: true,
          signedOutBy: username,
          signedOutAt: now,
          signOutReason: data.reason,
          expectedReturnDate: expectedReturn,
        },
      });

      // Update denormalized flag on Strap for efficient querying
      await tx.strap.update({
        where: { uid },
        data: { isSignedOut: true },
      });

      // Create sign-out log entry
      await tx.strapSignOutLog.create({
        data: {
          strapUid: uid,
          action: 'SIGN_OUT',
          performedBy: username,
          performedAt: now,
          reason: data.reason,
          expectedReturn: expectedReturn,
        },
      });

      logger.info('Strap signed out successfully', {
        strapUid: uid,
        signedOutBy: username,
        reason: data.reason,
        expectedReturn: expectedReturn?.toISOString(),
      });

      return updatedFinishedStrap;
    });

    return result;
  } catch (error) {
    logger.error('Error signing out strap:', { uid, username, error });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to sign out strap', 500, 'SIGN_OUT_FAILED');
  }
}

/**
 * Task 3: Sign in a previously signed-out strap
 * AC #4, #5, #6
 */
export async function signInStrap(
  uid: string,
  username: string,
  userRole: UserRole,
  data: SignInStrapRequest
): Promise<FinishedStrap> {
  try {
    // Use transaction for atomicity
    const result = await prisma.$transaction(async (tx) => {
      // Find the strap and its finished record
      const strap = await tx.strap.findUnique({
        where: { uid },
        include: {
          finishedStrap: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap with UID ${uid} not found`, 404, 'STRAP_NOT_FOUND');
      }

      if (!strap.finishedStrap) {
        throw new AppError('Strap is not complete', 400, 'STRAP_NOT_COMPLETE');
      }

      // Validate strap is currently signed out
      if (!strap.finishedStrap.isSignedOut) {
        throw new AppError('Strap is not currently signed out', 400, 'STRAP_NOT_SIGNED_OUT');
      }

      // Check permissions: user must be borrower OR admin
      // Compare usernames since signedOutBy now stores username
      const isBorrower = strap.finishedStrap.signedOutBy === username;
      const isAdmin = userRole === 'Admin';

      if (!isBorrower && !isAdmin) {
        throw new ForbiddenError('Only the borrower or an admin can sign in this strap');
      }

      // Clear sign-out fields and restore availability
      const now = new Date();
      const updatedFinishedStrap = await tx.finishedStrap.update({
        where: { strapUid: uid },
        data: {
          isSignedOut: false,
          signedOutBy: null,
          signedOutAt: null,
          signOutReason: null,
          expectedReturnDate: null,
        },
      });

      // Update denormalized flag on Strap for efficient querying
      await tx.strap.update({
        where: { uid },
        data: { isSignedOut: false },
      });

      // Create sign-in log entry
      await tx.strapSignOutLog.create({
        data: {
          strapUid: uid,
          action: 'SIGN_IN',
          performedBy: username,
          performedAt: now,
          notes: data.notes || null,
        },
      });

      logger.info('Strap signed in successfully', {
        strapUid: uid,
        signedInBy: username,
        notes: data.notes,
      });

      return updatedFinishedStrap;
    });

    return result;
  } catch (error) {
    logger.error('Error signing in strap:', { uid, username, error });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to sign in strap', 500, 'SIGN_IN_FAILED');
  }
}

/**
 * Task 5: Get list of signed-out straps with filtering and pagination
 * AC #7, #8
 */
export async function getSignedOutStraps(
  filters: SignedOutStrapsFilter
): Promise<{
  items: SignedOutStrapListItem[];
  total: number;
  page: number;
  limit: number;
}> {
  try {
    const page = filters.page || 1;
    const limit = filters.limit || 50;
    const skip = (page - 1) * limit;

    // Build where clause
    const whereClause: Prisma.FinishedStrapWhereInput = {
      isSignedOut: true,
    };

    // Filter by engineer ID
    if (filters.engineerId) {
      whereClause.signedOutBy = filters.engineerId;
    }

    // Filter by date range
    if (filters.fromDate || filters.toDate) {
      whereClause.signedOutAt = {};
      if (filters.fromDate) {
        whereClause.signedOutAt.gte = new Date(filters.fromDate);
      }
      if (filters.toDate) {
        whereClause.signedOutAt.lte = new Date(filters.toDate);
      }
    }

    // Fetch signed-out straps with relations
    const [items, total] = await Promise.all([
      prisma.finishedStrap.findMany({
        where: whereClause,
        include: {
          strap: {
            select: {
              uid: true,
              size: true,
              workflow: {
                select: {
                  productLine: true,
                  productLineEntity: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },
              pcb: {
                select: {
                  serialNumber: true,
                },
              },
            },
          },
        },
        orderBy: {
          signedOutAt: 'desc',
        },
        skip,
        take: limit,
      }),
      prisma.finishedStrap.count({ where: whereClause }),
    ]);

    // Transform to response format
    // signedOutBy now stores the username directly for display
    const transformedItems: SignedOutStrapListItem[] = items.map((item) => ({
      strapUid: item.strapUid,
      signedOutBy: item.signedOutBy!,
      signedOutAt: item.signedOutAt!.toISOString(),
      signOutReason: item.signOutReason!,
      expectedReturnDate: item.expectedReturnDate?.toISOString(),
      borrower: {
        id: item.signedOutBy!, // Using username as ID since it's unique
        name: item.signedOutBy!, // Username stored directly
        email: '', // Email not stored, but not needed for display
      },
      strap: {
        uid: item.strap.uid,
        serialNumber: item.strap.pcb?.serialNumber,
        productLine: item.strap.workflow.productLineEntity || undefined,
      },
    }));

    logger.info('Signed-out straps retrieved', {
      total,
      page,
      limit,
      filters,
    });

    return {
      items: transformedItems,
      total,
      page,
      limit,
    };
  } catch (error) {
    logger.error('Error retrieving signed-out straps:', error);
    throw new AppError('Failed to retrieve signed-out straps', 500);
  }
}

/**
 * Task 6: Get sign-out history for a specific strap
 * AC #6
 */
export async function getSignOutHistory(
  strapUid: string
): Promise<StrapSignOutLog[]> {
  try {
    // Verify strap exists
    const strap = await prisma.strap.findUnique({
      where: { uid: strapUid },
    });

    if (!strap) {
      throw new AppError(`Strap with UID ${strapUid} not found`, 404, 'STRAP_NOT_FOUND');
    }

    // Fetch sign-out logs
    // Note: User relation removed in schema update
    const logs = await prisma.strapSignOutLog.findMany({
      where: { strapUid },
      orderBy: {
        performedAt: 'asc', // Chronological order
      },
    });

    logger.info('Sign-out history retrieved', {
      strapUid,
      logCount: logs.length,
    });

    return logs;
  } catch (error) {
    logger.error('Error retrieving sign-out history:', { strapUid, error });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to retrieve sign-out history', 500);
  }
}

/**
 * Helper: Get a signed-out strap's details (used for permission checks)
 */
export async function getSignedOutStrap(uid: string): Promise<FinishedStrap | null> {
  return prisma.finishedStrap.findUnique({
    where: { strapUid: uid },
  });
}

// Export as default service object
export default {
  signOutStrap,
  signInStrap,
  getSignedOutStraps,
  getSignOutHistory,
  getSignedOutStrap,
};
