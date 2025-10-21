/**
 * PCB Routes
 *
 * Defines API endpoints for PCB serial number assignment:
 * GET  /api/v1/pcbs/next-serial - Get next available serial number
 * POST /api/v1/pcbs             - Register single PCB after flashing (Engineer, Admin only)
 * POST /api/v1/pcbs/bulk        - Register multiple PCBs in batch (Engineer, Admin only)
 */

import { Router } from 'express';
import * as pcbController from '../../controllers/pcb.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// All PCB routes require authentication
router.use(authenticate);

// Get next serial number (all authenticated users)
router.get('/next-serial', pcbController.getNextSerial);

// Write routes (Engineer and Admin only)
router.post(
  '/',
  authorize(['Engineer', 'Admin']),
  pcbController.createPCB
);

router.post(
  '/bulk',
  authorize(['Engineer', 'Admin']),
  pcbController.createBulkPCBs
);

export default router;
