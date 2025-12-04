/**
 * Broadcaster Factory
 *
 * Factory for creating WebSocketBroadcaster instances based on configuration.
 *
 * @module websocket/broadcaster-factory
 */

import { config } from '../utils/config';
import { logger } from '../utils/logger';
import type { WebSocketBroadcaster } from './broadcaster.interface';
import { NoOpBroadcaster } from './noop-broadcaster';
import { ApiGatewayBroadcaster } from './api-gateway-broadcaster';

/**
 * Create a WebSocketBroadcaster instance based on configuration.
 *
 * The factory determines which implementation to use:
 * - If WEBSOCKET_PROVIDER is 'noop', returns NoOpBroadcaster (default for local dev/testing)
 * - If WEBSOCKET_PROVIDER is 'apigateway', returns ApiGatewayBroadcaster (production)
 *
 * @returns Appropriate WebSocketBroadcaster implementation
 * @throws Error if WEBSOCKET_PROVIDER is 'apigateway' but required config is missing
 * @throws Error if WEBSOCKET_PROVIDER has an unknown value
 *
 * @example
 * ```typescript
 * // Local development / testing (default)
 * process.env.WEBSOCKET_PROVIDER = 'noop';
 * const broadcaster = createBroadcaster(); // Returns NoOpBroadcaster
 *
 * // API Gateway WebSocket (production)
 * process.env.WEBSOCKET_PROVIDER = 'apigateway';
 * process.env.AWS_APIGATEWAY_ENDPOINT = 'wss://xxx.execute-api.us-east-1.amazonaws.com/prod';
 * process.env.DYNAMODB_CONNECTIONS_TABLE = 'prod-strap-tracker-Connections';
 * const broadcaster = createBroadcaster(); // Returns ApiGatewayBroadcaster
 * ```
 */
export function createBroadcaster(): WebSocketBroadcaster {
  const provider = config.websocketProvider;

  if (provider === 'noop') {
    logger.info('Creating NoOpBroadcaster (WEBSOCKET_PROVIDER=noop)');
    return new NoOpBroadcaster();
  }

  if (provider === 'apigateway') {
    const endpoint = config.awsApiGatewayEndpoint;
    const tableName = config.dynamoDbConnectionsTable;
    const region = config.cognitoRegion;

    if (!endpoint || !tableName) {
      throw new Error(
        'ApiGatewayBroadcaster requires AWS_APIGATEWAY_ENDPOINT and DYNAMODB_CONNECTIONS_TABLE'
      );
    }

    logger.info('Creating ApiGatewayBroadcaster', { endpoint, tableName, region });
    return new ApiGatewayBroadcaster({ endpoint, tableName, region });
  }

  throw new Error(`Unknown WEBSOCKET_PROVIDER: ${provider}. Valid values: 'noop', 'apigateway'`);
}
