/**
 * Local Connection Store
 *
 * Story 6.6.10: Local WebSocket Adapter
 *
 * In-memory implementation of ConnectionStore for local development.
 * Mirrors the DynamoDB ConnectionManager behavior for environment parity.
 *
 * Features:
 * - In-memory Map storage (no persistence)
 * - Room indexing for efficient queries
 * - User indexing for user-targeted broadcasts
 * - TTL support (checked on access)
 */

import { logger } from '../utils/logger';
import type {
  ConnectionStore,
  ConnectionRecord,
  ConnectionStoreConfig,
} from './connection-store.interface';
import { LOBBY_ROOM } from './connection-store.interface';

/**
 * Default configuration
 */
const DEFAULT_CONFIG: Required<ConnectionStoreConfig> = {
  ttlHours: 24,
};

/**
 * Local Connection Store
 *
 * Stores WebSocket connections in memory using Maps for O(1) lookups.
 * Maintains indexes for efficient room and user queries.
 */
export class LocalConnectionStore implements ConnectionStore {
  /** Primary connection storage: connectionId -> ConnectionRecord */
  private connections: Map<string, ConnectionRecord> = new Map();

  /** Room index: roomId -> Set<connectionId> */
  private roomIndex: Map<string, Set<string>> = new Map();

  /** User index: userId -> Set<connectionId> */
  private userIndex: Map<string, Set<string>> = new Map();

  /** Configuration */
  private config: Required<ConnectionStoreConfig>;

