/**
 * Strap Sign-Out Routes
 * Story 5.7: Engineer Sign-Out System
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import {
  signOutStrap,
  signInStrap,
  getSignedOutStraps,
  getSignOutHistory,
} from '../../controllers/strap-sign-out.controller';

const router = Router();

/**
 * GET /v1/straps/signed-out
 * Get list of signed-out straps with filtering
 * Authorization: All authenticated users
 * Note: This route must be defined BEFORE /:uid routes to avoid conflicts
 */
router.get(
  '/signed-out',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getSignedOutStraps
);

/**
 * POST /v1/straps/:uid/sign-out
 * Sign out a strap for engineer borrowing
 * Authorization: Engineer, Admin only
 */
router.post(
  '/:uid/sign-out',
  authenticate,
  authorize(['Engineer', 'Admin']),
  signOutStrap
);

/**
 * POST /v1/straps/:uid/sign-in
 * Sign in a previously signed-out strap
 * Authorization: All authenticated users (permission verified in service - borrower or admin)
 */
router.post(
  '/:uid/sign-in',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  signInStrap
);

/**
 * GET /v1/straps/:uid/sign-out-history
 * Get sign-out history for a specific strap
 * Authorization: All authenticated users
 */
router.get(
  '/:uid/sign-out-history',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getSignOutHistory
);

export default router;
