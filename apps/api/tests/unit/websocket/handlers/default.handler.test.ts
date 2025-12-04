/**
 * Unit Tests for $default Handler
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 */

import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';

// Mock modules before importing handler
jest.mock('../../../../src/websocket/connection-manager', () => ({
  getConnectionManager: jest.fn(),
}));

jest.mock('../../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// Set environment variables
process.env.CONNECTIONS_TABLE = 'test-connections';

describe('$default Handler', () => {
  let handler: typeof import('../../../../src/websocket/handlers/default.handler').handler;
  let mockConnectionManager: {
    joinRoom: jest.Mock;
    leaveRoom: jest.Mock;
  };

  const createEvent = (body?: string): APIGatewayProxyWebsocketEventV2 => ({
    requestContext: {
      connectionId: 'test-connection-id',
      routeKey: '$default',
      eventType: 'MESSAGE',
      messageDirection: 'IN',
      stage: 'dev',
      connectedAt: Date.now(),
      requestTimeEpoch: Date.now(),
      requestId: 'test-request-id',
      domainName: 'test.execute-api.us-east-1.amazonaws.com',
      apiId: 'testapi',
      messageId: 'test-message-id',
      extendedRequestId: 'test-extended-request-id',
      requestTime: new Date().toISOString(),
    },
    body,
    isBase64Encoded: false,
  } as APIGatewayProxyWebsocketEventV2);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();

    mockConnectionManager = {
      joinRoom: jest.fn().mockResolvedValue(undefined),
      leaveRoom: jest.fn().mockResolvedValue(undefined),
    };

    const { getConnectionManager } = require('../../../../src/websocket/connection-manager');
    (getConnectionManager as jest.Mock).mockReturnValue(mockConnectionManager);

    handler = require('../../../../src/websocket/handlers/default.handler').handler;
  });

  describe('joinRoom action', () => {
    it('should join room with valid roomId', async () => {
      const event = createEvent(JSON.stringify({
        action: 'joinRoom',
        roomId: 'workflow:test-workflow-123',
      }));

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
      expect(body.action).toBe('joinRoom');
      expect(body.roomId).toBe('workflow:test-workflow-123');
      expect(mockConnectionManager.joinRoom).toHaveBeenCalledWith(
        'test-connection-id',
        'workflow:test-workflow-123'
      );
    });

    it('should reject joinRoom without roomId', async () => {
      const event = createEvent(JSON.stringify({
        action: 'joinRoom',
      }));

      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error).toBe('Missing roomId');
      expect(mockConnectionManager.joinRoom).not.toHaveBeenCalled();
    });

    it('should reject joinRoom with invalid room format', async () => {
      const event = createEvent(JSON.stringify({
        action: 'joinRoom',
        roomId: 'invalid-room-format',
      }));

      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error).toContain('Invalid room format');
      expect(mockConnectionManager.joinRoom).not.toHaveBeenCalled();
    });
  });

  describe('leaveRoom action', () => {
    it('should leave room successfully', async () => {
      const event = createEvent(JSON.stringify({
        action: 'leaveRoom',
      }));

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
      expect(body.action).toBe('leaveRoom');
      expect(mockConnectionManager.leaveRoom).toHaveBeenCalledWith('test-connection-id');
    });
  });

  describe('invalid messages', () => {
    it('should reject undefined body', async () => {
      const event = createEvent(undefined);

      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error).toBe('Invalid message format');
    });

    it('should reject invalid JSON', async () => {
      const event = createEvent('not valid json');

      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error).toBe('Invalid message format');
    });

    it('should reject message without action', async () => {
      const event = createEvent(JSON.stringify({
        roomId: 'workflow:test',
      }));

      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error).toBe('Invalid message format');
    });

    it('should reject unknown action', async () => {
      const event = createEvent(JSON.stringify({
        action: 'unknownAction',
      }));

      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error).toBe('Unknown action: unknownAction');
    });
  });
});
