/**
 * PCB Routes
 *
 * Defines API endpoints for PCB management:
 *
 * Serial Number Assignment:
 * GET  /api/v1/pcbs/next-serial          - Get next available serial number
 * POST /api/v1/pcbs                      - Register single PCB after flashing (Engineer, Admin only)
 * POST /api/v1/pcbs/bulk                 - Register multiple PCBs in batch (Engineer, Admin only)
 *
 * Lifecycle Management:
 * POST /api/v1/pcbs/:id/transition       - Transition PCB state (Engineer, Admin only)
 * POST /api/v1/pcbs/:id/test-result      - Record PCB test result (Engineer, Admin only) [Story 2.6]
 * POST /api/v1/pcbs/bulk-transition      - Bulk state transition (Engineer, Admin only)
 * GET  /api/v1/pcbs/:id/history          - Get PCB history
 * GET  /api/v1/pcbs                      - Query PCBs by state
 * POST /api/v1/pcbs/:id/quarantine       - Quarantine a PCB (Engineer, Admin only)
 * GET  /api/v1/pcbs/quarantined          - Search quarantined PCBs
 * GET  /api/v1/pcbs/:id/warnings         - Get PCB reuse warnings
 */

import { Router } from 'express';
import * as pcbController from '../../controllers/pcb.controller';
import * as lifecycleController from '../../controllers/pcb-lifecycle.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// All PCB routes require authentication
router.use(authenticate);

// Serial number routes
router.get('/next-serial', pcbController.getNextSerial);

// Story 4.3: Available PCBs endpoint
router.get('/available', pcbController.getAvailablePCBs);

// Lifecycle query routes (read-only, all authenticated users)
router.get('/quarantined', lifecycleController.searchQuarantined);

// PCB write routes (Engineer and Admin only)
router.post(
  '/bulk',
  authorize(['Engineer', 'Admin']),
  pcbController.createBulkPCBs
);

router.post(
  '/bulk-transition',
  authorize(['Engineer', 'Admin']),
  lifecycleController.bulkTransition
);

router.post(
  '/:id/transition',
  authorize(['Engineer', 'Admin']),
  lifecycleController.transitionState
);

// Story 2.6: Record PCB test result
router.post(
  '/:id/test-result',
  authorize(['Engineer', 'Admin']),
  lifecycleController.recordTestResult
);

router.post(
  '/:id/quarantine',
  authorize(['Engineer', 'Admin']),
  lifecycleController.quarantinePCB
);

router.post(
  '/',
  authorize(['Engineer', 'Admin']),
  pcbController.createPCB
);

// PCB read routes (all authenticated users)
router.get('/:id/history', lifecycleController.getPCBHistory);
router.get('/:id/warnings', lifecycleController.getPCBWarnings);
router.get('/', lifecycleController.queryPCBsByState);

export default router;
