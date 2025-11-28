/**
 * Order Allocation Controller
 * Story 5.2: Inventory Allocation to Orders
 *
 * HTTP request handlers for order allocation endpoints
 */

import { Request, Response, NextFunction } from 'express';
import { OrderAllocationService } from '../services/order-allocation.service';
import { prisma } from '../utils/prisma';
import {
  AllocationRequestSchema,
  DeallocationRequestSchema,
  AutoAllocationRequestSchema,
  AvailableStrapsQuerySchema,
} from '@shared/schemas';
import { AppError } from '../utils/errors';

const allocationService = new OrderAllocationService(prisma);

/**
 * GET /api/v1/orders/:id/available-straps
 * Get available straps matching order item requirements
 * AC #1: Allocation interface shows available straps matching order requirements
 */
export async function getAvailableStraps(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate query parameters
    const validatedQuery = AvailableStrapsQuerySchema.parse(req.query);

    const result = await allocationService.getAvailableStraps(id, validatedQuery.orderItemIndex, {
      sortBy: validatedQuery.sortBy,
      sortOrder: validatedQuery.sortOrder,
      limit: validatedQuery.limit,
      offset: validatedQuery.offset,
    });

    res.status(200).json({
      success: true,
      data: result.straps,
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/orders/:id/allocate
 * Manually allocate straps to order
 * AC #1, #2: Manual allocation based on selection
 * AC #4: Allocation lock prevents double-booking
 */
export async function allocateStraps(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validatedData = AllocationRequestSchema.parse(req.body);

    // Extract user info from authenticated request
    const userId = (req as any).user?.id;
    const userName = (req as any).user?.name || (req as any).user?.email;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    const result = await allocationService.allocateStraps(
      id,
      validatedData.strapUids,
      validatedData.orderItemIndex,
      userId,
      userName
    );

    res.status(200).json({
      success: result.success,
      data: {
        order: result.order,
        allocatedCount: result.allocatedCount,
        failedUids: result.failedUids,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/orders/:id/deallocate
 * De-allocate straps from order
 * AC #5: De-allocation capability for order changes
 * AC #6: Allocation history and audit trail (reason required)
 */
export async function deallocateStraps(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validatedData = DeallocationRequestSchema.parse(req.body);

    // Extract user info from authenticated request
    const userId = (req as any).user?.id;
    const userName = (req as any).user?.name || (req as any).user?.email;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    const result = await allocationService.deallocateStraps(
      id,
      validatedData.strapUids,
      validatedData.reason,
      userId,
      userName
    );

    res.status(200).json({
      success: result.success,
      data: {
        order: result.order,
        deallocatedCount: result.allocatedCount,
        failedUids: result.failedUids,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/orders/:id/auto-allocate
 * Automatic allocation using FIFO or priority strategy
 * AC #2: Manual or automatic allocation based on FIFO or priorities
 */
export async function autoAllocate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validatedData = AutoAllocationRequestSchema.parse(req.body);

    // Extract user info from authenticated request
    const userId = (req as any).user?.id;
    const userName = (req as any).user?.name || (req as any).user?.email;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    const result = await allocationService.autoAllocate(
      id,
      validatedData.strategy,
      userId,
      userName,
      validatedData.orderItemIndex
    );

    res.status(200).json({
      success: result.success,
      data: {
        order: result.order,
        allocatedCount: result.allocatedCount,
        failedUids: result.failedUids,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/orders/:id/allocation-history
 * Get allocation audit trail for an order
 * AC #6: Allocation history and audit trail
 */
export async function getAllocationHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const history = await allocationService.getAllocationHistory(id);

    res.status(200).json({
      success: true,
      data: history,
    });
  } catch (error) {
    next(error);
  }
}
