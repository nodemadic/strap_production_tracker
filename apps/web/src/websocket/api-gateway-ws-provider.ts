/**
 * API Gateway WebSocket Provider
 *
 * Story 6.6.11: Frontend WebSocket Provider
 *
 * Native WebSocket implementation for AWS API Gateway WebSocket.
 * Uses the same protocol as LocalWSProvider for environment parity.
 *
 * Protocol (same as LocalWSProvider):
 * - Connect: wss://api-id.execute-api.region.amazonaws.com/stage?token=JWT
 * - Join room: { action: 'joinRoom', roomId: 'type:id' }
 * - Leave room: { action: 'leaveRoom' }
 * - Ping: { action: 'ping' }
 * - Server messages: { event: string, data: unknown, timestamp: string }
 *
 * Key differences from LocalWSProvider:
 * - Uses wss:// instead of ws://
 * - AWS API Gateway has built-in ping/pong at the connection level
 * - Connection idle timeout is managed by API Gateway
 */

import type {
  WSProvider,
  WSProviderConfig,
  WSMessage,
  MessageHandler,
  ConnectionStateHandler,
  ErrorHandler,
  ConnectionState,
  WSProviderMetrics,
} from './ws-provider.interface';

/**
 * Default configuration values for API Gateway
 */
const DEFAULT_CONFIG = {
  autoReconnect: true,
  maxReconnectAttempts: 5,
  reconnectDelay: 1000,
  maxReconnectDelay: 30000,
  // API Gateway has 10-minute idle timeout, ping at 9 minutes
  pingInterval: 540000,
};

/**
 * API Gateway WebSocket Provider
 *
 * Implements WSProvider interface for AWS API Gateway WebSocket.
 * Protocol is identical to LocalWSProvider for environment parity.
 */
export class ApiGatewayWSProvider implements WSProvider {
  private config: Required<WSProviderConfig>;
  private ws: WebSocket | null = null;
  private connectionState: ConnectionState = 'disconnected';
  private currentRoom: string | null = null;
  private reconnectAttempts = 0;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private pongReceived = true;

  // Handlers
  private messageHandlers: Set<MessageHandler> = new Set();
  private connectionStateHandlers: Set<ConnectionStateHandler> = new Set();
  private errorHandlers: Set<ErrorHandler> = new Set();

  // Metrics
  private messagesReceived = 0;
  private lastMessageAt: string | null = null;
  private connectedAt: string | null = null;

