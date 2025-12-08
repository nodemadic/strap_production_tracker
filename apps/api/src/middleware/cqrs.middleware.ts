/**
 * CQRS Route Middleware
 *
 * Story 6.6.9: CQRS Route Middleware
 *
 * Routes requests through the CQRS pattern:
 * - GET requests → Processed synchronously (reader path)
 * - Auth routes → Processed synchronously (bypass queue)
 * - POST/PUT/PATCH/DELETE → Queued for async processing (writer path)
 *
 * Routing Logic:
 * ```
 * GET /api/*           → Sync handler → 200 OK
 * POST /api/v1/auth/*  → Sync handler (bypass queue) → 200 OK
 * POST|PUT|DELETE /*   → Write queue → 202 Accepted
 * ```
 */

import { Request, Response, NextFunction, RequestHandler } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';
import { config } from '../utils/config';
import { getWriteQueue } from '../queue';
import type { WriteMessage, WriteOperation } from '../queue';

/**
 * Request with CQRS-specific properties
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Unique request ID for tracing */
      requestId?: string;
      /** Whether this request was queued */
      cqrsQueued?: boolean;
    }
  }
}

/**
 * CQRS Middleware Configuration
 */
export interface CQRSMiddlewareOptions {
  /** Enable CQRS routing (default: based on queueProvider config) */
  enabled?: boolean;
  /** Routes that should always be processed synchronously */
  syncRoutes?: string[];
  /** Routes that should always be queued (overrides syncRoutes) */
  asyncRoutes?: string[];
  /** Enable detailed logging */
  enableLogging?: boolean;
}

const DEFAULT_OPTIONS: Required<CQRSMiddlewareOptions> = {
  enabled: true, // CQRS is always enabled - queueProvider determines local vs sqs
  syncRoutes: [
    '/api/v1/auth',      // Auth must be synchronous (login/logout/refresh)
    '/api/v1/health',    // Health checks must be synchronous
    '/api-docs',         // API documentation
  ],
  asyncRoutes: [],
  enableLogging: config.nodeEnv !== 'production',
};

/**
 * HTTP method to WriteOperation mapping
 */
const METHOD_TO_OPERATION: Record<string, WriteOperation> = {
  POST: 'create',
  PUT: 'update',
  PATCH: 'update',
  DELETE: 'delete',
};

/**
 * Check if a path matches any of the given route prefixes
 */
function matchesRoute(path: string, routes: string[]): boolean {
  return routes.some(route => path.startsWith(route));
}

/**
 * Determine if a request should be processed synchronously
 */
function shouldProcessSync(
  method: string,
  path: string,
  options: Required<CQRSMiddlewareOptions>
): boolean {
  const upperMethod = method.toUpperCase();

  // GET requests are always synchronous (reads)
  if (upperMethod === 'GET') {
    return true;
  }

  // OPTIONS (CORS preflight) must be synchronous
  if (upperMethod === 'OPTIONS') {
    return true;
  }

  // HEAD requests are synchronous
  if (upperMethod === 'HEAD') {
    return true;
  }

  // Check if explicitly marked as async
  if (matchesRoute(path, options.asyncRoutes)) {
    return false;
  }

  // Check if path matches sync routes
  if (matchesRoute(path, options.syncRoutes)) {
    return true;
  }

  // Write operations (POST/PUT/PATCH/DELETE) go to queue
  return false;
}

/**
 * Extract entity name from API path
 * Example: /api/v1/straps/123 -> straps
 */
function extractEntityFromPath(path: string): string {
  const parts = path.split('/').filter(Boolean);

  // Find the entity after 'v1' or 'api'
  const v1Index = parts.indexOf('v1');
  if (v1Index >= 0 && parts.length > v1Index + 1) {
    return parts[v1Index + 1];
  }

  const apiIndex = parts.indexOf('api');
  if (apiIndex >= 0 && parts.length > apiIndex + 1) {
    return parts[apiIndex + 1];
  }

  // Fallback to first meaningful path segment
  return parts[0] || 'unknown';
}

/**
 * Infer broadcast room from request path
 * Example: /api/v1/workflows/wf-123/straps -> workflow:wf-123
 */
function inferBroadcastRoom(path: string): string | undefined {
  const workflowMatch = path.match(/\/workflows\/([^/]+)/);
  if (workflowMatch) {
    return `workflow:${workflowMatch[1]}`;
  }
  return undefined;
}

/**
 * Generate Location header for created resources
 */
function generateLocationHeader(
  req: Request,
  entityId?: string
): string | undefined {
  if (req.method !== 'POST' || !entityId) {
    return undefined;
  }

  const basePath = req.path.endsWith('/') ? req.path.slice(0, -1) : req.path;
  return `${basePath}/${entityId}`;
}

