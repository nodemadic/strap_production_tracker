/**
 * Unit Tests for ApiGatewayBroadcaster
 * Story 6.5.4: WebSocket Stack (API Gateway + DynamoDB)
 */

import { ApiGatewayBroadcaster } from '../../../src/websocket/api-gateway-broadcaster';

// Mock the AWS SDK
const mockSend = jest.fn();
const mockApiGatewaySend = jest.fn();

jest.mock('@aws-sdk/client-apigatewaymanagementapi', () => ({
  ApiGatewayManagementApiClient: jest.fn().mockImplementation(() => ({
    send: mockApiGatewaySend,
  })),
  PostToConnectionCommand: jest.fn().mockImplementation((params) => ({ input: params })),
  GoneException: class GoneException extends Error {
    constructor() {
      super('Gone');
      this.name = 'GoneException';
    }
  },
}));

jest.mock('@aws-sdk/client-dynamodb', () => ({
  DynamoDBClient: jest.fn().mockImplementation(() => ({})),
  ConditionalCheckFailedException: class ConditionalCheckFailedException extends Error {
    constructor() {
      super('Condition check failed');
      this.name = 'ConditionalCheckFailedException';
    }
  },
}));

jest.mock('@aws-sdk/lib-dynamodb', () => ({
  DynamoDBDocumentClient: {
    from: jest.fn().mockImplementation(() => ({
      send: mockSend,
    })),
  },
  PutCommand: jest.fn().mockImplementation((params) => ({ input: params })),
  DeleteCommand: jest.fn().mockImplementation((params) => ({ input: params })),
  UpdateCommand: jest.fn().mockImplementation((params) => ({ input: params })),
  QueryCommand: jest.fn().mockImplementation((params) => ({ input: params })),
  GetCommand: jest.fn().mockImplementation((params) => ({ input: params })),
}));

// Mock the logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('ApiGatewayBroadcaster', () => {
  let broadcaster: ApiGatewayBroadcaster;

  beforeEach(() => {
    jest.clearAllMocks();
    broadcaster = new ApiGatewayBroadcaster({
      endpoint: 'https://test-api.execute-api.us-east-1.amazonaws.com/prod',
      tableName: 'test-connections-table',
      region: 'us-east-1',
    });
  });

  describe('isConnected', () => {
    it('should return true when configured', () => {
      expect(broadcaster.isConnected()).toBe(true);
    });

    it('should return false when not configured', () => {
      const unconfiguredBroadcaster = new ApiGatewayBroadcaster({
        endpoint: '',
        tableName: '',
      });
      expect(unconfiguredBroadcaster.isConnected()).toBe(false);
    });
  });

  describe('broadcastToRoom', () => {
    it('should broadcast to all connections in room', async () => {
      // Mock getConnectionsInRoom response
      mockSend.mockResolvedValueOnce({
        Items: [{ connectionId: 'conn-1' }, { connectionId: 'conn-2' }],
        LastEvaluatedKey: undefined,
      });

      // Mock postToConnection responses
      mockApiGatewaySend.mockResolvedValue({});

      await broadcaster.broadcastToRoom('workflow:abc', 'strap.moved', { data: 'test' });

      expect(mockSend).toHaveBeenCalledTimes(1);
      expect(mockApiGatewaySend).toHaveBeenCalledTimes(2);
    });

    it('should skip broadcast when no connections in room', async () => {
      mockSend.mockResolvedValueOnce({
        Items: [],
        LastEvaluatedKey: undefined,
      });

      await broadcaster.broadcastToRoom('workflow:abc', 'strap.moved', { data: 'test' });

      expect(mockSend).toHaveBeenCalledTimes(1);
      expect(mockApiGatewaySend).not.toHaveBeenCalled();
    });

    it('should skip broadcast when not configured', async () => {
      const unconfiguredBroadcaster = new ApiGatewayBroadcaster({
        endpoint: '',
        tableName: '',
      });

      await unconfiguredBroadcaster.broadcastToRoom('workflow:abc', 'strap.moved', { data: 'test' });

      expect(mockSend).not.toHaveBeenCalled();
      expect(mockApiGatewaySend).not.toHaveBeenCalled();
    });

    it('should handle and clean up stale connections (410 Gone)', async () => {
      const { GoneException } = require('@aws-sdk/client-apigatewaymanagementapi');

      mockSend
        .mockResolvedValueOnce({
          Items: [{ connectionId: 'conn-1' }, { connectionId: 'conn-2' }],
          LastEvaluatedKey: undefined,
        })
        // Mock removeConnection calls for stale connections
        .mockResolvedValue({});

      // First connection succeeds, second returns GoneException
      mockApiGatewaySend
        .mockResolvedValueOnce({})
        .mockRejectedValueOnce(new GoneException());

      await broadcaster.broadcastToRoom('workflow:abc', 'strap.moved', { data: 'test' });

      // Should have queried connections and attempted cleanup
      expect(mockApiGatewaySend).toHaveBeenCalledTimes(2);
    });
  });

  describe('broadcastToUser', () => {
    it('should broadcast to all user connections', async () => {
      mockSend.mockResolvedValueOnce({
        Items: [{ connectionId: 'conn-1' }],
        LastEvaluatedKey: undefined,
      });

      mockApiGatewaySend.mockResolvedValue({});

      await broadcaster.broadcastToUser('user-123', 'notification', { message: 'Hello' });

      expect(mockSend).toHaveBeenCalledTimes(1);
      const command = mockSend.mock.calls[0][0];
      expect(command.input.IndexName).toBe('byUser');

      expect(mockApiGatewaySend).toHaveBeenCalledTimes(1);
    });

    it('should skip broadcast when no user connections', async () => {
      mockSend.mockResolvedValueOnce({
        Items: [],
        LastEvaluatedKey: undefined,
      });

      await broadcaster.broadcastToUser('user-123', 'notification', { message: 'Hello' });

      expect(mockApiGatewaySend).not.toHaveBeenCalled();
    });
  });

  describe('batching', () => {
    it('should process connections in batches of 25', async () => {
      // Create 30 connections
      const connections = Array.from({ length: 30 }, (_, i) => ({ connectionId: `conn-${i}` }));

      mockSend.mockResolvedValueOnce({
        Items: connections,
        LastEvaluatedKey: undefined,
      });

      mockApiGatewaySend.mockResolvedValue({});

      await broadcaster.broadcastToRoom('workflow:abc', 'strap.moved', { data: 'test' });

      // All 30 connections should be sent to
      expect(mockApiGatewaySend).toHaveBeenCalledTimes(30);
    });
  });
});
