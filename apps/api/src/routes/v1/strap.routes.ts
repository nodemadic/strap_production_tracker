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
  getStrapComponentsHandler,
  batchQueueStrapsHandler,
  create,
  createBatchHandler,
  assignPCBHandler,
  bulkAssignPCBsHandler,
  completeStepHandler,
  blockStrapHandler,
  unblockStrapHandler,
  skipStepHandler,
  undoStepHandler,
  changeStatusHandler,
  completeStrap as completeStrapHandler,
  quarantineStrap as quarantineStrapHandler,
  getFinishedInventory as getFinishedInventoryHandler,
  scrapStrapHandler,
  bulkScrapHandler,
  unscrapStrapHandler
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
 * POST /v1/straps/bulk-scrap
 * Bulk scrap multiple straps
 * Story 4.6: Scrap and Salvage Operations - AC #6
 * Authorization: Engineers and Admins only
 * IMPORTANT: Must come BEFORE /:uid routes to avoid path conflicts
 */
router.post(
  '/bulk-scrap',
  authenticate,
  authorize(['Engineer', 'Admin']),
  bulkScrapHandler
);

/**
 * POST /v1/straps/batch-queue
 * Batch queue straps to meet order demand
 * Story 5.6: Kanban Enhancements - AC #9
 * Authorization: Technicians can queue straps to meet demand
 * IMPORTANT: Must come BEFORE /:uid routes to avoid path conflicts
 */
router.post(
  '/batch-queue',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  batchQueueStrapsHandler
);

/**
 * GET /v1/straps/finished
 * Get finished inventory with filtering
 * Story 4.5: Strap Completion and Inventory Entry - AC #3, #5
 * Authorization: All authenticated users can view finished inventory
 * IMPORTANT: Must come BEFORE /:uid routes to avoid path conflicts
 */
router.get(
  '/finished',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getFinishedInventoryHandler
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
 * GET /v1/straps/:uid/components
 * Get component consumption details for a strap
 * Story 5.6: Kanban Enhancements - AC #4
 * Authorization: All authenticated users can view
 * IMPORTANT: Must come BEFORE /:uid/move to avoid path conflicts
 */
router.get(
  '/:uid/components',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getStrapComponentsHandler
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

/**
 * POST /v1/straps/:uid/complete-step
 * Complete current step with automatic resource consumption
 * Story 4.4: Production Step Execution - AC #1, #2, #3
 * Authorization: Technicians, Engineers, and Admins can complete steps
 */
router.post(
  '/:uid/complete-step',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  completeStepHandler
);

/**
 * POST /v1/straps/:uid/block
 * Block strap with reason
 * Story 4.4: Production Step Execution - AC #4
 * Authorization: Technicians, Engineers, and Admins can block straps
 */
router.post(
  '/:uid/block',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  blockStrapHandler
);

/**
 * POST /v1/straps/:uid/unblock
 * Unblock strap
 * Story 4.4: Production Step Execution - AC #4
 * Authorization: Technicians, Engineers, and Admins can unblock straps
 */
router.post(
  '/:uid/unblock',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  unblockStrapHandler
);

/**
 * POST /v1/straps/:uid/skip-step
 * Skip step (Engineer/Admin only)
 * Story 4.4: Production Step Execution - AC #5
 * Authorization: Engineers and Admins only
 */
router.post(
  '/:uid/skip-step',
  authenticate,
  authorize(['Engineer', 'Admin']),
  skipStepHandler
);

/**
 * POST /v1/straps/:uid/undo-step
 * Undo last step within time window
 * Story 4.4: Production Step Execution - AC #6
 * Authorization: Technicians, Engineers, and Admins can undo steps
 */
router.post(
  '/:uid/undo-step',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  undoStepHandler
);

/**
 * POST /v1/straps/:uid/change-status
 * Directly change strap status with audit logging
 * Story 4.5.3 Dev Note ISSUE 1: Direct Status Change
 * Authorization: Engineers and Admins only
 */
router.post(
  '/:uid/change-status',
  authenticate,
  authorize(['Engineer', 'Admin']),
  changeStatusHandler
);

/**
 * POST /v1/straps/:uid/complete
 * Complete strap production and add to finished inventory
 * Story 4.5: Strap Completion and Inventory Entry - AC #1, #2, #3, #4
 * Authorization: Technicians, Engineers, and Admins can complete straps
 */
router.post(
  '/:uid/complete',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  completeStrapHandler
);

/**
 * POST /v1/straps/:uid/quarantine
 * Quarantine strap due to quality issues
 * Story 4.5: Strap Completion and Inventory Entry - AC #7
 * Authorization: Technicians, Engineers, and Admins can quarantine straps
 */
router.post(
  '/:uid/quarantine',
  authenticate,
  authorize(['Technician', 'Engineer', 'Admin']),
  quarantineStrapHandler
);

/**
 * POST /v1/straps/:uid/scrap
 * Scrap strap with optional salvage operations
 * Story 4.6: Scrap and Salvage Operations - AC #1, #2, #3, #4, #5, #7
 * Authorization: Engineers and Admins only
 */
router.post(
  '/:uid/scrap',
  authenticate,
  authorize(['Engineer', 'Admin']),
  scrapStrapHandler
);

/**
 * POST /v1/straps/:uid/unscrap
 * Reverse scrap operation within time window
 * Story 4.6: Scrap and Salvage Operations - AC #7
 * Authorization: Engineers and Admins only
 */
router.post(
  '/:uid/unscrap',
  authenticate,
  authorize(['Engineer', 'Admin']),
  unscrapStrapHandler
);

export default router;
