/**
 * Unit Tests for ConnectionManager
 * Story 6.5.4: WebSocket Stack (API Gateway + DynamoDB)
 */

import { ConnectionManager, getConnectionManager } from '../../../src/websocket/connection-manager';

// Mock the AWS SDK
const mockSend = jest.fn();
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

describe('ConnectionManager', () => {
  let connectionManager: ConnectionManager;

  beforeEach(() => {
    jest.clearAllMocks();
    connectionManager = new ConnectionManager({
      tableName: 'test-connections-table',
      region: 'us-east-1',
      ttlHours: 24,
    });
  });

  describe('storeConnection', () => {
    it('should store a connection with userId', async () => {
      mockSend.mockResolvedValueOnce({});

      await connectionManager.storeConnection('conn-123', 'user-456');

      expect(mockSend).toHaveBeenCalledTimes(1);
      const command = mockSend.mock.calls[0][0];
      expect(command.input.TableName).toBe('test-connections-table');
      expect(command.input.Item.connectionId).toBe('conn-123');
      expect(command.input.Item.userId).toBe('user-456');
      expect(command.input.Item.roomId).toBe('__lobby__');
      expect(command.input.Item.connectedAt).toBeDefined();
      expect(command.input.Item.ttl).toBeDefined();
    });

    it('should throw error on DynamoDB failure', async () => {
      mockSend.mockRejectedValueOnce(new Error('DynamoDB error'));

      await expect(
        connectionManager.storeConnection('conn-123', 'user-456')
      ).rejects.toThrow('DynamoDB error');
    });
  });

  describe('removeConnection', () => {
    it('should delete connection from DynamoDB', async () => {
      mockSend.mockResolvedValueOnce({});

      await connectionManager.removeConnection('conn-123');

      expect(mockSend).toHaveBeenCalledTimes(1);
      const command = mockSend.mock.calls[0][0];
      expect(command.input.TableName).toBe('test-connections-table');
      expect(command.input.Key.connectionId).toBe('conn-123');
    });

    it('should not throw on DynamoDB failure (graceful cleanup)', async () => {
      mockSend.mockRejectedValueOnce(new Error('DynamoDB error'));

      // Should not throw
      await expect(connectionManager.removeConnection('conn-123')).resolves.toBeUndefined();
    });
  });

  describe('joinRoom', () => {
    it('should update connection roomId', async () => {
      mockSend.mockResolvedValueOnce({});

      await connectionManager.joinRoom('conn-123', 'workflow:abc');

      expect(mockSend).toHaveBeenCalledTimes(1);
      const command = mockSend.mock.calls[0][0];
      expect(command.input.TableName).toBe('test-connections-table');
      expect(command.input.Key.connectionId).toBe('conn-123');
      expect(command.input.UpdateExpression).toBe('SET roomId = :roomId');
      expect(command.input.ExpressionAttributeValues[':roomId']).toBe('workflow:abc');
    });

    it('should handle ConditionalCheckFailedException gracefully', async () => {
      const { ConditionalCheckFailedException } = require('@aws-sdk/client-dynamodb');
      mockSend.mockRejectedValueOnce(new ConditionalCheckFailedException());

      // Should not throw
      await expect(connectionManager.joinRoom('conn-123', 'workflow:abc')).resolves.toBeUndefined();
    });

    it('should throw on other DynamoDB errors', async () => {
      mockSend.mockRejectedValueOnce(new Error('DynamoDB error'));

      await expect(connectionManager.joinRoom('conn-123', 'workflow:abc')).rejects.toThrow(
        'DynamoDB error'
      );
    });
  });

  describe('leaveRoom', () => {
    it('should set roomId back to lobby', async () => {
      mockSend.mockResolvedValueOnce({});

      await connectionManager.leaveRoom('conn-123');

      expect(mockSend).toHaveBeenCalledTimes(1);
      const command = mockSend.mock.calls[0][0];
      expect(command.input.UpdateExpression).toBe('SET roomId = :lobby');
      expect(command.input.ExpressionAttributeValues[':lobby']).toBe('__lobby__');
    });
  });

  describe('getConnectionsInRoom', () => {
    it('should return connection IDs from room query', async () => {
      mockSend.mockResolvedValueOnce({
        Items: [{ connectionId: 'conn-1' }, { connectionId: 'conn-2' }],
        LastEvaluatedKey: undefined,
      });

      const result = await connectionManager.getConnectionsInRoom('workflow:abc');

      expect(result).toEqual(['conn-1', 'conn-2']);
      expect(mockSend).toHaveBeenCalledTimes(1);
      const command = mockSend.mock.calls[0][0];
      expect(command.input.IndexName).toBe('byRoom');
      expect(command.input.ExpressionAttributeValues[':roomId']).toBe('workflow:abc');
    });

    it('should handle pagination', async () => {
      mockSend
        .mockResolvedValueOnce({
          Items: [{ connectionId: 'conn-1' }],
          LastEvaluatedKey: { connectionId: 'conn-1' },
        })
        .mockResolvedValueOnce({
          Items: [{ connectionId: 'conn-2' }],
          LastEvaluatedKey: undefined,
        });

      const result = await connectionManager.getConnectionsInRoom('workflow:abc');

      expect(result).toEqual(['conn-1', 'conn-2']);
      expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('should return empty array when no connections found', async () => {
      mockSend.mockResolvedValueOnce({
        Items: [],
        LastEvaluatedKey: undefined,
      });

      const result = await connectionManager.getConnectionsInRoom('workflow:abc');

      expect(result).toEqual([]);
    });
  });

  describe('getUserConnections', () => {
    it('should return connection IDs for user', async () => {
      mockSend.mockResolvedValueOnce({
        Items: [{ connectionId: 'conn-1' }, { connectionId: 'conn-2' }],
        LastEvaluatedKey: undefined,
      });

      const result = await connectionManager.getUserConnections('user-123');

      expect(result).toEqual(['conn-1', 'conn-2']);
      const command = mockSend.mock.calls[0][0];
      expect(command.input.IndexName).toBe('byUser');
      expect(command.input.ExpressionAttributeValues[':userId']).toBe('user-123');
    });
  });

  describe('getConnection', () => {
    it('should return connection record', async () => {
      const mockConnection = {
        connectionId: 'conn-123',
        userId: 'user-456',
        roomId: 'workflow:abc',
        connectedAt: Date.now(),
        ttl: Math.floor(Date.now() / 1000) + 86400,
      };

      mockSend.mockResolvedValueOnce({ Item: mockConnection });

      const result = await connectionManager.getConnection('conn-123');

      expect(result).toEqual(mockConnection);
    });

    it('should return null when connection not found', async () => {
      mockSend.mockResolvedValueOnce({ Item: undefined });

      const result = await connectionManager.getConnection('conn-123');

      expect(result).toBeNull();
    });
  });
});

describe('getConnectionManager singleton', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should throw error when CONNECTIONS_TABLE is not set', () => {
    delete process.env.CONNECTIONS_TABLE;

    // Re-require to reset singleton
    jest.isolateModules(() => {
      const { getConnectionManager: freshGetConnectionManager } = require('../../../src/websocket/connection-manager');
      expect(() => freshGetConnectionManager()).toThrow(
        'CONNECTIONS_TABLE environment variable is required'
      );
    });
  });
});
