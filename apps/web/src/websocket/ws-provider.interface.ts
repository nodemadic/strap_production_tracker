/**
 * WebSocket Provider Interface
 *
 * Story 6.6.11: Frontend WebSocket Provider
 *
 * Defines the contract for WebSocket providers in the frontend.
 * Implementations:
 * - LocalWSProvider: Native WebSocket for local development (connects to LocalWSAdapter)
 * - ApiGatewayWSProvider: Native WebSocket for AWS API Gateway WebSocket
 *
 * Both implementations use native WebSocket to match the backend's ws library.
 */

/**
 * WebSocket connection state
 */
export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

/**
 * WebSocket message received from server
 */
export interface WSMessage {
  event: string;
  data: unknown;
  timestamp: string;
}

/**
 * Event handler type for WebSocket messages
 */
export type MessageHandler = (event: string, data: unknown) => void;

/**
 * Connection state change handler
 */
export type ConnectionStateHandler = (state: ConnectionState) => void;

/**
 * Error handler
 */
export type ErrorHandler = (error: Error) => void;

/**
 * WebSocket Provider Configuration
 */
export interface WSProviderConfig {
  /** WebSocket URL (e.g., ws://localhost:3001/ws or wss://api.example.com) */
  url: string;
  /** JWT token for authentication */
  token: string;
  /** Enable automatic reconnection (default: true) */
  autoReconnect?: boolean;
  /** Maximum reconnection attempts (default: 5) */
  maxReconnectAttempts?: number;
  /** Initial reconnection delay in ms (default: 1000) */
  reconnectDelay?: number;
  /** Maximum reconnection delay in ms (default: 30000) */
  maxReconnectDelay?: number;
  /** Ping interval in ms for keep-alive (default: 25000) */
  pingInterval?: number;
}

/**
 * WebSocket Provider Interface
 *
 * Provides a unified interface for WebSocket communication
 * that works with both local development and AWS API Gateway.
 */
export interface WSProvider {
  /**
   * Connect to the WebSocket server
   * @returns Promise that resolves when connected
   */
  connect(): Promise<void>;

  /**
   * Disconnect from the WebSocket server
   */
  disconnect(): void;

  /**
   * Join a room for receiving broadcasts
   * @param roomType - Type of room (e.g., 'workflow')
   * @param roomId - ID of the room (e.g., workflow UUID)
   */
  joinRoom(roomType: string, roomId: string): void;

  /**
   * Leave the current room
   */
  leaveRoom(): void;

  /**
   * Register a message handler
   * @param handler - Function to call when messages are received
   * @returns Unsubscribe function
   */
  onMessage(handler: MessageHandler): () => void;

  /**
   * Register a connection state change handler
   * @param handler - Function to call when connection state changes
   * @returns Unsubscribe function
   */
  onConnectionStateChange(handler: ConnectionStateHandler): () => void;

  /**
   * Register an error handler
   * @param handler - Function to call when errors occur
   * @returns Unsubscribe function
   */
  onError(handler: ErrorHandler): () => void;

  /**
   * Get current connection state
   */
  getConnectionState(): ConnectionState;

  /**
   * Check if currently connected
   */
  isConnected(): boolean;

  /**
   * Get connection metrics
   */
  getMetrics(): WSProviderMetrics;
}

/**
 * WebSocket Provider Metrics
 */
export interface WSProviderMetrics {
  /** Current connection state */
  connectionState: ConnectionState;
  /** Number of reconnection attempts */
  reconnectAttempts: number;
  /** Total messages received */
  messagesReceived: number;
  /** Last message timestamp */
  lastMessageAt: string | null;
  /** Connection established timestamp */
  connectedAt: string | null;
  /** Current room (if any) */
  currentRoom: string | null;
}
