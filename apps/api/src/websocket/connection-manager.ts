/**
 * WebSocket Connection Manager
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 *
 * Manages WebSocket connections in DynamoDB for API Gateway WebSocket API.
 * Design: One room per connection - roomId is stored as an attribute on the connection record.
 */

import {
  DynamoDBClient,
  ConditionalCheckFailedException,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  DeleteCommand,
  UpdateCommand,
  QueryCommand,
  GetCommand,
} from '@aws-sdk/lib-dynamodb';
import { logger } from '../utils/logger';

/**
 * Connection record stored in DynamoDB
 */
export interface ConnectionRecord {
  connectionId: string;
  userId: string;
  roomId?: string; // The single room this connection belongs to (nullable until joinRoom)
  connectedAt: number;
  ttl: number;
}

/**
 * ConnectionManager configuration
 */
export interface ConnectionManagerConfig {
  tableName: string;
  region?: string;
  ttlHours?: number;
}

/**
 * Manages WebSocket connections in DynamoDB
 */
export class ConnectionManager {
  private readonly docClient: DynamoDBDocumentClient;
  private readonly tableName: string;
  private readonly ttlHours: number;

  constructor(config: ConnectionManagerConfig) {
    this.tableName = config.tableName;
    this.ttlHours = config.ttlHours ?? 24;

    const client = new DynamoDBClient({
      region: config.region ?? 'us-east-1',
    });

    this.docClient = DynamoDBDocumentClient.from(client, {
      marshallOptions: {
        removeUndefinedValues: true,
      },
    });
  }

  /**
   * Store a new connection in DynamoDB
   * Called on $connect after successful JWT validation
   */
  async storeConnection(connectionId: string, userId: string): Promise<void> {
    const now = Date.now();
    const ttl = Math.floor(now / 1000) + this.ttlHours * 3600;

    // Note: roomId uses '__lobby__' as a placeholder because DynamoDB GSI keys cannot be empty strings.
    // When the client sends joinRoom action, roomId will be updated to the actual room.
    const record: ConnectionRecord & { roomId: string } = {
      connectionId,
      userId,
      roomId: '__lobby__',
      connectedAt: now,
      ttl,
    };

    try {
      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: record,
        })
      );

      logger.info('Stored connection', { connectionId, userId });
    } catch (error) {
      logger.error('Failed to store connection', { connectionId, userId, error });
      throw error;
    }
  }

  /**
   * Remove a connection from DynamoDB
   * Called on $disconnect
   */
  async removeConnection(connectionId: string): Promise<void> {
    try {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: { connectionId },
        })
      );

      logger.info('Removed connection', { connectionId });
    } catch (error) {
      logger.error('Failed to remove connection', { connectionId, error });
      // Don't throw - cleanup should be graceful
    }
  }

  /**
   * Join a room - updates the connection's roomId attribute
   * Note: One room per connection design - this replaces any existing room
   */
  async joinRoom(connectionId: string, roomId: string): Promise<void> {
    try {
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { connectionId },
          UpdateExpression: 'SET roomId = :roomId',
          ExpressionAttributeValues: {
            ':roomId': roomId,
          },
          ConditionExpression: 'attribute_exists(connectionId)',
        })
      );

      logger.info('Connection joined room', { connectionId, roomId });
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        logger.warn('Connection not found when joining room', { connectionId, roomId });
        return;
      }
      logger.error('Failed to join room', { connectionId, roomId, error });
      throw error;
    }
  }

  /**
   * Leave room - sets the connection's roomId to null
   */
  async leaveRoom(connectionId: string): Promise<void> {
    try {
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { connectionId },
          UpdateExpression: 'REMOVE roomId',
          ConditionExpression: 'attribute_exists(connectionId)',
        })
      );

      logger.info('Connection left room', { connectionId });
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        logger.warn('Connection not found when leaving room', { connectionId });
        return;
      }
      logger.error('Failed to leave room', { connectionId, error });
      throw error;
    }
  }

  /**
   * Get all connection IDs in a room
   * Uses the byRoom GSI to efficiently query
   */
  async getConnectionsInRoom(roomId: string): Promise<string[]> {
    const connectionIds: string[] = [];
    let lastEvaluatedKey: Record<string, unknown> | undefined;

    try {
      do {
        const response = await this.docClient.send(
          new QueryCommand({
            TableName: this.tableName,
            IndexName: 'byRoom',
            KeyConditionExpression: 'roomId = :roomId',
            ExpressionAttributeValues: {
              ':roomId': roomId,
            },
            ProjectionExpression: 'connectionId',
            ExclusiveStartKey: lastEvaluatedKey,
          })
        );

        if (response.Items) {
          for (const item of response.Items) {
            if (item.connectionId) {
              connectionIds.push(item.connectionId as string);
            }
          }
        }

        lastEvaluatedKey = response.LastEvaluatedKey;
      } while (lastEvaluatedKey);

      logger.debug('Got connections in room', { roomId, count: connectionIds.length });
      return connectionIds;
    } catch (error) {
      logger.error('Failed to get connections in room', { roomId, error });
      throw error;
    }
  }

  /**
   * Get all connection IDs for a user
   * Uses the byUser GSI to efficiently query
   */
  async getUserConnections(userId: string): Promise<string[]> {
    const connectionIds: string[] = [];
    let lastEvaluatedKey: Record<string, unknown> | undefined;

    try {
      do {
        const response = await this.docClient.send(
          new QueryCommand({
            TableName: this.tableName,
            IndexName: 'byUser',
            KeyConditionExpression: 'userId = :userId',
            ExpressionAttributeValues: {
              ':userId': userId,
            },
            ProjectionExpression: 'connectionId',
            ExclusiveStartKey: lastEvaluatedKey,
          })
        );

        if (response.Items) {
          for (const item of response.Items) {
            if (item.connectionId) {
              connectionIds.push(item.connectionId as string);
            }
          }
        }

        lastEvaluatedKey = response.LastEvaluatedKey;
      } while (lastEvaluatedKey);

      logger.debug('Got user connections', { userId, count: connectionIds.length });
      return connectionIds;
    } catch (error) {
      logger.error('Failed to get user connections', { userId, error });
      throw error;
    }
  }

  /**
   * Get a connection record by ID
   */
  async getConnection(connectionId: string): Promise<ConnectionRecord | null> {
    try {
      const response = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: { connectionId },
        })
      );

      return (response.Item as ConnectionRecord) ?? null;
    } catch (error) {
      logger.error('Failed to get connection', { connectionId, error });
      throw error;
    }
  }
}

// Singleton instance for Lambda handlers (reused across invocations)
let connectionManagerInstance: ConnectionManager | null = null;

/**
 * Get or create the singleton ConnectionManager instance
 */
export function getConnectionManager(): ConnectionManager {
  if (!connectionManagerInstance) {
    const tableName = process.env.CONNECTIONS_TABLE;
    if (!tableName) {
      throw new Error('CONNECTIONS_TABLE environment variable is required');
    }

    connectionManagerInstance = new ConnectionManager({
      tableName,
      region: process.env.AWS_REGION ?? 'us-east-1',
    });
  }

  return connectionManagerInstance;
}
