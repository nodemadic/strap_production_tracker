/**
 * Order Controller
 * Story 5.1: Order Entry and Management
 *
 * HTTP request handlers for order management endpoints
 */

import { Request, Response, NextFunction } from 'express';
import { OrderService } from '../services/order.service';
import { prisma } from '../utils/prisma';
import {
  CreateOrderSchema,
  UpdateOrderSchema,
  CancelOrderSchema,
  OrderFilterSchema,
} from '@shared/schemas';
import { AppError } from '../utils/errors';

const orderService = new OrderService(prisma);

/**
 * POST /api/v1/orders
 * Create new order
 * AC #1: Order entry form captures customer, products, quantities, delivery date
 */
export async function createOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validatedData = CreateOrderSchema.parse(req.body);

    // Extract user ID from authenticated request
    const userId = (req as any).user?.id;
    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Create order
    const order = await orderService.createOrder(
      validatedData.customer,
      validatedData.items,
      validatedData.requestedDelivery,
      validatedData.notes,
      userId
    );

    res.status(201).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/v1/orders/:id
 * Update existing order
 * AC #5: Order modification with change history
 */
export async function updateOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validatedData = UpdateOrderSchema.parse(req.body);

    // Extract user info from authenticated request
    const userId = (req as any).user?.id;
    const userName = (req as any).user?.name || (req as any).user?.email;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Update order
    const order = await orderService.updateOrder(
      id,
      validatedData,
      userId,
      userName
    );

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/orders/:id
 * Cancel order
 * AC #6: Order cancellation with inventory release
 */
export async function cancelOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validatedData = CancelOrderSchema.parse(req.body);

    // Extract user info from authenticated request
    const userId = (req as any).user?.id;
    const userName = (req as any).user?.name || (req as any).user?.email;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Cancel order
    await orderService.cancelOrder(id, validatedData.reason, userId, userName);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/orders/:id
 * Get order details
 * AC #2, #5: Order detail view with change history
 */
export async function getOrderById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const order = await orderService.getOrderById(id);

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/orders
 * List orders with filtering
 * AC #7: Order list with filtering and search capabilities
 */
export async function getOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validatedFilters = OrderFilterSchema.parse(req.query);

    const result = await orderService.getOrders(validatedFilters);

    res.status(200).json({
      success: true,
      data: result.orders,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/orders/check-availability
 * Check inventory availability for order items
 * AC #3: Inventory availability check during order entry
 */
export async function checkAvailability(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { items } = req.body;

    if (!items || !Array.isArray(items)) {
      throw new AppError('Items array is required', 400);
    }

    const availability = await orderService.checkOrderInventoryAvailability(items);

    res.status(200).json({
      success: true,
      data: availability,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/orders/calculate-lead-time
 * Calculate lead time for order items
 * AC #4: Lead time calculation based on current inventory and production
 */
export async function calculateLeadTime(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { items } = req.body;

    if (!items || !Array.isArray(items)) {
      throw new AppError('Items array is required', 400);
    }

    const leadTime = await orderService.calculateLeadTime(items);

    res.status(200).json({
      success: true,
      data: leadTime,
    });
  } catch (error) {
    next(error);
  }
}
