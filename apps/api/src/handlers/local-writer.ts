/**
 * Local Writer Handler
 *
 * Story 6.6.8: Local Writer Handler
 *
 * Implements local write operations that mirror Lambda Writer behavior:
 * - Consumes messages from LocalWriteQueue
 * - Executes write operations against SQLite via Express app
 * - Broadcasts WebSocket updates after successful writes
 * - Single-threaded processing (one message at a time)
 *
 * This handler is used in local development to provide environment parity
 * with the AWS Lambda Writer handler (writer.ts).
 */

import type { Application, Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { config } from '../utils/config';
import type { WriteQueue, WriteMessage, ProcessResult, MessageHandler } from '../queue';
import type { WebSocketBroadcaster } from '../websocket/broadcaster.interface';
import { getBroadcaster } from '../websocket/broadcaster-factory';

/**
 * Write operation context - matches Lambda WriteOperation structure
 */
export interface WriteOperationContext {
  /** Unique operation ID for idempotency */
  operationId: string;
  /** HTTP method */
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** API path */
  path: string;
  /** Request body */
  body: unknown;
  /** Request headers */
  headers?: Record<string, string>;
  /** User ID who initiated the request */
  userId: string;
  /** Timestamp when operation was queued */
  timestamp: string;
  /** Room to broadcast update to */
  broadcastRoom?: string;
  /** Event name for WebSocket broadcast */
  broadcastEvent?: string;
}

/**
 * Options for LocalWriterHandler
 */
export interface LocalWriterOptions {
  /** Enable detailed logging */
  enableDetailedLogging?: boolean;
  /** Custom broadcaster (for testing) */
  broadcaster?: WebSocketBroadcaster;
}

/**
 * Result from executing a write operation
 */
export interface WriteExecutionResult {
  statusCode: number;
  data: unknown;
  success: boolean;
  error?: string;
}

/**
 * LocalWriterHandler
 *
 * Processes write operations from the LocalWriteQueue, mirroring
 * the Lambda Writer behavior for environment parity.
 */
export class LocalWriterHandler {
  private app: Application | null = null;
  private broadcaster: WebSocketBroadcaster | null = null;
  private running = false;
  private options: LocalWriterOptions;

  // Metrics
  private metrics = {
    totalWrites: 0,
    successfulWrites: 0,
    failedWrites: 0,
    totalDurationMs: 0,
    broadcastsSent: 0,
  };

  constructor(options: LocalWriterOptions = {}) {
    this.options = {
      enableDetailedLogging: config.nodeEnv !== 'production',
      ...options,
    };
    this.broadcaster = options.broadcaster || null;
  }

  /**
   * Initialize the handler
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
    logger.info('LocalWriterHandler initialized', {
      duration: `${initDuration}ms`,
    });
  }

  /**
   * Connect to a write queue and start processing
   */
  async connectToQueue(queue: WriteQueue): Promise<void> {
    if (this.running) {
      logger.warn('LocalWriterHandler is already connected to a queue');
      return;
    }

    await this.initialize();

    // Register message handler
    queue.onMessage(this.createMessageHandler());

    this.running = true;
    logger.info('LocalWriterHandler connected to queue');
  }

  /**
   * Create message handler for queue consumption
   */
  private createMessageHandler(): MessageHandler {
    return async (message: WriteMessage): Promise<ProcessResult> => {
      const startTime = Date.now();
      this.metrics.totalWrites++;

      try {
        // Convert WriteMessage to WriteOperationContext
        const operation = this.messageToOperation(message);

        if (this.options.enableDetailedLogging) {
          logger.debug('Processing write operation', {
            operationId: operation.operationId,
            method: operation.method,
            path: operation.path,
            userId: operation.userId,
          });
        }

        // Execute the write operation
        const result = await this.executeWriteOperation(operation);

        const duration = Date.now() - startTime;
        this.metrics.totalDurationMs += duration;

        if (result.success) {
          this.metrics.successfulWrites++;

          // Broadcast WebSocket update if configured
          await this.broadcastUpdate(operation, result);

          logger.info('Write operation completed', {
            operationId: operation.operationId,
            method: operation.method,
            path: operation.path,
            statusCode: result.statusCode,
            duration: `${duration}ms`,
          });

          return {
            success: true,
            data: result.data,
          };
        } else {
          this.metrics.failedWrites++;

          logger.error('Write operation failed', {
            operationId: operation.operationId,
            method: operation.method,
            path: operation.path,
            statusCode: result.statusCode,
            error: result.error,
            duration: `${duration}ms`,
          });

          return {
            success: false,
            error: result.error || 'Write operation failed',
          };
        }
      } catch (error) {
        this.metrics.failedWrites++;
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';

        logger.error('Write operation threw exception', {
          messageId: message.id,
          error: errorMessage,
        });

        return {
          success: false,
          error: errorMessage,
        };
      }
    };
  }

  /**
   * Convert WriteMessage to WriteOperationContext
   */
  private messageToOperation(message: WriteMessage): WriteOperationContext {
    const payload = message.payload as {
      method?: string;
      path?: string;
      body?: unknown;
      headers?: Record<string, string>;
      userId?: string;
      broadcastRoom?: string;
      broadcastEvent?: string;
    };

    return {
      operationId: message.id,
      method: (payload.method || 'POST') as WriteOperationContext['method'],
      path: payload.path || `/api/v1/${message.entity}`,
      body: payload.body ?? message.payload,
      headers: payload.headers,
      userId: payload.userId || 'system',
      timestamp: message.timestamp.toISOString(),
      broadcastRoom: payload.broadcastRoom,
      broadcastEvent: payload.broadcastEvent,
    };
  }

  /**
   * Execute write operation through Express app
   */
  async executeWriteOperation(operation: WriteOperationContext): Promise<WriteExecutionResult> {
    if (!this.app) {
      throw new Error('LocalWriterHandler not initialized');
    }

    return new Promise((resolve) => {
      // Create mock request with all required fields for Express middleware
      const mockReq = this.createMockRequest(operation);

      // Create mock response that captures the output
      let statusCode = 200;
      let responseData: unknown = null;
      const responseHeaders: Record<string, string> = {};

      const mockRes = {
        statusCode: 200,
        status: (code: number) => {
          statusCode = code;
          mockRes.statusCode = code;
          return mockRes;
        },
        json: (data: unknown) => {
          responseData = data;
          resolve(this.createResult(statusCode, responseData));
        },
        send: (data: unknown) => {
          responseData = data;
          resolve(this.createResult(statusCode, responseData));
        },
        end: () => {
          resolve(this.createResult(statusCode, responseData));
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
      try {
        this.app!(
          mockReq as Request,
          mockRes,
          ((err: Error | null) => {
            if (err) {
              resolve({
                statusCode: 500,
                data: null,
                success: false,
                error: err.message,
              });
            }
          }) as NextFunction
        );
      } catch (error) {
        resolve({
          statusCode: 500,
          data: null,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });
  }

  /**
   * Create a mock Express request object
   */
  private createMockRequest(operation: WriteOperationContext): Partial<Request> {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'x-operation-id': operation.operationId,
      'x-user-id': operation.userId,
      'x-forwarded-for': '127.0.0.1',
      ...operation.headers,
    };

    return {
      method: operation.method,
      url: operation.path,
      path: operation.path.split('?')[0],
      body: operation.body || {},
      headers,
      query: {},
      params: {},
      get: (header: string) => headers[header.toLowerCase()],
      socket: { remoteAddress: '127.0.0.1' },
      connection: { remoteAddress: '127.0.0.1' },
      ip: '127.0.0.1',
    } as Partial<Request>;
  }

  /**
   * Create result from status code and data
   */
  private createResult(statusCode: number, data: unknown): WriteExecutionResult {
    const success = statusCode >= 200 && statusCode < 300;
    return {
      statusCode,
      data,
      success,
      error: success ? undefined : this.extractErrorMessage(data),
    };
  }

  /**
   * Extract error message from response data
   */
  private extractErrorMessage(data: unknown): string {
    if (data && typeof data === 'object') {
      const obj = data as Record<string, unknown>;
      if (typeof obj.message === 'string') return obj.message;
      if (typeof obj.error === 'string') return obj.error;
    }
    return 'Unknown error';
  }

  /**
   * Broadcast WebSocket update after successful write
   */
  private async broadcastUpdate(
    operation: WriteOperationContext,
    result: WriteExecutionResult
  ): Promise<void> {
    // Get broadcaster (either injected or from factory)
    const broadcaster = this.broadcaster || getBroadcaster();

    if (!broadcaster || !broadcaster.isConnected()) {
      if (this.options.enableDetailedLogging) {
        logger.debug('No broadcaster available, skipping WebSocket update');
      }
      return;
    }

    // Determine broadcast room and event from operation or path
    const room = operation.broadcastRoom || this.inferBroadcastRoom(operation.path);
    const event = operation.broadcastEvent || this.inferBroadcastEvent(operation.method, operation.path);

    if (!room) {
      return;
    }

    try {
      await broadcaster.broadcastToRoom(room, event, {
        operationId: operation.operationId,
        method: operation.method,
        path: operation.path,
        data: result.data,
        timestamp: new Date().toISOString(),
      });

      this.metrics.broadcastsSent++;

      if (this.options.enableDetailedLogging) {
        logger.debug('WebSocket broadcast sent', {
          room,
          event,
          operationId: operation.operationId,
        });
      }
    } catch (error) {
      logger.error('Failed to broadcast WebSocket update', {
        room,
        event,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Infer broadcast room from API path
   * Example: /api/v1/workflows/abc-123/straps -> workflow:abc-123
   */
  private inferBroadcastRoom(path: string): string | null {
    // Match workflow ID in path
    const workflowMatch = path.match(/\/workflows\/([^\/]+)/);
    if (workflowMatch) {
      return `workflow:${workflowMatch[1]}`;
    }

    // Could add more patterns here for other resources
    return null;
  }

  /**
   * Infer broadcast event from method and path
   * Example: POST /straps -> strap.created
   */
  private inferBroadcastEvent(method: string, path: string): string {
    // Extract entity from path (e.g., /api/v1/straps -> straps)
    const pathParts = path.split('/').filter(Boolean);
    const entity = pathParts[pathParts.length - 1] || pathParts[pathParts.length - 2] || 'resource';

    // Singularize entity name (simple version)
    const singularEntity = entity.endsWith('s') ? entity.slice(0, -1) : entity;

    const eventMap: Record<string, string> = {
      POST: 'created',
      PUT: 'updated',
      PATCH: 'updated',
      DELETE: 'deleted',
    };

    const action = eventMap[method] || 'changed';
    return `${singularEntity}.${action}`;
  }

  /**
   * Stop processing and disconnect from queue
   */
  async stop(): Promise<void> {
    if (!this.running) {
      return;
    }

    this.running = false;

    logger.info('LocalWriterHandler stopped', this.getMetrics());
  }

  /**
   * Get current metrics
   */
  getMetrics(): {
    totalWrites: number;
    successfulWrites: number;
    failedWrites: number;
    avgDurationMs: number;
    broadcastsSent: number;
    isRunning: boolean;
  } {
    return {
      totalWrites: this.metrics.totalWrites,
      successfulWrites: this.metrics.successfulWrites,
      failedWrites: this.metrics.failedWrites,
      avgDurationMs:
        this.metrics.totalWrites > 0
          ? Math.round(this.metrics.totalDurationMs / this.metrics.totalWrites)
          : 0,
      broadcastsSent: this.metrics.broadcastsSent,
      isRunning: this.running,
    };
  }

  /**
   * Check if handler is running
   */
  isRunning(): boolean {
    return this.running;
  }

  /**
   * Set custom broadcaster (for testing)
   */
  setBroadcaster(broadcaster: WebSocketBroadcaster | null): void {
    this.broadcaster = broadcaster;
  }
}

// Export singleton instance for convenience
export const localWriterHandler = new LocalWriterHandler();
