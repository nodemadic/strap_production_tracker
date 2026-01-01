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
jest.mock('jsonwebtoken', () => ({
  verify: (...args: unknown[]) => mockVerify(...args),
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
      AUTH_PROVIDER: 'mock',
      JWT_SECRET: 'test-secret',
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

  describe('token required behavior', () => {
    it('should reject connection without token', async () => {
      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect');

      const result = await handler(createEvent());

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Missing token');
      expect(mockStoreConnection).not.toHaveBeenCalled();
    });
  });

  describe('with AUTH_PROVIDER=mock', () => {
    beforeEach(() => {
      process.env.AUTH_PROVIDER = 'mock';
    });

    it('should verify token with mock JWT and store connection', async () => {
      mockVerify.mockImplementationOnce((token, secret, options, callback) => {
        callback(null, { userId: 'user-123', email: 'test@example.com', role: 'admin' });
      });
      mockStoreConnection.mockResolvedValueOnce(undefined);

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect');

      const result = await handler(createEvent('valid-mock-token'));

      expect(result.statusCode).toBe(200);
      expect(result.body).toBe('Connected');
      expect(mockStoreConnection).toHaveBeenCalledWith('test-connection-id', 'user-123');
    });

    it('should reject invalid token', async () => {
      mockVerify.mockImplementationOnce((token, secret, options, callback) => {
        callback(new Error('Invalid token'));
      });

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect');

      const result = await handler(createEvent('invalid-token'));

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Unauthorized');
      expect(mockStoreConnection).not.toHaveBeenCalled();
    });
  });

  describe('with AUTH_PROVIDER=cognito', () => {
    beforeEach(() => {
      process.env.AUTH_PROVIDER = 'cognito';
    });

    it('should verify token with Cognito JWKS', async () => {
      mockVerify.mockImplementationOnce((token, getKey, options, callback) => {
        callback(null, { sub: 'user-123', token_use: 'access' });
      });
      mockStoreConnection.mockResolvedValueOnce(undefined);

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect');

      const result = await handler(createEvent('valid-cognito-token'));

      expect(result.statusCode).toBe(200);
      expect(mockStoreConnection).toHaveBeenCalledWith('test-connection-id', 'user-123');
    });

    it('should reject invalid Cognito token', async () => {
      mockVerify.mockImplementationOnce((token, getKey, options, callback) => {
        callback(new Error('Invalid token'));
      });

      jest.resetModules();
      const { handler } = require('../../../../src/websocket/handlers/connect');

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
      const { handler } = require('../../../../src/websocket/handlers/connect');

      const result = await handler(createEvent('id-token'));

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Unauthorized');
    });
  });

  describe('error handling', () => {
    it('should return 401 on DynamoDB errors during connection storage', async () => {
      // Handler catches all errors and returns 401, not 500
      // This is by design to not leak internal error info
      mockVerify.mockImplementationOnce((token, secret, options, callback) => {
        callback(null, { userId: 'user-123', email: 'test@example.com', role: 'admin' });
      });
      mockStoreConnection.mockRejectedValueOnce(new Error('DynamoDB error'));

      jest.resetModules();
      process.env.AUTH_PROVIDER = 'mock';
      const { handler } = require('../../../../src/websocket/handlers/connect');

      const result = await handler(createEvent('valid-token'));

      // Handler catches storage errors as 401 to avoid leaking info
      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Unauthorized');
    });
  });
});
