/**
 * Lambda Entry Point
 * Story 6.1: Serverless Deployment
 *
 * This file wraps the Express application for AWS Lambda deployment.
 * It handles:
 * - Cold start database initialization from S3
 * - Request processing via serverless-http
 * - Background S3 sync after responses
 * - Graceful shutdown on SIGTERM
 */

import serverless from 'serverless-http';
import {
  initializeDatabase,
  syncToS3,
  maybeSyncToS3,
  markDirty,
  isS3SyncEnabled,
} from './lib/sqlite-s3';
import { logger } from './utils/logger';

// Import the Express app (lazy to allow database initialization first)
let app: any;
let serverlessHandler: any;
let initialized = false;

/**
 * Initialize the application on cold start
 * Downloads database from S3 and sets up Express app
 */
async function initialize(): Promise<void> {
  if (initialized) {
    return;
  }

  logger.info('Lambda cold start: Initializing application');
  const startTime = Date.now();

  try {
    // Initialize database from S3 (if enabled)
    if (isS3SyncEnabled()) {
      const dbPath = await initializeDatabase();
      // Set the database URL for Prisma
      process.env.SQLITE_DATABASE_URL = `file:${dbPath}`;
      logger.info('Database initialized', { path: dbPath });
    }

    // Import Express app after database is ready
    // This ensures Prisma connects to the correct database
    const appModule = await import('./app');
    app = appModule.default || appModule.app;

    // Create serverless handler
    serverlessHandler = serverless(app, {
      request: (_request: any, _event: any, context: any) => {
        // Don't wait for empty event loop (allows background sync)
        context.callbackWaitsForEmptyEventLoop = false;
      },
    });

    initialized = true;

    const initTime = Date.now() - startTime;
    logger.info('Lambda initialization complete', { initTimeMs: initTime });
  } catch (error: any) {
    logger.error('Lambda initialization failed', { error: error.message });
    throw error;
  }
}

/**
 * Lambda handler function
 * This is the entry point for API Gateway requests
 */
export const handler = async (event: any, context: any): Promise<any> => {
  // Initialize on cold start
  await initialize();

  // Process request
  const response = await serverlessHandler(event, context);

  // Check if this was a write operation (POST, PUT, PATCH, DELETE)
  const isWriteOperation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
    event.httpMethod || event.requestContext?.http?.method
  );

  if (isWriteOperation && isS3SyncEnabled()) {
    // Mark database as dirty and trigger background sync
    markDirty();

    // Don't await - let sync happen in background
    maybeSyncToS3().catch((err) => {
      logger.error('Background S3 sync failed', { error: err.message });
    });
  }

  return response;
};

/**
 * Handle Lambda shutdown (SIGTERM)
 * Ensures database is synced to S3 before Lambda freezes
 */
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received: Performing graceful shutdown');

  try {
    if (isS3SyncEnabled()) {
      await syncToS3();
      logger.info('Final S3 sync completed');
    }
  } catch (error: any) {
    logger.error('Error during shutdown sync', { error: error.message });
  }

  process.exit(0);
});

/**
 * Handle uncaught exceptions
 * Attempt to sync database before crashing
 */
process.on('uncaughtException', async (error) => {
  logger.error('Uncaught exception', { error: error.message, stack: error.stack });

  try {
    if (isS3SyncEnabled()) {
      await syncToS3();
      logger.info('Emergency S3 sync completed');
    }
  } catch (syncError: any) {
    logger.error('Emergency sync failed', { error: syncError.message });
  }

  process.exit(1);
});

/**
 * Handle unhandled promise rejections
 */
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
  });
});

// Export for testing
export { initialize, initialized };
