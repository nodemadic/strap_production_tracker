/**
 * Unit Tests for ApiGatewayBroadcaster
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 */

import { ApiGatewayBroadcaster } from '../../../src/websocket/api-gateway-broadcaster';

// Mock AWS SDK clients
jest.mock('@aws-sdk/client-apigatewaymanagementapi', () => ({
  ApiGatewayManagementApiClient: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
  })),
  PostToConnectionCommand: jest.fn().mockImplementation((params) => params),
  GoneException: class GoneException extends Error {
    constructor() {
      super('Connection is gone');
      this.name = 'GoneException';
    }
  },
}));

jest.mock('@aws-sdk/lib-dynamodb', () => ({
  DynamoDBDocumentClient: {
    from: jest.fn().mockReturnValue({
      send: jest.fn(),
    }),
  },
  QueryCommand: jest.fn().mockImplementation((params) => params),
  DeleteCommand: jest.fn().mockImplementation((params) => params),
}));

jest.mock('@aws-sdk/client-dynamodb', () => ({
  DynamoDBClient: jest.fn().mockImplementation(() => ({})),
}));

jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('ApiGatewayBroadcaster', () => {
  let broadcaster: ApiGatewayBroadcaster;
  let mockApiGatewayClient: { send: jest.Mock };
  let mockDynamoClient: { send: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    // Get the mock clients
    const { ApiGatewayManagementApiClient } = require('@aws-sdk/client-apigatewaymanagementapi');
    const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');

    mockApiGatewayClient = { send: jest.fn() };
    mockDynamoClient = { send: jest.fn() };

    ApiGatewayManagementApiClient.mockImplementation(() => mockApiGatewayClient);
    DynamoDBDocumentClient.from.mockReturnValue(mockDynamoClient);

    broadcaster = new ApiGatewayBroadcaster({
      endpoint: 'https://test.execute-api.us-east-1.amazonaws.com/prod',
      tableName: 'test-connections',
      region: 'us-east-1',
    });
  });

  describe('constructor', () => {
    it('should create broadcaster with valid config', () => {
      expect(broadcaster).toBeInstanceOf(ApiGatewayBroadcaster);
      expect(broadcaster.isConnected()).toBe(true);
    });

    it('should report not connected when endpoint is missing', () => {
      const incompletebroadcaster = new ApiGatewayBroadcaster({
        endpoint: '',
        tableName: 'test-connections',
      });
      expect(incompletebroadcaster.isConnected()).toBe(false);
    });

    it('should report not connected when tableName is missing', () => {
      const incompletebroadcaster = new ApiGatewayBroadcaster({
        endpoint: 'https://test.execute-api.us-east-1.amazonaws.com/prod',
        tableName: '',
      });
      expect(incompletebroadcaster.isConnected()).toBe(false);
    });
  });

  describe('isConnected', () => {
    it('should return true when properly configured', () => {
      expect(broadcaster.isConnected()).toBe(true);
    });
  });

  describe('broadcastToRoom', () => {
    it('should query DynamoDB for connections and post to each', async () => {
      // Mock DynamoDB response with connections
      mockDynamoClient.send.mockResolvedValueOnce({
        Items: [
          { connectionId: 'conn-1' },
          { connectionId: 'conn-2' },
        ],
      });

      // Mock successful API Gateway sends
      mockApiGatewayClient.send.mockResolvedValue({});

      await broadcaster.broadcastToRoom('workflow:test-123', 'strap.moved', { strapUid: 'S001' });

      // Should have queried DynamoDB
      expect(mockDynamoClient.send).toHaveBeenCalledTimes(1);

      // Should have sent to both connections
      expect(mockApiGatewayClient.send).toHaveBeenCalledTimes(2);
    });

    it('should handle empty room gracefully', async () => {
      mockDynamoClient.send.mockResolvedValueOnce({
        Items: [],
      });

      await broadcaster.broadcastToRoom('workflow:empty', 'strap.moved', { strapUid: 'S001' });

      // Should have queried DynamoDB
      expect(mockDynamoClient.send).toHaveBeenCalledTimes(1);

      // Should not have sent any messages
      expect(mockApiGatewayClient.send).not.toHaveBeenCalled();
    });

    it('should handle 410 Gone by removing stale connection', async () => {
      const { GoneException } = require('@aws-sdk/client-apigatewaymanagementapi');

      // Mock connections
      mockDynamoClient.send
        .mockResolvedValueOnce({
          Items: [{ connectionId: 'stale-conn' }],
        })
        .mockResolvedValueOnce({}); // For delete operation

      // Mock 410 Gone response
      mockApiGatewayClient.send.mockRejectedValue(new GoneException());

      await broadcaster.broadcastToRoom('workflow:test', 'strap.moved', { strapUid: 'S001' });

      // Should have tried to send
      expect(mockApiGatewayClient.send).toHaveBeenCalledTimes(1);

      // Should have attempted to remove stale connection
      expect(mockDynamoClient.send).toHaveBeenCalledTimes(2);
    });

    it('should skip broadcast when not configured', async () => {
      const unconfiguredBroadcaster = new ApiGatewayBroadcaster({
        endpoint: '',
        tableName: '',
      });

      await unconfiguredBroadcaster.broadcastToRoom('workflow:test', 'strap.moved', {});

      expect(mockDynamoClient.send).not.toHaveBeenCalled();
      expect(mockApiGatewayClient.send).not.toHaveBeenCalled();
    });
  });

  describe('broadcastToUser', () => {
    it('should query DynamoDB for user connections and post to each', async () => {
      // Mock DynamoDB response with user connections
      mockDynamoClient.send.mockResolvedValueOnce({
        Items: [
          { connectionId: 'user-conn-1' },
          { connectionId: 'user-conn-2' },
        ],
      });

      // Mock successful API Gateway sends
      mockApiGatewayClient.send.mockResolvedValue({});

      await broadcaster.broadcastToUser('user-123', 'notification', { message: 'Hello' });

      // Should have queried DynamoDB for user connections
      expect(mockDynamoClient.send).toHaveBeenCalledTimes(1);

      // Should have sent to both user connections
      expect(mockApiGatewayClient.send).toHaveBeenCalledTimes(2);
    });

    it('should handle user with no connections gracefully', async () => {
      mockDynamoClient.send.mockResolvedValueOnce({
        Items: [],
      });

      await broadcaster.broadcastToUser('offline-user', 'notification', { message: 'Hello' });

      expect(mockDynamoClient.send).toHaveBeenCalledTimes(1);
      expect(mockApiGatewayClient.send).not.toHaveBeenCalled();
    });
  });

  describe('batch processing', () => {
    it('should handle large number of connections in batches', async () => {
      // Create 60 connections (more than batch size of 25)
      const connections = Array.from({ length: 60 }, (_, i) => ({
        connectionId: `conn-${i}`,
      }));

      mockDynamoClient.send.mockResolvedValueOnce({
        Items: connections,
      });

      mockApiGatewayClient.send.mockResolvedValue({});

      await broadcaster.broadcastToRoom('workflow:large', 'strap.moved', { strapUid: 'S001' });

      // Should have sent to all 60 connections
      expect(mockApiGatewayClient.send).toHaveBeenCalledTimes(60);
    });
  });
});
