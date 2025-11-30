/**
 * Product Line Routes
 * Story 5.4: Product Line Management
 */

import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import {
  listProductLines,
  getProductLineById,
  createProductLine,
  updateProductLine,
  archiveProductLine,
  getProductLineWorkflows,
  checkCanDelete,
} from '../../controllers/productLine.controller';

const router = Router();

// Read endpoints - all authenticated users
const readRoles = ['Technician', 'Engineer', 'OrderManagement', 'Admin'] as const;

// Write endpoints - Engineer and Admin only
const writeRoles = ['Engineer', 'Admin'] as const;

/**
 * GET /v1/product-lines
 * List all product lines with optional filtering
 * Authorization: All authenticated users
 */
router.get(
  '/',
  authenticate,
  authorize([...readRoles]),
  listProductLines
);

/**
 * POST /v1/product-lines
 * Create a new product line
 * Authorization: Engineer, Admin
 */
router.post(
  '/',
  authenticate,
  authorize([...writeRoles]),
  createProductLine
);

/**
 * GET /v1/product-lines/:id
 * Get a specific product line by ID
 * Authorization: All authenticated users
 */
router.get(
  '/:id',
  authenticate,
  authorize([...readRoles]),
  getProductLineById
);

/**
 * PUT /v1/product-lines/:id
 * Update a product line
 * Authorization: Engineer, Admin
 */
router.put(
  '/:id',
  authenticate,
  authorize([...writeRoles]),
  updateProductLine
);

/**
 * DELETE /v1/product-lines/:id
 * Archive (soft delete) a product line
 * Authorization: Engineer, Admin
 */
router.delete(
  '/:id',
  authenticate,
  authorize([...writeRoles]),
  archiveProductLine
);

/**
 * GET /v1/product-lines/:id/workflows
 * Get all workflows for a product line
 * Authorization: All authenticated users
 */
router.get(
  '/:id/workflows',
  authenticate,
  authorize([...readRoles]),
  getProductLineWorkflows
);

/**
 * GET /v1/product-lines/:id/can-delete
 * Check if a product line can be archived
 * Authorization: Engineer, Admin
 */
router.get(
  '/:id/can-delete',
  authenticate,
  authorize([...writeRoles]),
  checkCanDelete
);

export default router;
