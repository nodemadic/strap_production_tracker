/**
 * Connection Store Interface
 *
 * Story 6.6.10: Local WebSocket Adapter
 *
 * Defines the contract for storing WebSocket connection state.
 * Implementations:
 * - LocalConnectionStore: In-memory Map (local development)
 * - DynamoDB ConnectionManager: DynamoDB table (AWS serverless)
 *
 * Connection model: One room per connection (matches DynamoDB design)
 */

/**
 * Connection record structure
 * Matches the DynamoDB ConnectionRecord for parity
 */
export interface ConnectionRecord {
  /** Unique connection identifier */
  connectionId: string;
  /** User ID associated with this connection */
  userId: string;
  /** Room the connection has joined (null if in lobby) */
  roomId?: string;
  /** Timestamp when connection was established (ms since epoch) */
  connectedAt: number;
  /** TTL for automatic cleanup (seconds since epoch) */
  ttl: number;
}

/**
 * Connection store configuration
 */
export interface ConnectionStoreConfig {
  /** TTL for connections in hours (default: 24) */
  ttlHours?: number;
}

/**
 * Connection Store Interface
 *
 * Provides storage and retrieval of WebSocket connection state.
 * Design mirrors the DynamoDB ConnectionManager for environment parity.
 */
export interface ConnectionStore {
  /**
   * Store a new connection
   * Called after successful JWT validation during $connect
   *
   * @param connectionId - Unique connection identifier
   * @param userId - User ID from JWT token
   */
  storeConnection(connectionId: string, userId: string): Promise<void>;

  /**
   * Remove a connection
   * Called during $disconnect
   *
   * @param connectionId - Connection to remove
   */
  removeConnection(connectionId: string): Promise<void>;

  /**
   * Join a room
   * Updates the connection's roomId attribute
   * Note: One room per connection - replaces any existing room
   *
   * @param connectionId - Connection ID
   * @param roomId - Room to join (e.g., 'workflow:abc-123')
   */
  joinRoom(connectionId: string, roomId: string): Promise<void>;

  /**
   * Leave current room
   * Sets the connection's roomId to undefined
   *
   * @param connectionId - Connection ID
   */
  leaveRoom(connectionId: string): Promise<void>;

  /**
   * Get all connection IDs in a room
   *
   * @param roomId - Room ID to query
   * @returns Array of connection IDs in the room
   */
  getConnectionsInRoom(roomId: string): Promise<string[]>;

  /**
   * Get all connection IDs for a user
   * Useful for broadcasting to all of a user's sessions
   *
   * @param userId - User ID to query
   * @returns Array of connection IDs for the user
   */
  getUserConnections(userId: string): Promise<string[]>;

  /**
   * Get a connection record by ID
   *
   * @param connectionId - Connection ID to retrieve
   * @returns Connection record or null if not found
   */
  getConnection(connectionId: string): Promise<ConnectionRecord | null>;

  /**
   * Get total number of active connections
   * Useful for metrics and monitoring
   */
  getConnectionCount(): Promise<number>;

  /**
   * Clear all connections
   * Useful for testing and shutdown
   */
  clear(): Promise<void>;
}

/**
 * Room format validation
 * Room IDs must follow the pattern: type:id (e.g., workflow:abc-123)
 */
export function isValidRoomId(roomId: string): boolean {
  return /^[a-z]+:[a-zA-Z0-9-]+$/.test(roomId);
}

/**
 * Lobby room constant
 * Connections start in the lobby before joining a specific room
 */
export const LOBBY_ROOM = '__lobby__';
