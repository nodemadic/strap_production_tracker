/**
 * Inventory Routes
 *
 * Defines API endpoints for inventory management:
 * POST   /api/v1/components/:id/adjust       - Adjust component inventory (Engineer, Admin only)
 * POST   /api/v1/inventory/bulk-adjust       - Bulk adjust inventory (Engineer, Admin only)
 * POST   /api/v1/inventory/snapshot          - Create inventory snapshot (Engineer, Admin only)
 * GET    /api/v1/inventory/adjustments       - Get adjustment history (all authenticated users)
 * GET    /api/v1/inventory/levels            - Get inventory levels (all authenticated users)
 */

import { Router } from 'express';
import * as inventoryController from '../../controllers/inventory.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// All inventory routes require authentication
router.use(authenticate);

// Read routes (all authenticated users can view inventory data)
router.get('/inventory/adjustments', inventoryController.getAdjustmentHistory);
router.get('/inventory/levels', inventoryController.getInventoryLevels);

// Write routes (Engineer and Admin only)
router.post(
  '/components/:id/adjust',
  authorize(['Engineer', 'Admin']),
  inventoryController.adjustInventory
);

router.post(
  '/inventory/bulk-adjust',
  authorize(['Engineer', 'Admin']),
  inventoryController.bulkAdjustInventory
);

router.post(
  '/inventory/snapshot',
  authorize(['Engineer', 'Admin']),
  inventoryController.createSnapshot
);

export default router;
