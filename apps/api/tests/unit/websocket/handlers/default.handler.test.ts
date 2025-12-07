/**
 * Unit Tests for $default Lambda Handler
 * Story 6.5.4: WebSocket Stack (API Gateway + DynamoDB)
 */

import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';

// Mock the connection manager
const mockJoinRoom = jest.fn();
const mockLeaveRoom = jest.fn();
jest.mock('../../../../src/websocket/connection-manager', () => ({
  getConnectionManager: jest.fn(() => ({
    joinRoom: mockJoinRoom,
    leaveRoom: mockLeaveRoom,
  })),
}));

// Mock the logger
jest.mock('../../../../src/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// Import handler after mocks are set up
import { handler } from '../../../../src/websocket/handlers/default.handler';

describe('$default handler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createEvent = (body?: string): APIGatewayProxyWebsocketEventV2 => ({
    requestContext: {
      connectionId: 'test-connection-id',
      routeKey: '$default',
      eventType: 'MESSAGE',
      messageId: 'test-message-id',
      requestId: 'test-request-id',
      extendedRequestId: 'test-extended-request-id',
      requestTime: '01/Jan/2024:00:00:00 +0000',
      requestTimeEpoch: Date.now(),
      messageDirection: 'IN',
      domainName: 'test.execute-api.us-east-1.amazonaws.com',
      stage: 'prod',
      apiId: 'test-api-id',
      connectedAt: Date.now(),
    },
    body,
    isBase64Encoded: false,
  });

  describe('message parsing', () => {
    it('should reject undefined body', async () => {
      const result = await handler(createEvent(undefined));

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toEqual({ error: 'Invalid message format' });
    });

    it('should reject empty body', async () => {
      const result = await handler(createEvent(''));

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toEqual({ error: 'Invalid message format' });
    });

    it('should reject invalid JSON', async () => {
      const result = await handler(createEvent('not json'));

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toEqual({ error: 'Invalid message format' });
    });

    it('should reject message without action', async () => {
      const result = await handler(createEvent(JSON.stringify({ roomId: 'workflow:abc' })));

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toEqual({ error: 'Invalid message format' });
    });
  });

  describe('joinRoom action', () => {
    it('should join room successfully', async () => {
      mockJoinRoom.mockResolvedValueOnce(undefined);

      const result = await handler(
        createEvent(JSON.stringify({ action: 'joinRoom', roomId: 'workflow:abc-123' }))
      );

      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toEqual({
        success: true,
        action: 'joinRoom',
        roomId: 'workflow:abc-123',
      });
      expect(mockJoinRoom).toHaveBeenCalledWith('test-connection-id', 'workflow:abc-123');
    });

    it('should reject joinRoom without roomId', async () => {
      const result = await handler(createEvent(JSON.stringify({ action: 'joinRoom' })));

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toEqual({ error: 'Missing roomId' });
      expect(mockJoinRoom).not.toHaveBeenCalled();
    });

    it('should reject invalid room format (not workflow:)', async () => {
      const result = await handler(
        createEvent(JSON.stringify({ action: 'joinRoom', roomId: 'invalid-room' }))
      );

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toEqual({
        error: 'Invalid room format. Expected: workflow:{workflowId}',
      });
      expect(mockJoinRoom).not.toHaveBeenCalled();
    });

    it('should accept various workflow room formats', async () => {
      mockJoinRoom.mockResolvedValue(undefined);

      const validRoomIds = [
        'workflow:123',
        'workflow:abc-def-ghi',
        'workflow:uuid-with-dashes-123',
      ];

      for (const roomId of validRoomIds) {
        await handler(createEvent(JSON.stringify({ action: 'joinRoom', roomId })));
        expect(mockJoinRoom).toHaveBeenLastCalledWith('test-connection-id', roomId);
      }
    });
  });

  describe('leaveRoom action', () => {
    it('should leave room successfully', async () => {
      mockLeaveRoom.mockResolvedValueOnce(undefined);

      const result = await handler(createEvent(JSON.stringify({ action: 'leaveRoom' })));

      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toEqual({
        success: true,
        action: 'leaveRoom',
      });
      expect(mockLeaveRoom).toHaveBeenCalledWith('test-connection-id');
    });
  });

  describe('unknown action', () => {
    it('should reject unknown actions', async () => {
      const result = await handler(
        createEvent(JSON.stringify({ action: 'unknownAction' }))
      );

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toEqual({ error: 'Unknown action: unknownAction' });
    });

    it('should reject ping action (not implemented)', async () => {
      const result = await handler(createEvent(JSON.stringify({ action: 'ping' })));

      expect(result.statusCode).toBe(400);
      expect(JSON.parse(result.body)).toEqual({ error: 'Unknown action: ping' });
    });
  });
});
