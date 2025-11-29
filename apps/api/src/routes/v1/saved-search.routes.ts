/**
 * Saved Search Routes
 * Story 5.3: Advanced Component Search - AC #5
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import {
  createSavedSearch,
  getSavedSearches,
  getSavedSearchById,
  updateSavedSearch,
  deleteSavedSearch,
} from '../../controllers/saved-search.controller';

const router = Router();

/**
 * POST /v1/saved-searches
 * Create a new saved search
 * Authorization: All authenticated users
 */
router.post(
  '/',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  createSavedSearch
);

/**
 * GET /v1/saved-searches
 * Get all saved searches for the authenticated user
 * Authorization: All authenticated users
 */
router.get(
  '/',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getSavedSearches
);

/**
 * GET /v1/saved-searches/:id
 * Get a specific saved search
 * Authorization: All authenticated users (can only access own searches)
 */
router.get(
  '/:id',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  getSavedSearchById
);

/**
 * PUT /v1/saved-searches/:id
 * Update a saved search
 * Authorization: All authenticated users (can only update own searches)
 */
router.put(
  '/:id',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  updateSavedSearch
);

/**
 * DELETE /v1/saved-searches/:id
 * Delete a saved search
 * Authorization: All authenticated users (can only delete own searches)
 */
router.delete(
  '/:id',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  deleteSavedSearch
);

export default router;