  constructor(config: ConnectionStoreConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Store a new connection
   */
  async storeConnection(connectionId: string, userId: string): Promise<void> {
    const now = Date.now();
    const ttl = Math.floor(now / 1000) + this.config.ttlHours * 3600;

    const record: ConnectionRecord = {
      connectionId,
      userId,
      roomId: LOBBY_ROOM,
      connectedAt: now,
      ttl,
    };

    // Store connection
    this.connections.set(connectionId, record);

    // Update room index (start in lobby)
    this.addToRoomIndex(connectionId, LOBBY_ROOM);

    // Update user index
    this.addToUserIndex(connectionId, userId);

    logger.debug('LocalConnectionStore: Stored connection', {
      connectionId,
      userId,
      totalConnections: this.connections.size,
    });
  }

  /**
   * Remove a connection
   */
  async removeConnection(connectionId: string): Promise<void> {
    const record = this.connections.get(connectionId);

    if (!record) {
      logger.debug('LocalConnectionStore: Connection not found for removal', { connectionId });
      return;
    }

    // Remove from room index
    if (record.roomId) {
      this.removeFromRoomIndex(connectionId, record.roomId);
    }

    // Remove from user index
    this.removeFromUserIndex(connectionId, record.userId);

    // Remove connection
    this.connections.delete(connectionId);

    logger.debug('LocalConnectionStore: Removed connection', {
      connectionId,
      totalConnections: this.connections.size,
    });
  }

  /**
   * Join a room
   */
  async joinRoom(connectionId: string, roomId: string): Promise<void> {
    const record = this.connections.get(connectionId);

    if (!record) {
      logger.warn('LocalConnectionStore: Connection not found for joinRoom', { connectionId });
      return;
    }

    // Leave current room
    if (record.roomId) {
      this.removeFromRoomIndex(connectionId, record.roomId);
    }

    // Join new room
    record.roomId = roomId;
    this.addToRoomIndex(connectionId, roomId);

    logger.debug('LocalConnectionStore: Connection joined room', {
      connectionId,
      roomId,
    });
  }

  /**
   * Leave current room
   */
  async leaveRoom(connectionId: string): Promise<void> {
    const record = this.connections.get(connectionId);

    if (!record) {
      logger.warn('LocalConnectionStore: Connection not found for leaveRoom', { connectionId });
      return;
    }

    // Remove from current room
    if (record.roomId) {
      this.removeFromRoomIndex(connectionId, record.roomId);
    }

    // Set to lobby
    record.roomId = LOBBY_ROOM;
    this.addToRoomIndex(connectionId, LOBBY_ROOM);

    logger.debug('LocalConnectionStore: Connection left room', { connectionId });
  }

  /**
   * Get all connection IDs in a room
   */
  async getConnectionsInRoom(roomId: string): Promise<string[]> {
    const connectionIds = this.roomIndex.get(roomId);

    if (!connectionIds) {
      return [];
    }

    // Filter out expired connections
    const validIds = Array.from(connectionIds).filter((id) => {
      const record = this.connections.get(id);
      if (!record) return false;
      return !this.isExpired(record);
    });

    return validIds;
  }

  /**
   * Get all connection IDs for a user
   */
  async getUserConnections(userId: string): Promise<string[]> {
    const connectionIds = this.userIndex.get(userId);

    if (!connectionIds) {
      return [];
    }

    // Filter out expired connections
    const validIds = Array.from(connectionIds).filter((id) => {
      const record = this.connections.get(id);
      if (!record) return false;
      return !this.isExpired(record);
    });

    return validIds;
  }

  /**
   * Get a connection record by ID
   */
  async getConnection(connectionId: string): Promise<ConnectionRecord | null> {
    const record = this.connections.get(connectionId);

    if (!record) {
      return null;
    }

    // Check TTL
    if (this.isExpired(record)) {
      await this.removeConnection(connectionId);
      return null;
    }

    return record;
  }

  /**
   * Get total number of active connections
   */
  async getConnectionCount(): Promise<number> {
    return this.connections.size;
  }

  /**
   * Clear all connections
   */
  async clear(): Promise<void> {
    this.connections.clear();
    this.roomIndex.clear();
    this.userIndex.clear();

    logger.debug('LocalConnectionStore: Cleared all connections');
  }

  /**
   * Get metrics for monitoring
   */
  getMetrics(): {
    totalConnections: number;
    totalRooms: number;
    totalUsers: number;
    connectionsByRoom: Record<string, number>;
  } {
    const connectionsByRoom: Record<string, number> = {};
    for (const [roomId, connections] of this.roomIndex) {
      connectionsByRoom[roomId] = connections.size;
    }

    return {
      totalConnections: this.connections.size,
      totalRooms: this.roomIndex.size,
      totalUsers: this.userIndex.size,
      connectionsByRoom,
    };
  }

  // ---- Private helper methods ----

  /**
   * Add connection to room index
   */
  private addToRoomIndex(connectionId: string, roomId: string): void {
    let roomConnections = this.roomIndex.get(roomId);
    if (!roomConnections) {
      roomConnections = new Set();
      this.roomIndex.set(roomId, roomConnections);
    }
    roomConnections.add(connectionId);
  }

  /**
   * Remove connection from room index
   */
  private removeFromRoomIndex(connectionId: string, roomId: string): void {
    const roomConnections = this.roomIndex.get(roomId);
    if (roomConnections) {
      roomConnections.delete(connectionId);
      if (roomConnections.size === 0) {
        this.roomIndex.delete(roomId);
      }
    }
  }

  /**
   * Add connection to user index
   */
  private addToUserIndex(connectionId: string, userId: string): void {
    let userConnections = this.userIndex.get(userId);
    if (!userConnections) {
      userConnections = new Set();
      this.userIndex.set(userId, userConnections);
    }
    userConnections.add(connectionId);
  }

  /**
   * Remove connection from user index
   */
  private removeFromUserIndex(connectionId: string, userId: string): void {
    const userConnections = this.userIndex.get(userId);
    if (userConnections) {
      userConnections.delete(connectionId);
      if (userConnections.size === 0) {
        this.userIndex.delete(userId);
      }
    }
  }

  /**
   * Check if connection is expired
   */
  private isExpired(record: ConnectionRecord): boolean {
    const nowSeconds = Math.floor(Date.now() / 1000);
    return record.ttl < nowSeconds;
  }
}
