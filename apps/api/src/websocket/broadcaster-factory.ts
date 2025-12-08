/**
 * Broadcaster Factory
 *
 * Factory for creating WebSocketBroadcaster instances based on configuration.
 * Supports multiple providers:
 * - 'local': LocalWSAdapter (Story 6.6.10 - native ws for CQRS parity)
 * - 'socketio': SocketIOBroadcaster (legacy local dev)
 * - 'noop': NoOpBroadcaster (testing)
 * - 'apigateway': ApiGatewayBroadcaster (serverless - Story 6.5.4)
 *
 * @module websocket/broadcaster-factory
 */

import { Server as SocketIOServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import { config } from '../utils/config';
import { logger } from '../utils/logger';
import type { WebSocketBroadcaster } from './broadcaster.interface';
import { NoOpBroadcaster } from './noop-broadcaster';
import { SocketIOBroadcaster } from './socket-io-broadcaster';
import { LocalWSAdapter } from './local-ws-adapter';
// ApiGatewayBroadcaster is dynamically imported to avoid loading AWS SDK in local dev

/**
 * Broadcaster provider types.
 */
export type BroadcasterProvider = 'local' | 'socketio' | 'noop' | 'apigateway';

/**
 * Global broadcaster instance (singleton pattern).
 * Set via setBroadcaster() during app initialization.
 */
let broadcasterInstance: WebSocketBroadcaster | null = null;

/**
 * Global LocalWSAdapter instance for 'local' provider
 */
let localWSAdapterInstance: LocalWSAdapter | null = null;

/**
 * Create a WebSocketBroadcaster instance based on configuration.
 *
 * The factory determines which implementation to use based on WEBSOCKET_PROVIDER env var:
 * - 'local': Returns LocalWSAdapter (Story 6.6.10 - native ws, CQRS parity)
 * - 'socketio': Returns SocketIOBroadcaster (legacy local dev)
 * - 'noop': Returns NoOpBroadcaster (for testing)
 * - 'apigateway': Returns ApiGatewayBroadcaster (for serverless - requires Story 6.5.4)
 *
 * @param io - Optional Socket.io server instance (required for 'socketio' provider)
 * @returns Appropriate WebSocketBroadcaster implementation
 * @throws Error if provider requires dependencies that are not provided
 *
 * @example
 * ```typescript
 * // Local WebSocket (Story 6.6.10 - recommended)
 * const broadcaster = createBroadcaster();
 * await initLocalWSAdapter(httpServer);
 *
 * // Socket.io (legacy)
 * const io = new SocketIOServer(httpServer);
 * const broadcaster = createBroadcaster(io);
 *
 * // No-op (testing)
 * process.env.WEBSOCKET_PROVIDER = 'noop';
 * const broadcaster = createBroadcaster();
 * ```
 */
export function createBroadcaster(io?: SocketIOServer): WebSocketBroadcaster {
  const provider = config.websocketProvider as BroadcasterProvider;

  if (provider === 'noop') {
    logger.info('Creating NoOpBroadcaster (WEBSOCKET_PROVIDER=noop)');
    return new NoOpBroadcaster();
  }

  if (provider === 'local') {
    // LocalWSAdapter needs to be initialized separately via initLocalWSAdapter()
    if (!localWSAdapterInstance) {
      localWSAdapterInstance = new LocalWSAdapter();
    }
    logger.info('Creating LocalWSAdapter (WEBSOCKET_PROVIDER=local)');
    return localWSAdapterInstance;
  }

  if (provider === 'socketio') {
    if (!io) {
      throw new Error('SocketIOBroadcaster requires a Socket.io Server instance');
    }
    logger.info('Creating SocketIOBroadcaster (WEBSOCKET_PROVIDER=socketio)');
    return new SocketIOBroadcaster(io);
  }

  if (provider === 'apigateway') {
    throw new Error(
      'ApiGatewayBroadcaster must be created via createBroadcasterAsync() for serverless environments'
    );
  }

  throw new Error(
    `Unknown WEBSOCKET_PROVIDER: ${provider}. Valid values: 'local', 'socketio', 'noop', 'apigateway'`
  );
}

/**
 * Create a WebSocketBroadcaster instance asynchronously.
 * Required for 'apigateway' provider which uses dynamic imports.
 *
 * @param io - Optional Socket.io server instance (required for 'socketio' provider)
 * @returns Promise resolving to appropriate WebSocketBroadcaster implementation
 */
export async function createBroadcasterAsync(io?: SocketIOServer): Promise<WebSocketBroadcaster> {
  const provider = config.websocketProvider as BroadcasterProvider;

  if (provider === 'apigateway') {
    const endpoint = process.env.WEBSOCKET_ENDPOINT;
    const tableName = process.env.CONNECTIONS_TABLE;

    if (!endpoint || !tableName) {
      throw new Error(
        'ApiGatewayBroadcaster requires WEBSOCKET_ENDPOINT and CONNECTIONS_TABLE environment variables'
      );
    }

    logger.info('Creating ApiGatewayBroadcaster (WEBSOCKET_PROVIDER=apigateway)');
    // Dynamic import to avoid loading AWS SDK in local development
    const { ApiGatewayBroadcaster } = await import('./api-gateway-broadcaster');
    return new ApiGatewayBroadcaster({
      endpoint,
      tableName,
      region: process.env.AWS_REGION ?? 'us-east-1',
    });
  }

  // For non-apigateway providers, delegate to sync version
  return createBroadcaster(io);
}

/**
 * Set the global broadcaster instance.
 * Should be called during app initialization after creating the broadcaster.
 *
 * @param broadcaster - The broadcaster instance to use globally
 */
export function setBroadcaster(broadcaster: WebSocketBroadcaster | null): void {
  broadcasterInstance = broadcaster;
  if (broadcaster) {
    logger.info('Global broadcaster instance set', {
      type: broadcaster.constructor.name,
      connected: broadcaster.isConnected(),
    });
  } else {
    logger.debug('Global broadcaster instance cleared');
  }
}

/**
 * Get the global broadcaster instance.
 * Returns null if setBroadcaster() has not been called.
 *
 * @returns The global broadcaster instance, or null if not initialized
 */
export function getBroadcaster(): WebSocketBroadcaster | null {
  return broadcasterInstance;
}

/**
 * Initialize the LocalWSAdapter with an HTTP server.
 * Must be called after creating the broadcaster if using 'local' provider.
 *
 * @param server - HTTP server to attach WebSocket server to
 * @param options - Optional configuration
 * @returns Promise that resolves when the adapter is ready
 */
export async function initLocalWSAdapter(
  server: HttpServer,
  options: { path?: string; port?: number } = {}
): Promise<LocalWSAdapter> {
  if (!localWSAdapterInstance) {
    localWSAdapterInstance = new LocalWSAdapter();
  }

  await localWSAdapterInstance.start({
    server,
    path: options.path || '/ws',
  });

  return localWSAdapterInstance;
}

/**
 * Get the LocalWSAdapter instance if available.
 * Useful for accessing connection store or metrics.
 *
 * @returns LocalWSAdapter instance or null
 */
export function getLocalWSAdapter(): LocalWSAdapter | null {
  return localWSAdapterInstance;
}

/**
 * Stop and reset the LocalWSAdapter.
 * Useful for testing and shutdown.
 */
export async function stopLocalWSAdapter(): Promise<void> {
  if (localWSAdapterInstance) {
    await localWSAdapterInstance.stop();
    localWSAdapterInstance = null;
  }
}
