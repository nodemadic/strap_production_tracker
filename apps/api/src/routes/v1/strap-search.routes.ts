/**
 * Strap Search Routes
 * Story 5.3: Advanced Component Search
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { searchStraps, exportSearchResults } from '../../controllers/strap-search.controller';

const router = Router();

/**
 * POST /v1/straps/search
 * Search straps by component combinations
 * Story 5.3 - AC #7: Performance target <1 second for 10,000 records
 * Authorization: All authenticated users can search straps
 */
router.post(
  '/',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  searchStraps
);

/**
 * POST /v1/straps/search/export
 * Export search results to CSV
 * Story 5.3 - AC #4: CSV export functionality
 * Authorization: All authenticated users can export search results
 */
router.post(
  '/export',
  authenticate,
  authorize(['Technician', 'Engineer', 'OrderManagement', 'Admin']),
  exportSearchResults
);

export default router;
