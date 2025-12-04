/**
 * Unit Tests for $disconnect Handler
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

describe('$disconnect Handler', () => {
  let handler: typeof import('../../../../src/websocket/handlers/disconnect.handler').handler;
  let mockConnectionManager: { removeConnection: jest.Mock };

  const createEvent = (overrides: Partial<APIGatewayProxyWebsocketEventV2> = {}): APIGatewayProxyWebsocketEventV2 => ({
    requestContext: {
      connectionId: 'test-connection-id',
      routeKey: '$disconnect',
      eventType: 'DISCONNECT',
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
    isBase64Encoded: false,
    ...overrides,
  } as APIGatewayProxyWebsocketEventV2);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();

    mockConnectionManager = {
      removeConnection: jest.fn().mockResolvedValue(undefined),
    };

    const { getConnectionManager } = require('../../../../src/websocket/connection-manager');
    (getConnectionManager as jest.Mock).mockReturnValue(mockConnectionManager);

    handler = require('../../../../src/websocket/handlers/disconnect.handler').handler;
  });

  describe('successful disconnect', () => {
    it('should clean up connection on disconnect', async () => {
      const event = createEvent();

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      expect(result.body).toBe('Disconnected');
      expect(mockConnectionManager.removeConnection).toHaveBeenCalledWith('test-connection-id');
    });
  });

  describe('graceful error handling', () => {
    it('should return 200 even if cleanup fails', async () => {
      const event = createEvent();

      mockConnectionManager.removeConnection.mockRejectedValue(new Error('DynamoDB error'));

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      expect(result.body).toBe('Disconnected');
      expect(mockConnectionManager.removeConnection).toHaveBeenCalledWith('test-connection-id');
    });

    it('should handle already removed connection', async () => {
      const event = createEvent();

      // Connection already removed - no error but also no-op
      mockConnectionManager.removeConnection.mockResolvedValue(undefined);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      expect(result.body).toBe('Disconnected');
    });
  });
});