/**
 * Create CQRS routing middleware
 *
 * This middleware intercepts write operations and routes them through
 * the write queue, returning 202 Accepted immediately.
 *
 * @example
 * ```typescript
 * import { createCQRSMiddleware } from './middleware/cqrs.middleware';
 *
 * const app = express();
 * app.use(createCQRSMiddleware());
 * ```
 */
export function createCQRSMiddleware(
  options: CQRSMiddlewareOptions = {}
): RequestHandler {
  const opts: Required<CQRSMiddlewareOptions> = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  // Return pass-through middleware if CQRS is disabled
  if (!opts.enabled) {
    return (_req, _res, next) => next();
  }

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Generate and attach request ID for tracing
    const requestId = req.get('x-request-id') || uuidv4();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    // Check if this request should be processed synchronously
    if (shouldProcessSync(req.method, req.path, opts)) {
      if (opts.enableLogging) {
        logger.debug('CQRS: Processing synchronously', {
          requestId,
          method: req.method,
          path: req.path,
        });
      }
      return next();
    }

    // This is a write operation - queue it
    try {
      const queue = getWriteQueue();

      // Create write message
      const operation = METHOD_TO_OPERATION[req.method.toUpperCase()] || 'update';
      const entity = extractEntityFromPath(req.path);
      const broadcastRoom = inferBroadcastRoom(req.path);

      const message: WriteMessage = {
        id: requestId,
        operation,
        entity,
        payload: {
          method: req.method.toUpperCase(),
          path: req.path,
          body: req.body,
          headers: {
            authorization: req.get('authorization') || '',
            'content-type': req.get('content-type') || 'application/json',
          },
          userId: req.user?.id || 'anonymous',
          broadcastRoom,
          broadcastEvent: `${entity.replace(/s$/, '')}.${operation}d`,
        },
        timestamp: new Date(),
        correlationId: req.get('x-correlation-id'),
      };

      // Enqueue the write operation
      await queue.enqueue(message);

      // Mark request as queued
      req.cqrsQueued = true;

      if (opts.enableLogging) {
        logger.info('CQRS: Write operation queued', {
          requestId,
          method: req.method,
          path: req.path,
          entity,
          operation,
          broadcastRoom,
        });
      }

      // Return 202 Accepted with queue acknowledgment
      const responseBody: AcceptedResponse = {
        status: 'accepted',
        message: 'Request accepted for processing',
        requestId,
        queuedAt: new Date().toISOString(),
      };

      // Add Location header for POST requests (with placeholder ID)
      if (req.method === 'POST') {
        const location = generateLocationHeader(req, requestId);
        if (location) {
          res.setHeader('Location', location);
        }
      }

      res.status(202).json(responseBody);
    } catch (error) {
      logger.error('CQRS: Failed to queue write operation', {
        requestId,
        method: req.method,
        path: req.path,
        error: error instanceof Error ? error.message : String(error),
      });

      // Fall back to synchronous processing if queue fails
      if (opts.enableLogging) {
        logger.warn('CQRS: Falling back to synchronous processing', { requestId });
      }
      next();
    }
  };
}

/**
 * Response body for 202 Accepted responses
 */
export interface AcceptedResponse {
  status: 'accepted';
  message: string;
  requestId: string;
  queuedAt: string;
  location?: string;
}

/**
 * Middleware to add request ID to all requests
 * Use this if you only need request tracing without CQRS routing
 */
export function requestIdMiddleware(): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const requestId = req.get('x-request-id') || uuidv4();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  };
}

/**
 * Check if a request was processed through the CQRS queue
 */
export function wasQueued(req: Request): boolean {
  return req.cqrsQueued === true;
}

/**
 * Get the request ID from a request
 */
export function getRequestId(req: Request): string | undefined {
  return req.requestId;
}

/**
 * Helper to create a sync route bypass pattern
 * Use this to mark specific routes as synchronous
 *
 * @example
 * ```typescript
 * const middleware = createCQRSMiddleware({
 *   syncRoutes: [
 *     ...DEFAULT_SYNC_ROUTES,
 *     '/api/v1/webhooks', // External webhooks need sync response
 *   ],
 * });
 * ```
 */
export const DEFAULT_SYNC_ROUTES = DEFAULT_OPTIONS.syncRoutes;

/**
 * Export for testing
 */
export const __testing = {
  shouldProcessSync,
  extractEntityFromPath,
  inferBroadcastRoom,
  generateLocationHeader,
  METHOD_TO_OPERATION,
};
