/**
 * Unit Tests for $disconnect Lambda Handler
 * Story 6.5.4: WebSocket Stack (API Gateway + DynamoDB)
 */

import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';

// Mock the connection manager
const mockRemoveConnection = jest.fn();
jest.mock('../../../../src/websocket/connection-manager', () => ({
  getConnectionManager: jest.fn(() => ({
    removeConnection: mockRemoveConnection,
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
import { handler } from '../../../../src/websocket/handlers/disconnect.handler';

describe('$disconnect handler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const createEvent = (): APIGatewayProxyWebsocketEventV2 => ({
    requestContext: {
      connectionId: 'test-connection-id',
      routeKey: '$disconnect',
      eventType: 'DISCONNECT',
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
    isBase64Encoded: false,
  });

  it('should remove connection from DynamoDB', async () => {
    mockRemoveConnection.mockResolvedValueOnce(undefined);

    const result = await handler(createEvent());

    expect(result.statusCode).toBe(200);
    expect(result.body).toBe('Disconnected');
    expect(mockRemoveConnection).toHaveBeenCalledWith('test-connection-id');
  });

  it('should return 200 even on DynamoDB errors (graceful cleanup)', async () => {
    mockRemoveConnection.mockRejectedValueOnce(new Error('DynamoDB error'));

    const result = await handler(createEvent());

    expect(result.statusCode).toBe(200);
    expect(result.body).toBe('Disconnected');
  });

  it('should use correct connection ID from event', async () => {
    mockRemoveConnection.mockResolvedValueOnce(undefined);

    const event = createEvent();
    (event.requestContext as any).connectionId = 'specific-conn-id';

    await handler(event);

    expect(mockRemoveConnection).toHaveBeenCalledWith('specific-conn-id');
  });
});
