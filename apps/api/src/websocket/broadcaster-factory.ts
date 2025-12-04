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
import { ApiGatewayBroadcaster } from './api-gateway-broadcaster';

/**
 * Create a WebSocketBroadcaster instance based on configuration.
 *
 * The factory determines which implementation to use:
 * - If WEBSOCKET_PROVIDER is 'apigateway', returns ApiGatewayBroadcaster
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
 *
 * // API Gateway WebSocket
 * process.env.WEBSOCKET_PROVIDER = 'apigateway';
 * const broadcaster = createBroadcaster(); // Returns ApiGatewayBroadcaster
 * ```
 */
export function createBroadcaster(io?: SocketIOServer): WebSocketBroadcaster {
  // Check environment variable override for testing
  const websocketProvider = config.websocketProvider || process.env.WEBSOCKET_PROVIDER;

  if (websocketProvider === 'noop') {
    logger.info('Creating NoOpBroadcaster (WEBSOCKET_PROVIDER=noop)');
    return new NoOpBroadcaster();
  }

  if (websocketProvider === 'apigateway') {
    const endpoint = config.awsApiGatewayEndpoint || process.env.AWS_APIGATEWAY_ENDPOINT;
    const tableName = config.dynamoDbConnectionsTable || process.env.DYNAMODB_CONNECTIONS_TABLE;

    if (!endpoint || !tableName) {
      logger.warn('ApiGatewayBroadcaster requested but missing config, falling back to NoOp', {
        hasEndpoint: Boolean(endpoint),
        hasTableName: Boolean(tableName),
      });
      return new NoOpBroadcaster();
    }

    logger.info('Creating ApiGatewayBroadcaster');
    return new ApiGatewayBroadcaster({
      endpoint,
      tableName,
      region: config.cognitoRegion || 'us-east-1',
    });
  }

  if (io) {
    logger.info('Creating SocketIOBroadcaster');
    return new SocketIOBroadcaster(io);
  }

  logger.info('Creating NoOpBroadcaster (no Socket.io server provided)');
  return new NoOpBroadcaster();
}
