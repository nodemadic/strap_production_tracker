/**
 * Broadcaster Factory
 *
 * Factory for creating WebSocketBroadcaster instances based on configuration.
 *
 * @module websocket/broadcaster-factory
 */

import { Server as SocketIOServer } from 'socket.io';
import { config } from '../utils/config';
import { logger } from '../utils/logger';
import type { WebSocketBroadcaster } from './broadcaster.interface';
import { SocketIOBroadcaster } from './socket-io-broadcaster';
import { NoOpBroadcaster } from './noop-broadcaster';

/**
 * Create a WebSocketBroadcaster instance based on configuration.
 *
 * The factory determines which implementation to use:
 * - If `io` server is provided and WEBSOCKET_PROVIDER is not 'noop', returns SocketIOBroadcaster
 * - If WEBSOCKET_PROVIDER environment variable is 'noop', returns NoOpBroadcaster
 * - If no `io` server is provided, returns NoOpBroadcaster
 *
 * @param io - Optional Socket.io Server instance
 * @returns Appropriate WebSocketBroadcaster implementation
 *
 * @example
 * ```typescript
 * // Normal usage with Socket.io
 * const io = new Server(httpServer);
 * const broadcaster = createBroadcaster(io);
 *
 * // Testing without WebSocket
 * process.env.WEBSOCKET_PROVIDER = 'noop';
 * const broadcaster = createBroadcaster(io); // Returns NoOpBroadcaster despite io being provided
 *
 * // When no io is available
 * const broadcaster = createBroadcaster(); // Returns NoOpBroadcaster
 * ```
 */
export function createBroadcaster(io?: SocketIOServer): WebSocketBroadcaster {
  // Check environment variable override for testing
  const websocketProvider = config.websocketProvider || process.env.WEBSOCKET_PROVIDER;

  if (websocketProvider === 'noop') {
    logger.info('Creating NoOpBroadcaster (WEBSOCKET_PROVIDER=noop)');
    return new NoOpBroadcaster();
  }

  if (io) {
    logger.info('Creating SocketIOBroadcaster');
    return new SocketIOBroadcaster(io);
  }

  logger.info('Creating NoOpBroadcaster (no Socket.io server provided)');
  return new NoOpBroadcaster();
}
