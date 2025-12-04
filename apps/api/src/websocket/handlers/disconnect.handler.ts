/**
 * $disconnect Lambda Handler
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 *
 * Handles WebSocket disconnection:
 * - Removes connection record from DynamoDB
 * - Handles cleanup gracefully (no errors if already removed)
 */

import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';
import { getConnectionManager } from '../connection-manager';
import { logger } from '../../utils/logger';

/**
 * $disconnect handler
 */
export const handler = async (
  event: APIGatewayProxyWebsocketEventV2
): Promise<{ statusCode: number; body: string }> => {
  const connectionId = event.requestContext.connectionId;

  logger.info('WebSocket $disconnect request', { connectionId });

  try {
    const connectionManager = getConnectionManager();

    // Remove connection from DynamoDB
    // This also effectively removes them from any room since roomId is an attribute
    await connectionManager.removeConnection(connectionId);

    logger.info('WebSocket connection cleaned up', { connectionId });

    return {
      statusCode: 200,
      body: 'Disconnected',
    };
  } catch (error) {
    // Log but don't fail - cleanup should be graceful
    logger.error('Error during disconnect cleanup', {
      connectionId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    return {
      statusCode: 200,
      body: 'Disconnected',
    };
  }
};
