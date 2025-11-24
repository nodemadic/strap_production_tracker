/**
 * Order Routes
 * Story 5.1: Order Entry and Management
 *
 * RESTful API endpoints for order management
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
  calculateLeadTime,
} from '../../controllers/order.controller';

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
 * POST /v1/orders/calculate-lead-time
 * Calculate lead time for order items
 * AC #4: Lead time calculation based on current inventory and production
 * Authorization: OrderManagement and Admin roles
 */
router.post(
  '/calculate-lead-time',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  calculateLeadTime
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

/**
 * GET /v1/orders/:id
 * Get order details
 * AC #2, #5: Order detail view with change history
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
 * AC #5: Order modification with change history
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
 * AC #6: Order cancellation with inventory release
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
 * AC #7: Order list with filtering and search capabilities
 * Authorization: OrderManagement and Admin roles
 */
router.get(
  '/',
  authenticate,
  authorize(['OrderManagement', 'Admin']),
  getOrders
);

export default router;
