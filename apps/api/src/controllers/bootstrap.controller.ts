/**
 * Bootstrap Controller
 * Story 6.1: Serverless Deployment
 *
 * Handles application bootstrap and seeding endpoints:
 * - POST /api/v1/bootstrap - Create first admin user
 * - GET /api/v1/bootstrap/status - Check database status
 * - POST /api/v1/admin/seed - Seed demo data (admin-only)
 */

import { Request, Response, NextFunction } from 'express';
import {
  bootstrapFirstAdmin,
  seedDemoData,
  isDatabaseEmpty,
  getDatabaseStats,
} from '../services/bootstrap.service';
import { logger } from '../utils/logger';
import { AppError, ValidationError } from '../utils/errors';

/**
 * POST /api/v1/bootstrap
 * Create the first admin user when database is empty
 *
 * Request body:
 * {
 *   email: string,
 *   password: string,
 *   name?: string
 * }
 *
 * Or use environment variables:
 * - BOOTSTRAP_ADMIN_EMAIL
 * - BOOTSTRAP_ADMIN_PASSWORD
 */
export async function bootstrap(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password, name } = req.body;

    const result = await bootstrapFirstAdmin({ email, password, name });

    logger.info(`Bootstrap successful: Admin user created with email ${result.email}`);

    res.status(201).json({
      success: true,
      message: 'Admin user created successfully. You can now login.',
      userId: result.userId,
      email: result.email,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/bootstrap/status
 * Check database status (empty or initialized)
 * This endpoint is unauthenticated to allow pre-login checks
 */
export async function getBootstrapStatus(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const isEmpty = await isDatabaseEmpty();
    const stats = await getDatabaseStats();

    res.status(200).json({
      isEmpty,
      needsBootstrap: isEmpty,
      stats,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/admin/seed
 * Seed demo/test data (admin-only)
 *
 * Request body:
 * {
 *   preset: 'minimal' | 'demo' | 'full'
 * }
 */
export async function seed(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Verify user is admin
    if (!req.user || req.user.role !== 'Admin') {
      throw new AppError('Admin access required', 403);
    }

    const { preset = 'demo' } = req.body;

    // Validate preset
    if (!['minimal', 'demo', 'full'].includes(preset)) {
      throw new ValidationError('Invalid preset. Must be one of: minimal, demo, full');
    }

    const result = await seedDemoData(preset);

    logger.info(`Seed completed by ${req.user.email} with preset '${preset}'`, result.created);

    res.status(200).json({
      success: true,
      message: `Demo data seeded successfully with preset '${preset}'`,
      created: result.created,
    });
  } catch (error) {
    next(error);
  }
}
