/**
 * Strap Sign-Out Controller
 * Story 5.7: Engineer Sign-Out System
 *
 * HTTP request handlers for strap sign-out/sign-in endpoints
 */

import { Request, Response, NextFunction } from 'express';
import strapSignOutService from '../services/strap-sign-out.service';
import {
  signOutStrapSchema,
  signInStrapSchema,
  signedOutStrapsQuerySchema,
} from '../schemas/strap-sign-out.schema';
import type { UserRole } from '@prisma/client';

/**
 * POST /api/v1/straps/:uid/sign-out
 * Sign out a strap for engineer borrowing
 * Authorization: Engineer, Admin only
 */
export async function signOutStrap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;
    // Use username for storage (matches pattern of other audit fields)
    const username = req.user!.username || req.user!.email;
    const validatedData = signOutStrapSchema.parse(req.body);

    const finishedStrap = await strapSignOutService.signOutStrap(
      uid,
      username,
      validatedData
    );

    res.status(200).json({
      success: true,
      data: finishedStrap,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/straps/:uid/sign-in
 * Sign in a previously signed-out strap
 * Authorization: All authenticated (permission checked in service)
 */
export async function signInStrap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;
    // Use username for permission check (matches stored signedOutBy)
    const username = req.user!.username || req.user!.email;
    const userRole = req.user!.role as UserRole;
    const validatedData = signInStrapSchema.parse(req.body);

    const finishedStrap = await strapSignOutService.signInStrap(
      uid,
      username,
      userRole,
      validatedData
    );

    res.status(200).json({
      success: true,
      data: finishedStrap,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/straps/signed-out
 * Get list of signed-out straps with filtering
 * Authorization: All authenticated users
 */
export async function getSignedOutStraps(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedQuery = signedOutStrapsQuerySchema.parse(req.query);

    const result = await strapSignOutService.getSignedOutStraps(validatedQuery);

    res.status(200).json({
      success: true,
      data: result.items,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: Math.ceil(result.total / result.limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/straps/:uid/sign-out-history
 * Get sign-out history for a specific strap
 * Authorization: All authenticated users
 */
export async function getSignOutHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;

    const history = await strapSignOutService.getSignOutHistory(uid);

    res.status(200).json({
      success: true,
      data: history,
    });
  } catch (error) {
    next(error);
  }
}
