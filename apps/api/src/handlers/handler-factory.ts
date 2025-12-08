/**
 * Handler Factory
 *
 * Story 6.6.7: Local Reader Handler
 * Story 6.6.8: Local Writer Handler
 *
 * Environment-based handler selection:
 * - Local development: LocalReaderHandler + LocalWriterHandler (in-process Express)
 * - AWS Lambda: Serverless handlers (api.ts, writer.ts)
 *
 * This factory ensures consistent handler behavior across environments
 * while allowing each environment to use its optimal implementation.
 */

import { config } from '../utils/config';
import { logger } from '../utils/logger';
import { LocalReaderHandler, LocalReaderOptions, LocalReaderResponse } from './local-reader';
import { LocalWriterHandler, LocalWriterOptions } from './local-writer';
import type { WriteQueue } from '../queue';

/**
 * Handler types supported by the factory
 */
export type HandlerType = 'reader' | 'writer';

/**
 * Handler provider types
 */
export type HandlerProvider = 'local' | 'lambda';

/**
 * Abstract interface for read handlers
 */
export interface ReadHandler {
  handleRequest(
    method: string,
    path: string,
    options?: {
      headers?: Record<string, string>;
      query?: Record<string, string>;
      body?: unknown;
    }
  ): Promise<LocalReaderResponse>;

  isReadOperation(method: string, path: string): boolean;

  getMetrics(): {
    totalRequests: number;
    avgDurationMs: number;
    slowQueries: number;
  };
}

/**
 * Abstract interface for write handlers
 */
export interface WriteHandler {
  connectToQueue(queue: WriteQueue): Promise<void>;
  stop(): Promise<void>;
  isRunning(): boolean;
  getMetrics(): {
    totalWrites: number;
    successfulWrites: number;
    failedWrites: number;
    avgDurationMs: number;
    broadcastsSent: number;
    isRunning: boolean;
  };
}

/**
 * Factory configuration
 */
export interface HandlerFactoryConfig {
  /** Override provider detection (useful for testing) */
  forceProvider?: HandlerProvider;
  /** Options for LocalReaderHandler */
  localReaderOptions?: LocalReaderOptions;
  /** Options for LocalWriterHandler */
  localWriterOptions?: LocalWriterOptions;
}

/**
 * Adapter to make LocalReaderHandler conform to ReadHandler interface
 */
class LocalReadHandlerAdapter implements ReadHandler {
  private handler: LocalReaderHandler;

  constructor(options?: LocalReaderOptions) {
    this.handler = new LocalReaderHandler(options);
  }

  async handleRequest(
    method: string,
    path: string,
    options?: {
      headers?: Record<string, string>;
      query?: Record<string, string>;
      body?: unknown;
    }
  ): Promise<LocalReaderResponse> {
    return this.handler.handleRequest(method, path, options);
  }

  isReadOperation(method: string, path: string): boolean {
    return LocalReaderHandler.isReadOperation(method, path);
  }

  getMetrics() {
    return this.handler.getMetrics();
  }
}

/**
 * Adapter to make LocalWriterHandler conform to WriteHandler interface
 */
class LocalWriteHandlerAdapter implements WriteHandler {
  private handler: LocalWriterHandler;

  constructor(options?: LocalWriterOptions) {
    this.handler = new LocalWriterHandler(options);
  }

  async connectToQueue(queue: WriteQueue): Promise<void> {
    return this.handler.connectToQueue(queue);
  }

  async stop(): Promise<void> {
    return this.handler.stop();
  }

  isRunning(): boolean {
    return this.handler.isRunning();
  }

  getMetrics() {
    return this.handler.getMetrics();
  }
}

/**
 * Handler Factory
 *
 * Creates and manages handlers based on environment configuration.
 * Uses the STORAGE_PROVIDER environment variable to determine whether
 * we're running locally or in AWS Lambda.
 */
export class HandlerFactory {
  private config: HandlerFactoryConfig;
  private readHandler: ReadHandler | null = null;
  private writeHandler: WriteHandler | null = null;

  constructor(factoryConfig: HandlerFactoryConfig = {}) {
    this.config = factoryConfig;
  }

  /**
   * Determine the current handler provider
   *
   * Uses STORAGE_PROVIDER as the indicator:
   * - 'local' or undefined = local development
   * - 's3' = AWS Lambda environment
   */
  getProvider(): HandlerProvider {
    if (this.config.forceProvider) {
      return this.config.forceProvider;
    }

    // In Lambda, storage provider will be 's3'
    // Locally, it will be 'local' or undefined
    return config.storageProvider === 's3' ? 'lambda' : 'local';
  }

  /**
   * Get or create the read handler
   *
   * In local mode: Returns LocalReaderHandler
   * In Lambda mode: Handler is managed by AWS Lambda runtime (api.ts)
   */
  getReadHandler(): ReadHandler {
    const provider = this.getProvider();

    if (provider === 'lambda') {
      // In Lambda environment, the handler is managed by AWS
      // This path should not be used in Lambda - api.ts handles directly
      logger.warn('getReadHandler called in Lambda environment - this should not happen');
    }

    if (!this.readHandler) {
      logger.info('Creating LocalReadHandler', { provider });
      this.readHandler = new LocalReadHandlerAdapter(this.config.localReaderOptions);
    }

    return this.readHandler;
  }

  /**
   * Get or create the write handler
   *
   * In local mode: Returns LocalWriterHandler
   * In Lambda mode: Handler is managed by AWS Lambda runtime (writer.ts)
   */
  getWriteHandler(): WriteHandler {
    const provider = this.getProvider();

    if (provider === 'lambda') {
      // In Lambda environment, the handler is managed by AWS
      // This path should not be used in Lambda - writer.ts handles directly
      logger.warn('getWriteHandler called in Lambda environment - this should not happen');
    }

    if (!this.writeHandler) {
      logger.info('Creating LocalWriteHandler', { provider });
      this.writeHandler = new LocalWriteHandlerAdapter(this.config.localWriterOptions);
    }

    return this.writeHandler;
  }

  /**
   * Check if running in local development mode
   */
  isLocalMode(): boolean {
    return this.getProvider() === 'local';
  }

  /**
   * Check if running in AWS Lambda mode
   */
  isLambdaMode(): boolean {
    return this.getProvider() === 'lambda';
  }

  /**
   * Get handler info for logging/debugging
   */
  getHandlerInfo(): {
    provider: HandlerProvider;
    storageProvider: string;
    queueProvider: string;
    environment: string;
  } {
    return {
      provider: this.getProvider(),
      storageProvider: config.storageProvider,
      queueProvider: config.queueProvider,
      environment: config.nodeEnv,
    };
  }
}

// Export singleton factory instance
export const handlerFactory = new HandlerFactory();

/**
 * Convenience function to get the read handler
 */
export function getReadHandler(): ReadHandler {
  return handlerFactory.getReadHandler();
}

/**
 * Convenience function to get the write handler
 */
export function getWriteHandler(): WriteHandler {
  return handlerFactory.getWriteHandler();
}

/**
 * Convenience function to check if a request is a read operation
 */
export function isReadOperation(method: string, path: string): boolean {
  return LocalReaderHandler.isReadOperation(method, path);
}

/**
 * Convenience function to check if a request is a write operation
 * (the opposite of isReadOperation)
 */
export function isWriteOperation(method: string, path: string): boolean {
  return !LocalReaderHandler.isReadOperation(method, path);
}
