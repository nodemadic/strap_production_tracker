/**
 * Compatibility Routes
 *
 * Defines API endpoints for component compatibility management:
 * POST   /api/v1/compatibility          - Create single rule (Engineer, Admin)
 * POST   /api/v1/compatibility/bulk     - Bulk create rules (Engineer, Admin)
 * POST   /api/v1/compatibility/check    - Check component set compatibility (All authenticated)
 * GET    /api/v1/compatibility          - List rules with filters (All authenticated)
 * GET    /api/v1/compatibility/matrix   - Get matrix data (All authenticated)
 * GET    /api/v1/compatibility/:id      - Get single rule (All authenticated)
 * PUT    /api/v1/compatibility/:id      - Update rule (Engineer, Admin)
 * DELETE /api/v1/compatibility/:id      - Delete rule (Engineer, Admin)
 * POST   /api/v1/compatibility/export   - Export rules (All authenticated)
 * POST   /api/v1/compatibility/import   - Import rules (Engineer, Admin)
 *
 * Story 2.4: Component Compatibility Matrix
 */

import { Router } from 'express';
import * as compatibilityController from '../../controllers/compatibility.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// All compatibility routes require authentication
router.use(authenticate);

// Public read routes (all authenticated users can view)
router.get('/', compatibilityController.listRules);
router.get('/matrix', compatibilityController.getMatrix);
router.get('/:id', compatibilityController.getRule);

// Compatibility check (all authenticated users can check)
router.post('/check', compatibilityController.checkCompatibility);

// Export (all authenticated users can export)
router.post('/export', compatibilityController.exportRules);

// Write routes (Engineer and Admin only)
router.post(
  '/',
  authorize(['Engineer', 'Admin']),
  compatibilityController.createRule
);

router.post(
  '/bulk',
  authorize(['Engineer', 'Admin']),
  compatibilityController.bulkCreateRules
);

router.put(
  '/:id',
  authorize(['Engineer', 'Admin']),
  compatibilityController.updateRule
);

router.delete(
  '/:id',
  authorize(['Engineer', 'Admin']),
  compatibilityController.deleteRule
);

router.post(
  '/import',
  authorize(['Engineer', 'Admin']),
  compatibilityController.importRules
);

export default router;
