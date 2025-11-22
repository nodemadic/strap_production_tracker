/**
 * Standing Inventory Routes
 * Story 4.5.4: Standing Inventory Management
 *
 * Defines API endpoints for standing inventory management:
 * GET    /api/v1/standing-inventory          - Fetch all standing inventory items (all authenticated users)
 * GET    /api/v1/standing-inventory/:id      - Fetch specific inventory item (all authenticated users)
 * POST   /api/v1/standing-inventory          - Create new inventory target (Engineer, Admin only)
 * PUT    /api/v1/standing-inventory/:id      - Update inventory counts (Engineer, Admin only)
 * POST   /api/v1/standing-inventory/:id/adjust - Adjust inventory count (Engineer, Admin only)
 * DELETE /api/v1/standing-inventory/:id      - Deactivate inventory item (Engineer, Admin only)
 *
 * AC #8: Engineers see "Edit" button on inventory items
 * AC #9: Non-engineer roles can view but not modify standing inventory
 */

import { Router } from 'express';
import standingInventoryController from '../../controllers/standing-inventory.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// All standing inventory routes require authentication
router.use(authenticate);

// Read routes (all authenticated users can view standing inventory)
router.get('/standing-inventory', standingInventoryController.getAll);
router.get('/standing-inventory/:id', standingInventoryController.getById);

// Write routes (Engineer and Admin only)
router.post(
  '/standing-inventory',
  authorize(['Engineer', 'Admin']),
  standingInventoryController.create
);

router.put(
  '/standing-inventory/:id',
  authorize(['Engineer', 'Admin']),
  standingInventoryController.updateCounts
);

router.post(
  '/standing-inventory/:id/adjust',
  authorize(['Engineer', 'Admin']),
  standingInventoryController.adjustCount
);

router.delete(
  '/standing-inventory/:id',
  authorize(['Engineer', 'Admin']),
  standingInventoryController.deactivate
);

export default router;