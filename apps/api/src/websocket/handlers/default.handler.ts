/**
 * $default Lambda Handler
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 *
 * Routes incoming WebSocket messages:
 * - joinRoom: Join a workflow room (format: workflow:{workflowId})
 * - leaveRoom: Leave the current room
 * - Returns error for unknown actions
 */

import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';
import { getConnectionManager } from '../connection-manager';
import { logger } from '../../utils/logger';

/**
 * WebSocket message structure
 */
interface WebSocketMessage {
  action: string;
  roomId?: string;
}

/**
 * Parse and validate incoming message
 */
function parseMessage(body: string | undefined): WebSocketMessage | null {
  if (!body) {
    return null;
  }

  try {
    const message = JSON.parse(body);

    if (typeof message.action !== 'string') {
      return null;
    }

    return message as WebSocketMessage;
  } catch {
    return null;
  }
}

/**
 * $default handler
 */
export const handler = async (
  event: APIGatewayProxyWebsocketEventV2
): Promise<{ statusCode: number; body: string }> => {
  const connectionId = event.requestContext.connectionId;

  logger.debug('WebSocket $default message', { connectionId, body: event.body });

  const message = parseMessage(event.body);

  if (!message) {
    logger.warn('Invalid message format', { connectionId, body: event.body });
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Invalid message format' }),
    };
  }

  const connectionManager = getConnectionManager();

  switch (message.action) {
    case 'joinRoom': {
      if (!message.roomId) {
        logger.warn('Missing roomId in joinRoom', { connectionId });
        return {
          statusCode: 400,
          body: JSON.stringify({ error: 'Missing roomId' }),
        };
      }

      // Validate room format: workflow:{workflowId}
      if (!message.roomId.startsWith('workflow:')) {
        logger.warn('Invalid room format', { connectionId, roomId: message.roomId });
        return {
          statusCode: 400,
          body: JSON.stringify({ error: 'Invalid room format. Expected: workflow:{workflowId}' }),
        };
      }

      await connectionManager.joinRoom(connectionId, message.roomId);

      logger.info('Connection joined room', { connectionId, roomId: message.roomId });

      return {
        statusCode: 200,
        body: JSON.stringify({ success: true, action: 'joinRoom', roomId: message.roomId }),
      };
    }

    case 'leaveRoom': {
      await connectionManager.leaveRoom(connectionId);

      logger.info('Connection left room', { connectionId });

      return {
        statusCode: 200,
        body: JSON.stringify({ success: true, action: 'leaveRoom' }),
      };
    }

    default: {
      logger.warn('Unknown action', { connectionId, action: message.action });
      return {
        statusCode: 400,
        body: JSON.stringify({ error: `Unknown action: ${message.action}` }),
      };
    }
  }
};
