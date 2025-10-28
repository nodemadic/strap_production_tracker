/**
 * Strap Routes
 * Story 4.1: Kanban Board Interface - Task 2
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { getKanbanDataHandler, moveStrapHandler } from '../../controllers/strap.controller';

const router = Router();

/**
 * GET /v1/straps/kanban/:workflowId
 * Get kanban board data for a workflow with filtering
 * Authorization: All authenticated users can view
 */
router.get(
  '/kanban/:workflowId',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getKanbanDataHandler
);

/**
 * POST /v1/straps/:uid/move
 * Move strap to different workflow step
 * Authorization: Technicians, Engineers, and Admins can move straps
 */
router.post(
  '/:uid/move',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  moveStrapHandler
);

export default router;
