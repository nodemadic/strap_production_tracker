/**
 * Unit Tests for $connect Lambda Handler
 * Story 6.5.4: WebSocket Stack (API Gateway + DynamoDB)
 */

import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';

// Mock the connection manager
const mockStoreConnection = jest.fn();
jest.mock('../../../../src/websocket/connection-manager', () => ({
  getConnectionManager: jest.fn(() => ({
    storeConnection: mockStoreConnection,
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

// Mock jwks-rsa
jest.mock('jwks-rsa', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    getSigningKey: jest.fn((kid, callback) => {
      callback(null, { getPublicKey: () => 'mock-public-key' });
    }),
  })),
}));

// Mock jsonwebtoken
const mockVerify = jest.fn();
const mockDecode = jest.fn();
jest.mock('jsonwebtoken', () => ({
  verify: (...args: unknown[]) => mockVerify(...args),
  decode: (...args: unknown[]) => mockDecode(...args),
}));

interface WebSocketConnectEvent extends APIGatewayProxyWebsocketEventV2 {
  queryStringParameters?: Record<string, string | undefined>;
}

describe('$connect handler', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      AUTH_PROVIDER: 'none',
      COGNITO_REGION: 'us-east-1',
      COGNITO_USER_POOL_ID: 'test-pool-id',
      CONNECTIONS_TABLE: 'test-connections-table',
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  const createEvent = (token?: string): WebSocketConnectEvent => ({
    requestContext: {
      connectionId: 'test-connection-id',
      routeKey: '$connect',
      eventType: 'CONNECT',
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
    queryStringParameters: token ? { token } : undefined,
    isBase64Encoded: false,
  });

  describe('with AUTH_PROVIDER=none (dev mode)', () => {
    beforeEach(() => {
      process.env.AUTH_PROVIDER = 'none';
    });

    it('should allow anonymous connection when no token provided', async () => {
      mockStoreConnection.mockResolvedValueOnce(undefined);

      // Re-require handler after setting env
      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect.handler');

      const result = await handler(createEvent());

      expect(result.statusCode).toBe(200);
      expect(result.body).toBe('Connected');
      expect(mockStoreConnection).toHaveBeenCalledWith('test-connection-id', 'anonymous');
    });

    it('should decode token without verification in dev mode', async () => {
      mockDecode.mockReturnValueOnce({ sub: 'user-123' });
      mockStoreConnection.mockResolvedValueOnce(undefined);

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect.handler');

      const result = await handler(createEvent('mock-jwt-token'));

      expect(result.statusCode).toBe(200);
      expect(mockStoreConnection).toHaveBeenCalledWith('test-connection-id', 'user-123');
    });

    it('should use anonymous when token decode fails', async () => {
      mockDecode.mockImplementationOnce(() => {
        throw new Error('Invalid token');
      });
      mockStoreConnection.mockResolvedValueOnce(undefined);

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect.handler');

      const result = await handler(createEvent('invalid-token'));

      expect(result.statusCode).toBe(200);
      expect(mockStoreConnection).toHaveBeenCalledWith('test-connection-id', 'anonymous');
    });
  });

  describe('with AUTH_PROVIDER=cognito (prod mode)', () => {
    beforeEach(() => {
      process.env.AUTH_PROVIDER = 'cognito';
    });

    it('should reject connection without token', async () => {
      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect.handler');

      const result = await handler(createEvent());

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Missing token');
      expect(mockStoreConnection).not.toHaveBeenCalled();
    });

    it('should verify token with Cognito JWKS', async () => {
      mockVerify.mockImplementationOnce((token, getKey, options, callback) => {
        callback(null, { sub: 'user-123', token_use: 'access' });
      });
      mockStoreConnection.mockResolvedValueOnce(undefined);

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect.handler');

      const result = await handler(createEvent('valid-cognito-token'));

      expect(result.statusCode).toBe(200);
      expect(mockStoreConnection).toHaveBeenCalledWith('test-connection-id', 'user-123');
    });

    it('should reject invalid token', async () => {
      mockVerify.mockImplementationOnce((token, getKey, options, callback) => {
        callback(new Error('Invalid token'));
      });

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect.handler');

      const result = await handler(createEvent('invalid-token'));

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Unauthorized');
      expect(mockStoreConnection).not.toHaveBeenCalled();
    });

    it('should reject token with wrong token_use', async () => {
      mockVerify.mockImplementationOnce((token, getKey, options, callback) => {
        callback(null, { sub: 'user-123', token_use: 'id' }); // Wrong token_use
      });

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect.handler');

      const result = await handler(createEvent('id-token'));

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Unauthorized');
    });
  });

  describe('error handling', () => {
    it('should handle DynamoDB errors', async () => {
      mockStoreConnection.mockRejectedValueOnce(new Error('DynamoDB error'));

      jest.resetModules();
      process.env.AUTH_PROVIDER = 'none';
      const { handler } = require('../../../../src/websocket/handlers/connect.handler');

      const result = await handler(createEvent());

      expect(result.statusCode).toBe(500);
      expect(result.body).toBe('Internal error');
    });
  });
});
