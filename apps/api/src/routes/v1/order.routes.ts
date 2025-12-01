/**
 * Order Routes
 * Story 5.1: Order Entry and Management
 * Story 5.2: Inventory Allocation to Orders
 *
 * RESTful API endpoints for order management and allocation
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import {
  createOrder,
  updateOrder,
  cancelOrder,
  getOrderById,
  getOrders,
  checkAvailability,
  getUnmetDemand,
} from '../../controllers/order.controller';
import {
  getAvailableStraps,
  allocateStraps,
  deallocateStraps,
  autoAllocate,
  getAllocationHistory,
} from '../../controllers/order-allocation.controller';

const router = Router();

/**
 * POST /v1/orders/check-availability
 * Check inventory availability for order items
 * AC #3: Inventory availability check during order entry
 * Authorization: OrderManagement and Admin roles
 */
router.post(
  '/check-availability',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  checkAvailability
);

/**
 * GET /v1/orders/unmet-demand
 * Get unmet order demand aggregated by workflow
 * Story 5.6: Kanban Enhancements - AC #9
 * Authorization: Technicians can view to queue straps
 * IMPORTANT: Must come BEFORE /:id routes to avoid path conflicts
 */
router.get(
  '/unmet-demand',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getUnmetDemand
);

/**
 * POST /v1/orders
 * Create new order
 * AC #1: Order entry form captures customer, products, quantities, delivery date
 * Authorization: OrderManagement and Admin roles
 */
router.post(
  '/',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  createOrder
);

// ============================================================================
// Story 5.2: Inventory Allocation Routes
// ============================================================================

/**
 * GET /v1/orders/:id/available-straps
 * Get available straps matching order item requirements
 * Story 5.2 AC #1: Allocation interface shows available straps matching order requirements
 * Authorization: OrderManagement and Admin roles
 */
router.get(
  '/:id/available-straps',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  getAvailableStraps
);

/**
 * POST /v1/orders/:id/allocate
 * Manually allocate straps to order
 * Story 5.2 AC #1, #2, #4: Manual allocation with locking
 * Authorization: OrderManagement and Admin roles
 */
router.post(
  '/:id/allocate',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  allocateStraps
);

/**
 * POST /v1/orders/:id/deallocate
 * De-allocate straps from order
 * Story 5.2 AC #5, #6: De-allocation with audit trail
 * Authorization: OrderManagement and Admin roles
 */
router.post(
  '/:id/deallocate',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  deallocateStraps
);

/**
 * POST /v1/orders/:id/auto-allocate
 * Automatic allocation using FIFO or priority strategy
 * Story 5.2 AC #2: Automatic allocation based on FIFO or priorities
 * Authorization: OrderManagement and Admin roles
 */
router.post(
  '/:id/auto-allocate',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  autoAllocate
);

/**
 * GET /v1/orders/:id/allocation-history
 * Get allocation audit trail for an order
 * Story 5.2 AC #6: Allocation history and audit trail
 * Authorization: OrderManagement and Admin roles
 */
router.get(
  '/:id/allocation-history',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  getAllocationHistory
);

// ============================================================================
// Story 5.1: Order Management Routes (continued)
// ============================================================================

/**
 * GET /v1/orders/:id
 * Get order details
 * AC #2, #4: Order detail view with change history
 * Authorization: OrderManagement and Admin roles
 */
router.get(
  '/:id',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  getOrderById
);

/**
 * PUT /v1/orders/:id
 * Update existing order
 * AC #4: Order modification with change history
 * Authorization: OrderManagement and Admin roles
 */
router.put(
  '/:id',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  updateOrder
);

/**
 * DELETE /v1/orders/:id
 * Cancel order
 * AC #5: Order cancellation with inventory release
 * Authorization: OrderManagement and Admin roles
 */
router.delete(
  '/:id',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  cancelOrder
);

/**
 * GET /v1/orders
 * List orders with filtering
 * AC #6: Order list with filtering and search capabilities
 * Authorization: OrderManagement and Admin roles
 */
router.get(
  '/',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  getOrders
);

export default router;
