/**
 * Component Routes
 *
 * Defines API endpoints for component management:
 * GET    /api/v1/components          - List components (with filtering, pagination)
 * POST   /api/v1/components          - Create component (Engineer, Admin only)
 * GET    /api/v1/components/:id      - Get single component
 * PUT    /api/v1/components/:id      - Update component (Engineer, Admin only)
 * DELETE /api/v1/components/:id      - Soft delete component (Engineer, Admin only)
 * POST   /api/v1/components/bulk-import - Bulk import components (Engineer, Admin only)
 */

import { Router } from 'express';
import * as componentController from '../../controllers/component.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// All component routes require authentication
router.use(authenticate);

// Public read routes (all authenticated users can view components)
router.get('/', componentController.listComponents);
router.get('/:id', componentController.getComponent);

// Write routes (Engineer and Admin only)
router.post(
  '/',
  authorize(['Engineer', 'Admin']),
  componentController.createComponent
);

router.put(
  '/:id',
  authorize(['Engineer', 'Admin']),
  componentController.updateComponent
);

router.delete(
  '/:id',
  authorize(['Engineer', 'Admin']),
  componentController.deleteComponent
);

router.post(
  '/bulk-import',
  authorize(['Engineer', 'Admin']),
  componentController.bulkImport
);

export default router;
