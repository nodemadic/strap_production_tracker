/**
 * API Gateway WebSocket Broadcaster
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 *
 * Implements WebSocketBroadcaster interface using AWS API Gateway Management API.
 * Broadcasts messages to WebSocket connections stored in DynamoDB.
 */

import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
  GoneException,
} from '@aws-sdk/client-apigatewaymanagementapi';
import type { WebSocketBroadcaster } from './broadcaster.interface';
import { ConnectionManager } from './connection-manager';
import { logger } from '../utils/logger';

/**
 * Configuration for ApiGatewayBroadcaster
 */
export interface ApiGatewayBroadcasterConfig {
  /**
   * API Gateway endpoint URL
   * Format: https://{api-id}.execute-api.{region}.amazonaws.com/{stage}
   */
  endpoint: string;

  /**
   * DynamoDB connections table name
   */
  tableName: string;

  /**
   * AWS region
   */
  region?: string;
}

/**
 * WebSocket broadcaster implementation using API Gateway Management API
 */
export class ApiGatewayBroadcaster implements WebSocketBroadcaster {
  private readonly apiGatewayClient: ApiGatewayManagementApiClient;
  private readonly connectionManager: ConnectionManager;
  private readonly isConfigured: boolean;

  constructor(config: ApiGatewayBroadcasterConfig) {
    const region = config.region ?? 'us-east-1';

    this.apiGatewayClient = new ApiGatewayManagementApiClient({
      endpoint: config.endpoint,
      region,
    });

    this.connectionManager = new ConnectionManager({
      tableName: config.tableName,
      region,
    });

    this.isConfigured = Boolean(config.endpoint && config.tableName);

    logger.info('ApiGatewayBroadcaster initialized', {
      endpoint: config.endpoint,
      tableName: config.tableName,
      region,
    });
  }

  /**
   * Broadcast an event to all clients in a specific room
   */
  async broadcastToRoom(room: string, event: string, data: unknown): Promise<void> {
    if (!this.isConfigured) {
      logger.debug('ApiGatewayBroadcaster not configured, skipping broadcast');
      return;
    }

    try {
      // Get all connections in the room
      const connectionIds = await this.connectionManager.getConnectionsInRoom(room);

      if (connectionIds.length === 0) {
        logger.debug('No connections in room, skipping broadcast', { room, event });
        return;
      }

      logger.debug('Broadcasting to room', {
        room,
        event,
        connectionCount: connectionIds.length,
      });

      // Prepare the message payload
      const payload = JSON.stringify({ event, data });

      // Send to all connections in parallel batches
      await this.sendToConnections(connectionIds, payload);

      logger.info('Broadcast to room complete', {
        room,
        event,
        connectionCount: connectionIds.length,
      });
    } catch (error) {
      logger.error('Failed to broadcast to room', { room, event, error });
      throw error;
    }
  }

  /**
   * Broadcast an event to a specific user across all their connections
   */
  async broadcastToUser(userId: string, event: string, data: unknown): Promise<void> {
    if (!this.isConfigured) {
      logger.debug('ApiGatewayBroadcaster not configured, skipping broadcast');
      return;
    }

    try {
      // Get all connections for the user
      const connectionIds = await this.connectionManager.getUserConnections(userId);

      if (connectionIds.length === 0) {
        logger.debug('No connections for user, skipping broadcast', { userId, event });
        return;
      }

      logger.debug('Broadcasting to user', {
        userId,
        event,
        connectionCount: connectionIds.length,
      });

      // Prepare the message payload
      const payload = JSON.stringify({ event, data });

      // Send to all connections
      await this.sendToConnections(connectionIds, payload);

      logger.info('Broadcast to user complete', {
        userId,
        event,
        connectionCount: connectionIds.length,
      });
    } catch (error) {
      logger.error('Failed to broadcast to user', { userId, event, error });
      throw error;
    }
  }

  /**
   * Check if the broadcaster is active and can send messages
   */
  isConnected(): boolean {
    return this.isConfigured;
  }

  /**
   * Send message to multiple connections with stale connection handling
   */
  private async sendToConnections(
    connectionIds: string[],
    payload: string
  ): Promise<void> {
    const BATCH_SIZE = 25;
    const staleConnections: string[] = [];

    // Process in batches to avoid overwhelming the API
    for (let i = 0; i < connectionIds.length; i += BATCH_SIZE) {
      const batch = connectionIds.slice(i, i + BATCH_SIZE);

      const results = await Promise.allSettled(
        batch.map((connectionId) => this.sendToConnection(connectionId, payload))
      );

      // Track stale connections (410 Gone)
      results.forEach((result, index) => {
        if (result.status === 'rejected' && result.reason === 'GONE') {
          staleConnections.push(batch[index]);
        }
      });
    }

    // Clean up stale connections
    if (staleConnections.length > 0) {
      logger.info('Cleaning up stale connections', { count: staleConnections.length });

      await Promise.allSettled(
        staleConnections.map((connectionId) =>
          this.connectionManager.removeConnection(connectionId)
        )
      );
    }
  }

  /**
   * Send message to a single connection
   */
  private async sendToConnection(
    connectionId: string,
    payload: string
  ): Promise<void> {
    try {
      await this.apiGatewayClient.send(
        new PostToConnectionCommand({
          ConnectionId: connectionId,
          Data: Buffer.from(payload),
        })
      );
    } catch (error) {
      if (error instanceof GoneException) {
        logger.debug('Connection is stale (410 Gone)', { connectionId });
        throw 'GONE'; // Signal to caller that connection should be removed
      }

      logger.error('Failed to send to connection', { connectionId, error });
      throw error;
    }
  }
}