  constructor(config: WSProviderConfig) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
    };
  }

  /**
   * Connect to the WebSocket server
   */
  async connect(): Promise<void> {
    if (this.ws && this.connectionState !== 'disconnected') {
      return;
    }

    return new Promise((resolve, reject) => {
      this.setConnectionState('connecting');

      // Build WebSocket URL with token
      const wsUrl = this.buildWebSocketUrl();

      try {
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          this.handleOpen();
          resolve();
        };

        this.ws.onclose = (event) => {
          this.handleClose(event);
        };

        this.ws.onerror = () => {
          this.handleError(new Error('WebSocket connection error'));
          if (this.connectionState === 'connecting') {
            reject(new Error('Failed to connect'));
          }
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event);
        };
      } catch (error) {
        this.setConnectionState('disconnected');
        reject(error);
      }
    });
  }

  /**
   * Disconnect from the WebSocket server
   */
  disconnect(): void {
    this.stopPingInterval();
    this.stopReconnect();

    if (this.ws) {
      // Leave room before disconnecting
      if (this.currentRoom) {
        this.sendAction('leaveRoom');
      }

      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }

    this.currentRoom = null;
    this.setConnectionState('disconnected');
    this.connectedAt = null;
  }

  /**
   * Join a room for receiving broadcasts
   */
  joinRoom(roomType: string, roomId: string): void {
    const roomIdFormatted = `${roomType}:${roomId}`;
    this.sendAction('joinRoom', { roomId: roomIdFormatted });
    this.currentRoom = roomIdFormatted;
  }

  /**
   * Leave the current room
   */
  leaveRoom(): void {
    if (this.currentRoom) {
      this.sendAction('leaveRoom');
      this.currentRoom = null;
    }
  }

  /**
   * Register a message handler
   */
  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => {
      this.messageHandlers.delete(handler);
    };
  }

  /**
   * Register a connection state change handler
   */
  onConnectionStateChange(handler: ConnectionStateHandler): () => void {
    this.connectionStateHandlers.add(handler);
    return () => {
      this.connectionStateHandlers.delete(handler);
    };
  }

  /**
   * Register an error handler
   */
  onError(handler: ErrorHandler): () => void {
    this.errorHandlers.add(handler);
    return () => {
      this.errorHandlers.delete(handler);
    };
  }

  /**
   * Get current connection state
   */
  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Check if currently connected
   */
  isConnected(): boolean {
    return this.connectionState === 'connected' && this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Get connection metrics
   */
  getMetrics(): WSProviderMetrics {
    return {
      connectionState: this.connectionState,
      reconnectAttempts: this.reconnectAttempts,
      messagesReceived: this.messagesReceived,
      lastMessageAt: this.lastMessageAt,
      connectedAt: this.connectedAt,
      currentRoom: this.currentRoom,
    };
  }

  // ---- Private Methods ----

  /**
   * Build WebSocket URL with authentication token
   */
  private buildWebSocketUrl(): string {
    const url = new URL(this.config.url);
    url.searchParams.set('token', this.config.token);
    return url.toString();
  }

  /**
   * Handle WebSocket open event
   */
  private handleOpen(): void {
    this.reconnectAttempts = 0;
    this.connectedAt = new Date().toISOString();
    this.setConnectionState('connected');
    this.startPingInterval();

    console.log('ApiGatewayWSProvider: Connected');
  }

  /**
   * Handle WebSocket close event
   */
  private handleClose(event: CloseEvent): void {
    this.stopPingInterval();
    this.ws = null;

    const wasConnected = this.connectionState === 'connected';

    if (event.code === 1000 || event.code === 1001) {
      // Normal closure or going away
      this.setConnectionState('disconnected');
      console.log('ApiGatewayWSProvider: Disconnected normally');
    } else if (event.code === 4001) {
      // Authentication failed (custom code from API Gateway Lambda authorizer)
      this.setConnectionState('disconnected');
      this.handleError(new Error('Authentication failed'));
    } else if (wasConnected && this.config.autoReconnect) {
      // Unexpected closure - attempt reconnect
      // API Gateway may close connections for various reasons (timeout, scaling)
      this.scheduleReconnect();
    } else {
      this.setConnectionState('disconnected');
    }
  }

  /**
   * Handle WebSocket message event
   */
  private handleMessage(event: MessageEvent): void {
    try {
      const message: WSMessage = JSON.parse(event.data);

      this.messagesReceived++;
      this.lastMessageAt = new Date().toISOString();

      // Handle pong response
      if (message.event === 'pong') {
        this.pongReceived = true;
        return;
      }

      // Handle connection acknowledgment
      if (message.event === 'connected') {
        console.log('ApiGatewayWSProvider: Connection acknowledged', message.data);
        return;
      }

      // Handle room events
      if (message.event === 'roomJoined') {
        console.log('ApiGatewayWSProvider: Joined room', message.data);
        return;
      }

      if (message.event === 'roomLeft') {
        console.log('ApiGatewayWSProvider: Left room');
        return;
      }

      // Handle errors from server
      if (message.event === 'error') {
        this.handleError(new Error((message.data as { message?: string })?.message || 'Unknown error'));
        return;
      }

      // Dispatch to message handlers
      for (const handler of this.messageHandlers) {
        try {
          handler(message.event, message.data);
        } catch (err) {
          console.error('ApiGatewayWSProvider: Handler error', err);
        }
      }
    } catch (error) {
      console.error('ApiGatewayWSProvider: Failed to parse message', error);
    }
  }

  /**
   * Handle errors
   */
  private handleError(error: Error): void {
    for (const handler of this.errorHandlers) {
      try {
        handler(error);
      } catch (err) {
        console.error('ApiGatewayWSProvider: Error handler failed', err);
      }
    }
  }

  /**
   * Set connection state and notify handlers
   */
  private setConnectionState(state: ConnectionState): void {
    if (this.connectionState === state) return;

    this.connectionState = state;

    for (const handler of this.connectionStateHandlers) {
      try {
        handler(state);
      } catch (err) {
        console.error('ApiGatewayWSProvider: State handler failed', err);
      }
    }
  }

  /**
   * Send an action message to the server
   */
  private sendAction(action: string, payload: Record<string, unknown> = {}): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('ApiGatewayWSProvider: Cannot send - not connected');
      return;
    }

    const message = { action, ...payload };
    this.ws.send(JSON.stringify(message));
  }

  /**
   * Start ping interval for keep-alive
   * API Gateway has 10-minute idle timeout
   */
  private startPingInterval(): void {
    this.stopPingInterval();

    this.pingInterval = setInterval(() => {
      if (!this.pongReceived) {
        // No pong received since last ping - connection might be dead
        console.warn('ApiGatewayWSProvider: No pong received, closing connection');
        this.ws?.close(4000, 'Ping timeout');
        return;
      }

      this.pongReceived = false;
      this.sendAction('ping');
    }, this.config.pingInterval);
  }

  /**
   * Stop ping interval
   */
  private stopPingInterval(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    this.pongReceived = true;
  }

  /**
   * Schedule a reconnection attempt
   */
  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
      console.warn('ApiGatewayWSProvider: Max reconnect attempts reached');
      this.setConnectionState('disconnected');
      this.handleError(new Error('Max reconnection attempts reached'));
      return;
    }

    this.setConnectionState('reconnecting');
    this.reconnectAttempts++;

    // Calculate delay with exponential backoff
    const delay = Math.min(
      this.config.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      this.config.maxReconnectDelay
    );

    console.log(`ApiGatewayWSProvider: Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    this.reconnectTimeout = setTimeout(async () => {
      try {
        await this.connect();

        // Rejoin room if we were in one
        if (this.currentRoom) {
          const [type, id] = this.currentRoom.split(':');
          this.joinRoom(type, id);
        }
      } catch {
        // connect() will schedule another reconnect if it fails
      }
    }, delay);
  }

  /**
   * Stop any pending reconnection
   */
  private stopReconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    this.reconnectAttempts = 0;
  }
}
