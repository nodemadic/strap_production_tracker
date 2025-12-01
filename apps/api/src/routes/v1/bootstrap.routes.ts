/**
 * Bootstrap Routes
 * Story 6.1: Serverless Deployment
 *
 * Routes for application bootstrap and seeding:
 * - POST /api/v1/bootstrap - Create first admin (unauthenticated, only works on empty DB)
 * - GET /api/v1/bootstrap/status - Check if bootstrap is needed
 * - POST /api/v1/admin/seed - Seed demo data (admin-only)
 */

import { Router } from 'express';
import { bootstrap, getBootstrapStatus, seed } from '../../controllers/bootstrap.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// Bootstrap routes (unauthenticated - for initial setup)
router.post('/bootstrap', bootstrap);
router.get('/bootstrap/status', getBootstrapStatus);

// Admin seed route (authenticated, admin-only)
router.post('/admin/seed', authenticate, authorize(['Admin']), seed);

export default router;
