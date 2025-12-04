/**
 * Unit Tests for ConnectionManager
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 */

import { ConnectionManager } from '../../../src/websocket/connection-manager';

// Mock AWS SDK clients
jest.mock('@aws-sdk/lib-dynamodb', () => ({
  DynamoDBDocumentClient: {
    from: jest.fn().mockReturnValue({
      send: jest.fn(),
    }),
  },
  PutCommand: jest.fn().mockImplementation((params) => ({ ...params, _type: 'Put' })),
  DeleteCommand: jest.fn().mockImplementation((params) => ({ ...params, _type: 'Delete' })),
  UpdateCommand: jest.fn().mockImplementation((params) => ({ ...params, _type: 'Update' })),
  QueryCommand: jest.fn().mockImplementation((params) => ({ ...params, _type: 'Query' })),
  GetCommand: jest.fn().mockImplementation((params) => ({ ...params, _type: 'Get' })),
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

jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('ConnectionManager', () => {
  let connectionManager: ConnectionManager;
  let mockDocClient: { send: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
    mockDocClient = { send: jest.fn() };
    DynamoDBDocumentClient.from.mockReturnValue(mockDocClient);

    connectionManager = new ConnectionManager({
      tableName: 'test-connections',
      region: 'us-east-1',
    });
  });

  describe('storeConnection', () => {
    it('should store a connection with correct attributes', async () => {
      mockDocClient.send.mockResolvedValueOnce({});

      await connectionManager.storeConnection('conn-123', 'user-456');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);

      const sentCommand = mockDocClient.send.mock.calls[0][0];
      expect(sentCommand.TableName).toBe('test-connections');
      expect(sentCommand.Item.connectionId).toBe('conn-123');
      expect(sentCommand.Item.userId).toBe('user-456');
      expect(sentCommand.Item.connectedAt).toBeDefined();
      expect(sentCommand.Item.ttl).toBeDefined();
    });

    it('should throw error if DynamoDB fails', async () => {
      mockDocClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      await expect(
        connectionManager.storeConnection('conn-123', 'user-456')
      ).rejects.toThrow('DynamoDB error');
    });
  });

  describe('removeConnection', () => {
    it('should delete connection from DynamoDB', async () => {
      mockDocClient.send.mockResolvedValueOnce({});

      await connectionManager.removeConnection('conn-123');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);

      const sentCommand = mockDocClient.send.mock.calls[0][0];
      expect(sentCommand.TableName).toBe('test-connections');
      expect(sentCommand.Key.connectionId).toBe('conn-123');
    });

    it('should not throw on error (graceful cleanup)', async () => {
      mockDocClient.send.mockRejectedValueOnce(new Error('DynamoDB error'));

      // Should not throw
      await connectionManager.removeConnection('conn-123');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);
    });
  });

  describe('joinRoom', () => {
    it('should update connection with roomId', async () => {
      mockDocClient.send.mockResolvedValueOnce({});

      await connectionManager.joinRoom('conn-123', 'workflow:test-workflow');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);

      const sentCommand = mockDocClient.send.mock.calls[0][0];
      expect(sentCommand.TableName).toBe('test-connections');
      expect(sentCommand.Key.connectionId).toBe('conn-123');
      expect(sentCommand.UpdateExpression).toBe('SET roomId = :roomId');
      expect(sentCommand.ExpressionAttributeValues[':roomId']).toBe('workflow:test-workflow');
    });

    it('should handle connection not found gracefully', async () => {
      const { ConditionalCheckFailedException } = require('@aws-sdk/client-dynamodb');
      mockDocClient.send.mockRejectedValueOnce(new ConditionalCheckFailedException());

      // Should not throw
      await connectionManager.joinRoom('nonexistent', 'workflow:test');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);
    });
  });

  describe('leaveRoom', () => {
    it('should remove roomId from connection', async () => {
      mockDocClient.send.mockResolvedValueOnce({});

      await connectionManager.leaveRoom('conn-123');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);

      const sentCommand = mockDocClient.send.mock.calls[0][0];
      expect(sentCommand.TableName).toBe('test-connections');
      expect(sentCommand.Key.connectionId).toBe('conn-123');
      expect(sentCommand.UpdateExpression).toBe('REMOVE roomId');
    });

    it('should handle connection not found gracefully', async () => {
      const { ConditionalCheckFailedException } = require('@aws-sdk/client-dynamodb');
      mockDocClient.send.mockRejectedValueOnce(new ConditionalCheckFailedException());

      // Should not throw
      await connectionManager.leaveRoom('nonexistent');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);
    });
  });

  describe('getConnectionsInRoom', () => {
    it('should query byRoom GSI and return connection IDs', async () => {
      mockDocClient.send.mockResolvedValueOnce({
        Items: [
          { connectionId: 'conn-1' },
          { connectionId: 'conn-2' },
          { connectionId: 'conn-3' },
        ],
      });

      const connectionIds = await connectionManager.getConnectionsInRoom('workflow:test');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);

      const sentCommand = mockDocClient.send.mock.calls[0][0];
      expect(sentCommand.TableName).toBe('test-connections');
      expect(sentCommand.IndexName).toBe('byRoom');
      expect(sentCommand.KeyConditionExpression).toBe('roomId = :roomId');

      expect(connectionIds).toEqual(['conn-1', 'conn-2', 'conn-3']);
    });

    it('should handle pagination', async () => {
      mockDocClient.send
        .mockResolvedValueOnce({
          Items: [{ connectionId: 'conn-1' }],
          LastEvaluatedKey: { connectionId: 'conn-1' },
        })
        .mockResolvedValueOnce({
          Items: [{ connectionId: 'conn-2' }],
        });

      const connectionIds = await connectionManager.getConnectionsInRoom('workflow:test');

      expect(mockDocClient.send).toHaveBeenCalledTimes(2);
      expect(connectionIds).toEqual(['conn-1', 'conn-2']);
    });

    it('should return empty array for empty room', async () => {
      mockDocClient.send.mockResolvedValueOnce({
        Items: [],
      });

      const connectionIds = await connectionManager.getConnectionsInRoom('workflow:empty');

      expect(connectionIds).toEqual([]);
    });
  });

  describe('getUserConnections', () => {
    it('should query byUser GSI and return connection IDs', async () => {
      mockDocClient.send.mockResolvedValueOnce({
        Items: [
          { connectionId: 'conn-1' },
          { connectionId: 'conn-2' },
        ],
      });

      const connectionIds = await connectionManager.getUserConnections('user-123');

      expect(mockDocClient.send).toHaveBeenCalledTimes(1);

      const sentCommand = mockDocClient.send.mock.calls[0][0];
      expect(sentCommand.TableName).toBe('test-connections');
      expect(sentCommand.IndexName).toBe('byUser');
      expect(sentCommand.KeyConditionExpression).toBe('userId = :userId');

      expect(connectionIds).toEqual(['conn-1', 'conn-2']);
    });

    it('should return empty array for user with no connections', async () => {
      mockDocClient.send.mockResolvedValueOnce({
        Items: [],
      });

      const connectionIds = await connectionManager.getUserConnections('offline-user');

      expect(connectionIds).toEqual([]);
    });
  });

  describe('getConnection', () => {
    it('should return connection record', async () => {
      const connectionRecord = {
        connectionId: 'conn-123',
        userId: 'user-456',
        roomId: 'workflow:test',
        connectedAt: Date.now(),
        ttl: Math.floor(Date.now() / 1000) + 86400,
      };

      mockDocClient.send.mockResolvedValueOnce({
        Item: connectionRecord,
      });

      const result = await connectionManager.getConnection('conn-123');

      expect(result).toEqual(connectionRecord);
    });

    it('should return null for non-existent connection', async () => {
      mockDocClient.send.mockResolvedValueOnce({});

      const result = await connectionManager.getConnection('nonexistent');

      expect(result).toBeNull();
    });
  });
});
