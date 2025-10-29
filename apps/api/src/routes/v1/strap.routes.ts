/**
 * Strap Routes
 * Story 4.1: Kanban Board Interface - Task 2
 * Story 4.2: Strap Creation and Initialization
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import {
  getKanbanDataHandler,
  moveStrapHandler,
  create,
  createBatchHandler,
  assignPCBHandler,
  bulkAssignPCBsHandler
} from '../../controllers/strap.controller';

const router = Router();

/**
 * POST /v1/straps
 * Create a new strap
 * Story 4.2 - AC #1, #2, #3, #5, #6, #7
 * Authorization: Engineers and Admins can create straps
 */
router.post(
  '/',
  authenticate,
  authorize(['Engineer', 'Admin']),
  create
);

/**
 * POST /v1/straps/batch
 * Create multiple straps in a batch
 * Story 4.2 - AC #4, #5
 * Authorization: Engineers and Admins can create batch straps
 * IMPORTANT: This route must come BEFORE /:uid/move to avoid path conflicts
 */
router.post(
  '/batch',
  authenticate,
  authorize(['Engineer', 'Admin']),
  createBatchHandler
);

/**
 * POST /v1/straps/batch/assign-pcbs
 * Bulk assign PCBs to multiple straps
 * Story 4.3: PCB Assignment at Production Stage - AC #7
 * Authorization: Technicians, Engineers, and Admins can bulk assign PCBs
 * IMPORTANT: Must come BEFORE /:uid routes
 */
router.post(
  '/batch/assign-pcbs',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  bulkAssignPCBsHandler
);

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

/**
 * POST /v1/straps/:uid/assign-pcb
 * Assign PCB to strap at PCBAssignment workflow step
 * Story 4.3: PCB Assignment at Production Stage
 * Authorization: Technicians, Engineers, and Admins can assign PCBs
 */
router.post(
  '/:uid/assign-pcb',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  assignPCBHandler
);

export default router;
