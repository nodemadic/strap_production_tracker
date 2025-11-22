/**
 * User Routes
 * Story 4.1, Task 5: User Preferences
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import {
  getUserPreferencesHandler,
  updateUserPreferencesHandler,
} from '../../controllers/user.controller';

const router = Router();

/**
 * GET /api/v1/users/:id/preferences
 * Retrieve user preferences
 * Authorization: User can access own preferences, Admin can access any
 */
router.get(
  '/:id/preferences',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getUserPreferencesHandler
);

/**
 * PUT /api/v1/users/:id/preferences
 * Update user preferences
 * Authorization: User can update own preferences, Admin can update any
 */
router.put(
  '/:id/preferences',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  updateUserPreferencesHandler
);

export default router;
