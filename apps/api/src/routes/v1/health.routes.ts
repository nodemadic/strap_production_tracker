import { Router, Request, Response } from 'express';
import { logger } from '../../utils/logger';

const router = Router();

/**
 * GET /api/v1/health
 * Health check endpoint
 * @returns Status, timestamp, and version information
 */
router.get('/', async (_req: Request, res: Response) => {
  try {
    // TODO: Add database and Redis connectivity checks in future stories
    const healthData = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      service: 'strap-tracker-api',
    };

    res.status(200).json(healthData);
  } catch (error) {
    logger.error('Health check failed', error);
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
