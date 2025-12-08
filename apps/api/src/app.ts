import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { apiRateLimiter } from './middleware/rateLimit.middleware';
import { createCQRSMiddleware, requestIdMiddleware } from './middleware/cqrs.middleware';
import { logger } from './utils/logger';
import { config } from './utils/config';
import v1Routes from './routes/v1';
import docsRoutes from './routes/docs.routes';

/**
 * Options for creating the Express application
 */
export interface CreateAppOptions {
  /** Enable CQRS middleware (default: false, enable explicitly in production) */
  enableCQRS?: boolean;
}

/**
 * Create and configure Express application
 * @param options - Optional configuration for app creation
 * @returns Configured Express application instance
 */
export const createApp = (options: CreateAppOptions = {}): Application => {
  const app = express();

  // CORS configuration - must be before other middleware
  app.use(cors({
    origin: config.corsOrigin === '*' ? true : config.corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Amz-Date', 'X-Api-Key', 'X-Amz-Security-Token'],
  }));

  // Security middleware
  app.use(helmet());

  // Body parsing middleware
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Rate limiting middleware
  app.use(apiRateLimiter);

  // Request ID middleware (always enabled for tracing)
  app.use(requestIdMiddleware());

  // CQRS middleware (routes writes to queue when enabled)
  // Story 6.6.9: Enable CQRS routing for environment parity
  if (options.enableCQRS) {
    app.use(createCQRSMiddleware({
      enabled: true,
      enableLogging: config.nodeEnv !== 'production',
    }));
    logger.info('CQRS middleware enabled - write operations will be queued');
  }

  // Request logging middleware
  app.use((req, _res, next) => {
    logger.info(`${req.method} ${req.path}`, {
      requestId: req.requestId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    next();
  });

  // API documentation
  app.use('/api-docs', docsRoutes);

  // API v1 routes
  app.use('/api/v1', v1Routes);

  // 404 handler (must be after all routes)
  app.use(notFoundHandler);

  // Error handler (must be last)
  app.use(errorHandler);

  return app;
};

export default createApp();
