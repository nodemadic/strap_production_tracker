/**
 * Production Routes
 * Story 4.5.2: Dashboard & Production Page Enhancements
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import {
  getProductionMetrics,
  getCompletedInventory,
} from '../../controllers/production.controller';

const router = Router();

/**
 * GET /v1/production/metrics
 * Get production metrics for all workflows
 * Story 4.5.2 - AC #4, #5, #6, #7, #8
 * Authorization: All authenticated users can view production metrics
 */
router.get(
  '/metrics',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getProductionMetrics
);

/**
 * GET /v1/production/completed-inventory
 * Get completed inventory with filtering and pagination
 * Story 4.5.2 - AC #1, #2, #3, #9
 * Authorization: All authenticated users can view completed inventory
 */
router.get(
  '/completed-inventory',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getCompletedInventory
);

export default router;
