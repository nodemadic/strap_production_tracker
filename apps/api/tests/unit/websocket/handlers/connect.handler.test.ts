/**
 * Unit Tests for $connect Handler
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 */

import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';

// Mock modules before importing handler
jest.mock('jwks-rsa', () => ({
  __esModule: true,
  default: jest.fn().mockReturnValue({
    getSigningKey: jest.fn(),
  }),
}));

jest.mock('jsonwebtoken', () => ({
  verify: jest.fn(),
  decode: jest.fn(),
}));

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
process.env.COGNITO_REGION = 'us-east-1';
process.env.COGNITO_USER_POOL_ID = 'us-east-1_testpool';
process.env.CONNECTIONS_TABLE = 'test-connections';

describe('$connect Handler', () => {
  let handler: typeof import('../../../../src/websocket/handlers/connect.handler').handler;
  let mockConnectionManager: { storeConnection: jest.Mock };
  let mockJwtVerify: jest.Mock;

  const createEvent = (queryStringParameters?: Record<string, string>): APIGatewayProxyWebsocketEventV2 => ({
    requestContext: {
      connectionId: 'test-connection-id',
      routeKey: '$connect',
      eventType: 'CONNECT',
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
    queryStringParameters,
    isBase64Encoded: false,
  } as APIGatewayProxyWebsocketEventV2);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();

    // Setup mock connection manager
    mockConnectionManager = {
      storeConnection: jest.fn().mockResolvedValue(undefined),
    };

    const { getConnectionManager } = require('../../../../src/websocket/connection-manager');
    (getConnectionManager as jest.Mock).mockReturnValue(mockConnectionManager);

    // Setup JWT mock
    mockJwtVerify = require('jsonwebtoken').verify;

    // Import handler after mocks are set up
    handler = require('../../../../src/websocket/handlers/connect.handler').handler;
  });

  describe('successful connection', () => {
    it('should accept connection with valid token', async () => {
      const event = createEvent({ token: 'valid-token' });

      // Mock successful JWT verification
      mockJwtVerify.mockImplementation((_token, _getKey, _options, callback) => {
        callback(null, {
          sub: 'user-123',
          token_use: 'access',
          iat: Date.now(),
          exp: Date.now() + 3600,
        });
      });

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      expect(result.body).toBe('Connected');
      expect(mockConnectionManager.storeConnection).toHaveBeenCalledWith(
        'test-connection-id',
        'user-123'
      );
    });
  });

  describe('connection rejection', () => {
    it('should reject connection without token', async () => {
      const event = createEvent(undefined);

      const result = await handler(event);

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Missing token');
      expect(mockConnectionManager.storeConnection).not.toHaveBeenCalled();
    });

    it('should reject connection with empty token', async () => {
      const event = createEvent({ token: '' });

      const result = await handler(event);

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Missing token');
    });

    it('should reject connection with invalid token', async () => {
      const event = createEvent({ token: 'invalid-token' });

      mockJwtVerify.mockImplementation((_token, _getKey, _options, callback) => {
        callback(new Error('Invalid token'), null);
      });

      const result = await handler(event);

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Unauthorized');
      expect(mockConnectionManager.storeConnection).not.toHaveBeenCalled();
    });

    it('should reject connection with expired token', async () => {
      const event = createEvent({ token: 'expired-token' });

      const expiredError = new Error('Token has expired');
      expiredError.name = 'TokenExpiredError';
      mockJwtVerify.mockImplementation((_token, _getKey, _options, callback) => {
        callback(expiredError, null);
      });

      const result = await handler(event);

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Unauthorized');
    });

    it('should reject connection with wrong token_use', async () => {
      const event = createEvent({ token: 'id-token' });

      mockJwtVerify.mockImplementation((_token, _getKey, _options, callback) => {
        callback(null, {
          sub: 'user-123',
          token_use: 'id', // Should be 'access'
          iat: Date.now(),
          exp: Date.now() + 3600,
        });
      });

      const result = await handler(event);

      expect(result.statusCode).toBe(401);
      expect(result.body).toBe('Unauthorized');
    });
  });
});
