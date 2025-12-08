/**
 * Connection Store Factory
 *
 * Story 6.6.10: Local WebSocket Adapter
 *
 * Factory for creating ConnectionStore instances based on environment configuration.
 * Supports:
 * - 'local': In-memory LocalConnectionStore (local development)
 * - 'dynamodb': DynamoDB ConnectionManager (AWS serverless)
 */

import { config } from '../utils/config';
import { logger } from '../utils/logger';
import type { ConnectionStore } from './connection-store.interface';
import { LocalConnectionStore } from './local-connection-store';

/**
 * Connection store provider types
 */
export type ConnectionStoreProvider = 'local' | 'dynamodb';

/**
 * Singleton instance
 */
let connectionStoreInstance: ConnectionStore | null = null;

/**
 * Create a ConnectionStore instance based on configuration
 *
 * @returns ConnectionStore instance
 */
export function createConnectionStore(): ConnectionStore {
  const provider = config.connectionsStore as ConnectionStoreProvider;

  if (provider === 'local') {
    logger.info('Creating LocalConnectionStore (CONNECTIONS_STORE=local)');
    return new LocalConnectionStore();
  }

  if (provider === 'dynamodb') {
    // For DynamoDB, we wrap the existing ConnectionManager to implement the interface
    throw new Error(
      'DynamoDB connection store must be created via createConnectionStoreAsync() for serverless environments'
    );
  }

  throw new Error(
    `Unknown CONNECTIONS_STORE: ${provider}. Valid values: 'local', 'dynamodb'`
  );
}

/**
 * Create a ConnectionStore instance asynchronously
 * Required for DynamoDB provider which needs environment validation
 *
 * @returns Promise resolving to ConnectionStore instance
 */
export async function createConnectionStoreAsync(): Promise<ConnectionStore> {
  const provider = config.connectionsStore as ConnectionStoreProvider;

  if (provider === 'dynamodb') {
    const tableName = config.dynamoDbConnectionsTable;

    if (!tableName) {
      throw new Error(
        'DynamoDB connection store requires DYNAMODB_CONNECTIONS_TABLE environment variable'
      );
    }

    logger.info('Creating DynamoDB ConnectionStore (CONNECTIONS_STORE=dynamodb)');

    // Dynamic import to avoid loading AWS SDK in local development
    const { ConnectionManager } = await import('./connection-manager');
    const manager = new ConnectionManager({
      tableName,
      region: config.awsRegion,
    });

    // Wrap ConnectionManager to implement ConnectionStore interface
    return createDynamoDBConnectionStoreWrapper(manager);
  }

  // For local provider, delegate to sync version
  return createConnectionStore();
}

/**
 * Set the global connection store instance
 */
export function setConnectionStore(store: ConnectionStore | null): void {
  connectionStoreInstance = store;
  if (store) {
    logger.info('Global connection store instance set', {
      type: store.constructor.name,
    });
  } else {
    logger.debug('Global connection store instance cleared');
  }
}

/**
 * Get the global connection store instance
 * Returns null if not initialized
 */
export function getConnectionStore(): ConnectionStore | null {
  return connectionStoreInstance;
}

/**
 * Reset the global connection store instance
 * Useful for testing
 */
export function resetConnectionStore(): void {
  connectionStoreInstance = null;
}

/**
 * Get or create the connection store singleton
 */
export function getOrCreateConnectionStore(): ConnectionStore {
  if (!connectionStoreInstance) {
    connectionStoreInstance = createConnectionStore();
  }
  return connectionStoreInstance;
}

/**
 * Wrapper to adapt ConnectionManager to ConnectionStore interface
 * This allows us to use the existing ConnectionManager with the new interface
 */
function createDynamoDBConnectionStoreWrapper(manager: {
  storeConnection(connectionId: string, userId: string): Promise<void>;
  removeConnection(connectionId: string): Promise<void>;
  joinRoom(connectionId: string, roomId: string): Promise<void>;
  leaveRoom(connectionId: string): Promise<void>;
  getConnectionsInRoom(roomId: string): Promise<string[]>;
  getUserConnections(userId: string): Promise<string[]>;
  getConnection(connectionId: string): Promise<unknown>;
}): ConnectionStore {
  return {
    storeConnection: (connectionId: string, userId: string) =>
      manager.storeConnection(connectionId, userId),

    removeConnection: (connectionId: string) =>
      manager.removeConnection(connectionId),

    joinRoom: (connectionId: string, roomId: string) =>
      manager.joinRoom(connectionId, roomId),

    leaveRoom: (connectionId: string) =>
      manager.leaveRoom(connectionId),

    getConnectionsInRoom: (roomId: string) =>
      manager.getConnectionsInRoom(roomId),

    getUserConnections: (userId: string) =>
      manager.getUserConnections(userId),

    getConnection: async (connectionId: string) => {
      const result = await manager.getConnection(connectionId);
      return result as Awaited<ReturnType<ConnectionStore['getConnection']>>;
    },

    // These methods are not available in DynamoDB ConnectionManager
    // They would need to be added if needed
    getConnectionCount: async () => {
      logger.warn('getConnectionCount not implemented for DynamoDB');
      return 0;
    },

    clear: async () => {
      logger.warn('clear not implemented for DynamoDB - connections have TTL');
    },
  };
}
