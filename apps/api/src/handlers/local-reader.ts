/**
 * Local Reader Handler
 *
 * Story 6.6.7: Local Reader Handler
 *
 * Implements local read operations that mirror Lambda Reader behavior:
 * - Routes GET requests through the Express app
 * - Returns JSON responses matching Lambda output format
 * - Logs performance metrics
 *
 * This handler is used in local development to provide environment parity
 * with the AWS Lambda Reader handler (api.ts).
 */

import type { Application, Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { config } from '../utils/config';

/**
 * Response format matching Lambda APIGatewayProxyResult
 */
export interface LocalReaderResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

/**
 * Options for LocalReaderHandler
 */
export interface LocalReaderOptions {
  /** Log slow queries above this threshold (ms) */
  slowQueryThresholdMs?: number;
  /** Enable detailed performance logging */
  enablePerformanceLogging?: boolean;
}

const DEFAULT_OPTIONS: Required<LocalReaderOptions> = {
  slowQueryThresholdMs: 100,
  enablePerformanceLogging: config.nodeEnv !== 'production',
};

/**
 * Local Reader Handler
 *
 * Handles read (GET) requests by routing them through the Express app.
 * Provides Lambda-compatible response format and performance logging.
 */
export class LocalReaderHandler {
  private app: Application | null = null;
  private options: Required<LocalReaderOptions>;
  private metrics = {
    totalRequests: 0,
    totalDurationMs: 0,
    slowQueries: 0,
  };

  constructor(options: LocalReaderOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Initialize the handler with an Express app
   * Called lazily on first request
   */
  async initialize(): Promise<void> {
    if (this.app) {
      return;
    }

    const startTime = Date.now();

    // Dynamic import to avoid circular dependencies
    const { createApp } = await import('../app');
    this.app = createApp();

    const initDuration = Date.now() - startTime;
    logger.info('LocalReaderHandler initialized', {
      duration: `${initDuration}ms`,
    });
  }

  /**
   * Handle a read request
   *
   * Creates mock request/response objects and processes through Express,
   * returning a response matching Lambda APIGatewayProxyResult format.
   */
  async handleRequest(
    method: string,
    path: string,
    options: {
      headers?: Record<string, string>;
      query?: Record<string, string>;
      body?: unknown;
    } = {}
  ): Promise<LocalReaderResponse> {
    const requestStart = Date.now();
    const requestId = this.generateRequestId();

    await this.initialize();

    if (!this.app) {
      throw new Error('LocalReaderHandler not initialized');
    }

    if (this.options.enablePerformanceLogging) {
      logger.debug('LocalReader processing request', {
        requestId,
        method,
        path,
      });
    }

    try {
      const result = await this.executeRequest(method, path, options, requestId);

      const duration = Date.now() - requestStart;
      this.recordMetrics(duration);

      if (this.options.enablePerformanceLogging) {
        const logLevel = duration > this.options.slowQueryThresholdMs ? 'warn' : 'debug';
        logger[logLevel]('LocalReader request completed', {
          requestId,
          method,
          path,
          statusCode: result.statusCode,
          duration: `${duration}ms`,
          slowQuery: duration > this.options.slowQueryThresholdMs,
        });
      }

      return result;
    } catch (error) {
      const duration = Date.now() - requestStart;
      logger.error('LocalReader request failed', {
        requestId,
        method,
        path,
        duration: `${duration}ms`,
        error: error instanceof Error ? error.message : String(error),
      });

      return this.createErrorResponse(error);
    }
  }

  /**
   * Execute request through Express app
   */
  private executeRequest(
    method: string,
    path: string,
    options: {
      headers?: Record<string, string>;
      query?: Record<string, string>;
      body?: unknown;
    },
    requestId: string
  ): Promise<LocalReaderResponse> {
    return new Promise((resolve) => {
      // Create mock request
      const mockReq = this.createMockRequest(method, path, options, requestId);

      // Create mock response that captures the output
      let statusCode = 200;
      let responseBody: unknown = null;
      const responseHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'X-Request-Id': requestId,
      };

      const mockRes = {
        statusCode: 200,
        status: (code: number) => {
          statusCode = code;
          mockRes.statusCode = code;
          return mockRes;
        },
        json: (data: unknown) => {
          responseBody = data;
          resolve({
            statusCode,
            headers: responseHeaders,
            body: JSON.stringify(data),
          });
        },
        send: (data: unknown) => {
          responseBody = data;
          const body = typeof data === 'string' ? data : JSON.stringify(data);
          resolve({
            statusCode,
            headers: responseHeaders,
            body,
          });
        },
        end: () => {
          resolve({
            statusCode,
            headers: responseHeaders,
            body: responseBody ? JSON.stringify(responseBody) : '',
          });
        },
        setHeader: (name: string, value: string) => {
          responseHeaders[name.toLowerCase()] = value;
          return mockRes;
        },
        getHeader: (name: string) => responseHeaders[name.toLowerCase()],
        removeHeader: (name: string) => {
          delete responseHeaders[name.toLowerCase()];
          return mockRes;
        },
        set: (name: string, value: string) => {
          responseHeaders[name.toLowerCase()] = value;
          return mockRes;
        },
        header: (name: string, value: string) => {
          responseHeaders[name.toLowerCase()] = value;
          return mockRes;
        },
        headersSent: false,
        locals: {},
      } as unknown as Response;

      // Process through Express
      this.app!(
        mockReq as Request,
        mockRes,
        ((err: Error | null) => {
          if (err) {
            resolve(this.createErrorResponse(err));
          }
        }) as NextFunction
      );
    });
  }

  /**
   * Create a mock Express request object
   */
  private createMockRequest(
    method: string,
    path: string,
    options: {
      headers?: Record<string, string>;
      query?: Record<string, string>;
      body?: unknown;
    },
    requestId: string
  ): Partial<Request> {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'x-request-id': requestId,
      'x-forwarded-for': '127.0.0.1',
      ...options.headers,
    };

    return {
      method: method.toUpperCase(),
      url: path,
      path: path.split('?')[0],
      body: options.body || {},
      headers,
      query: options.query || {},
      params: {},
      get: (header: string) => headers[header.toLowerCase()],
      socket: { remoteAddress: '127.0.0.1' },
      connection: { remoteAddress: '127.0.0.1' },
      ip: '127.0.0.1',
    } as Partial<Request>;
  }

  /**
   * Create error response matching Lambda format
   */
  private createErrorResponse(error: unknown): LocalReaderResponse {
    const message = error instanceof Error ? error.message : 'Internal Server Error';

    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        error: 'Internal Server Error',
        message,
      }),
    };
  }

  /**
   * Record performance metrics
   */
  private recordMetrics(durationMs: number): void {
    this.metrics.totalRequests++;
    this.metrics.totalDurationMs += durationMs;
    if (durationMs > this.options.slowQueryThresholdMs) {
      this.metrics.slowQueries++;
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): {
    totalRequests: number;
    avgDurationMs: number;
    slowQueries: number;
  } {
    return {
      totalRequests: this.metrics.totalRequests,
      avgDurationMs:
        this.metrics.totalRequests > 0
          ? Math.round(this.metrics.totalDurationMs / this.metrics.totalRequests)
          : 0,
      slowQueries: this.metrics.slowQueries,
    };
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `local-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Check if this is a read operation that should use the reader
   * Matches the logic in Lambda api.ts handler
   */
  static isReadOperation(method: string, path: string): boolean {
    const upperMethod = method.toUpperCase();

    // OPTIONS is CORS preflight - handle synchronously
    if (upperMethod === 'OPTIONS') {
      return true;
    }

    // Auth routes need synchronous processing
    if (path.includes('/auth/')) {
      return true;
    }

    // Health check routes - pass through
    if (path.includes('/health')) {
      return true;
    }

    // Only GET requests are read operations
    return upperMethod === 'GET';
  }
}

// Export singleton instance for convenience
export const localReaderHandler = new LocalReaderHandler();
