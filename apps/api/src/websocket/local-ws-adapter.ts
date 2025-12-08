/**
 * Local WebSocket Adapter
 *
 * Story 6.6.10: Local WebSocket Adapter
 *
 * WebSocket server for local development that mirrors API Gateway WebSocket behavior.
 * Uses the native 'ws' library instead of Socket.io for closer parity with API Gateway.
 *
 * Features:
 * - JWT authentication on connection
 * - Room-based messaging (one room per connection)
 * - Message routing ($connect, $disconnect, $default actions)
 * - Broadcast support for writer handler integration
 */

import { WebSocketServer, WebSocket, RawData } from 'ws';
import { Server as HttpServer, IncomingMessage } from 'http';
import { URL } from 'url';
import { v4 as uuidv4 } from 'uuid';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger';
import { config } from '../utils/config';
import type { WebSocketBroadcaster } from './broadcaster.interface';
import type { ConnectionStore } from './connection-store.interface';
import { LocalConnectionStore } from './local-connection-store';
import { isValidRoomId } from './connection-store.interface';

/**
 * WebSocket message structure
 */
export interface WebSocketMessage {
  action: string;
  roomId?: string;
  [key: string]: unknown;
}

/**
 * Broadcast message structure
 */
export interface BroadcastMessage {
  event: string;
  data: unknown;
  timestamp: string;
}

/**
 * Local WebSocket Adapter Configuration
 */
export interface LocalWSAdapterConfig {
  /** HTTP server to attach WebSocket server to */
  server?: HttpServer;
  /** Port for standalone WebSocket server */
  port?: number;
  /** Custom connection store (for testing) */
  connectionStore?: ConnectionStore;
  /** Path for WebSocket connections (default: '/ws') */
  path?: string;
}

/**
 * Extended WebSocket with connection metadata
 */
interface ExtendedWebSocket extends WebSocket {
  connectionId: string;
  userId?: string;
  isAlive: boolean;
}

/**
 * JWT payload structure for mock auth
 */
interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

/**
 * Local WebSocket Adapter
 *
 * Implements WebSocketBroadcaster interface for use with LocalWriterHandler.
 * Manages connections using LocalConnectionStore for room-based messaging.
 */
export class LocalWSAdapter implements WebSocketBroadcaster {
  private wss: WebSocketServer | null = null;
  private connectionStore: ConnectionStore;
  private connections: Map<string, ExtendedWebSocket> = new Map();
  private pingInterval: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor(configOptions: LocalWSAdapterConfig = {}) {
    this.connectionStore = configOptions.connectionStore || new LocalConnectionStore();
  }

  /**
   * Start the WebSocket server
   */
  async start(options: { server?: HttpServer; port?: number; path?: string } = {}): Promise<void> {
    if (this.isRunning) {
      logger.warn('LocalWSAdapter: Already running');
      return;
    }

    const wsPath = options.path || '/ws';

    if (options.server) {
      // Attach to existing HTTP server
      this.wss = new WebSocketServer({
        server: options.server,
        path: wsPath,
      });
      logger.info('LocalWSAdapter: Attached to HTTP server', { path: wsPath });
    } else if (options.port) {
      // Create standalone WebSocket server
      this.wss = new WebSocketServer({
        port: options.port,
        path: wsPath,
      });
      logger.info('LocalWSAdapter: Started on port', { port: options.port, path: wsPath });
    } else {
      throw new Error('LocalWSAdapter: Either server or port must be provided');
    }

    // Set up event handlers
    this.wss.on('connection', this.handleConnection.bind(this));
    this.wss.on('error', (error) => {
      logger.error('LocalWSAdapter: Server error', { error: error.message });
    });

    // Start ping interval to detect stale connections
    this.startPingInterval();

    this.isRunning = true;
  }

  /**
   * Stop the WebSocket server
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    // Stop ping interval
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }

    // Close all connections
    for (const [, ws] of this.connections) {
      ws.close(1001, 'Server shutting down');
    }
    this.connections.clear();

    // Clear connection store
    await this.connectionStore.clear();

    // Close server
    if (this.wss) {
      await new Promise<void>((resolve) => {
        this.wss!.close(() => resolve());
      });
      this.wss = null;
    }

    this.isRunning = false;
    logger.info('LocalWSAdapter: Stopped');
  }

  /**
   * Handle new WebSocket connection
   * Implements $connect behavior
   */
  private async handleConnection(ws: WebSocket, request: IncomingMessage): Promise<void> {
    const extWs = ws as ExtendedWebSocket;
    extWs.connectionId = uuidv4();
    extWs.isAlive = true;

    try {
      // Extract and validate JWT from query string
      const userId = await this.authenticateConnection(request);
      extWs.userId = userId;

      // Store connection
      await this.connectionStore.storeConnection(extWs.connectionId, userId);
      this.connections.set(extWs.connectionId, extWs);

      logger.info('LocalWSAdapter: Connection established', {
        connectionId: extWs.connectionId,
        userId,
        totalConnections: this.connections.size,
      });

      // Send connection acknowledgment
      this.sendMessage(extWs, {
        event: 'connected',
        data: { connectionId: extWs.connectionId },
        timestamp: new Date().toISOString(),
      });

      // Set up message handler
      ws.on('message', (data) => this.handleMessage(extWs, data));

      // Set up pong handler for keep-alive
      ws.on('pong', () => {
        extWs.isAlive = true;
      });

      // Set up close handler
      ws.on('close', () => this.handleDisconnect(extWs));

      // Set up error handler
      ws.on('error', (error) => {
        logger.error('LocalWSAdapter: Connection error', {
          connectionId: extWs.connectionId,
          error: error.message,
        });
      });
    } catch (error) {
      logger.warn('LocalWSAdapter: Connection rejected', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      // Send error and close connection
      this.sendMessage(extWs, {
        event: 'error',
        data: { message: 'Authentication failed' },
        timestamp: new Date().toISOString(),
      });
      ws.close(4001, 'Unauthorized');
    }
  }

  /**
   * Authenticate connection using JWT from query string
   */
  private async authenticateConnection(request: IncomingMessage): Promise<string> {
    const url = new URL(request.url || '', `http://${request.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token) {
      throw new Error('Missing token');
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
      return decoded.userId || decoded.email;
    } catch (error) {
      throw new Error('Invalid token');
    }
  }

  /**
   * Handle incoming WebSocket message
   * Implements $default behavior
   */
  private async handleMessage(ws: ExtendedWebSocket, data: RawData): Promise<void> {
    let message: WebSocketMessage;

    try {
      message = JSON.parse(data.toString());
    } catch {
      this.sendMessage(ws, {
        event: 'error',
        data: { message: 'Invalid JSON' },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (!message.action || typeof message.action !== 'string') {
      this.sendMessage(ws, {
        event: 'error',
        data: { message: 'Missing action' },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    logger.debug('LocalWSAdapter: Message received', {
      connectionId: ws.connectionId,
      action: message.action,
    });

    switch (message.action) {
      case 'joinRoom':
        await this.handleJoinRoom(ws, message.roomId);
        break;

      case 'leaveRoom':
        await this.handleLeaveRoom(ws);
        break;

      case 'ping':
        this.sendMessage(ws, {
          event: 'pong',
          data: {},
          timestamp: new Date().toISOString(),
        });
        break;

      default:
        this.sendMessage(ws, {
          event: 'error',
          data: { message: `Unknown action: ${message.action}` },
          timestamp: new Date().toISOString(),
        });
    }
  }

  /**
   * Handle joinRoom action
   */
  private async handleJoinRoom(ws: ExtendedWebSocket, roomId?: string): Promise<void> {
    if (!roomId) {
      this.sendMessage(ws, {
        event: 'error',
        data: { message: 'Missing roomId' },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (!isValidRoomId(roomId)) {
      this.sendMessage(ws, {
        event: 'error',
        data: { message: 'Invalid room format. Expected: type:id (e.g., workflow:abc-123)' },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    await this.connectionStore.joinRoom(ws.connectionId, roomId);

    this.sendMessage(ws, {
      event: 'roomJoined',
      data: { roomId },
      timestamp: new Date().toISOString(),
    });

    logger.info('LocalWSAdapter: Connection joined room', {
      connectionId: ws.connectionId,
      roomId,
    });
  }

  /**
   * Handle leaveRoom action
   */
  private async handleLeaveRoom(ws: ExtendedWebSocket): Promise<void> {
    await this.connectionStore.leaveRoom(ws.connectionId);

    this.sendMessage(ws, {
      event: 'roomLeft',
      data: {},
      timestamp: new Date().toISOString(),
    });

    logger.info('LocalWSAdapter: Connection left room', {
      connectionId: ws.connectionId,
    });
  }

  /**
   * Handle connection disconnect
   * Implements $disconnect behavior
   */
  private async handleDisconnect(ws: ExtendedWebSocket): Promise<void> {
    await this.connectionStore.removeConnection(ws.connectionId);
    this.connections.delete(ws.connectionId);

    logger.info('LocalWSAdapter: Connection closed', {
      connectionId: ws.connectionId,
      totalConnections: this.connections.size,
    });
  }

  /**
   * Send message to a WebSocket connection
   */
  private sendMessage(ws: ExtendedWebSocket, message: BroadcastMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  /**
   * Start ping interval for connection keep-alive
   */
  private startPingInterval(): void {
    this.pingInterval = setInterval(() => {
      for (const [connectionId, ws] of this.connections) {
        if (!ws.isAlive) {
          logger.debug('LocalWSAdapter: Terminating stale connection', { connectionId });
          ws.terminate();
          this.connections.delete(connectionId);
          this.connectionStore.removeConnection(connectionId);
          continue;
        }

        ws.isAlive = false;
        ws.ping();
      }
    }, 30000); // 30 second interval
  }

  // ---- WebSocketBroadcaster Interface Implementation ----

  /**
   * Broadcast an event to all clients in a room
   */
  async broadcastToRoom(room: string, event: string, data: unknown): Promise<void> {
    const connectionIds = await this.connectionStore.getConnectionsInRoom(room);

    const message: BroadcastMessage = {
      event,
      data,
      timestamp: new Date().toISOString(),
    };

    let sentCount = 0;
    for (const connectionId of connectionIds) {
      const ws = this.connections.get(connectionId);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
        sentCount++;
      }
    }

    logger.debug('LocalWSAdapter: Broadcast to room', {
      room,
      event,
      recipientCount: sentCount,
    });
  }

  /**
   * Broadcast an event to a specific user across all connections
   */
  async broadcastToUser(userId: string, event: string, data: unknown): Promise<void> {
    const connectionIds = await this.connectionStore.getUserConnections(userId);

    const message: BroadcastMessage = {
      event,
      data,
      timestamp: new Date().toISOString(),
    };

    let sentCount = 0;
    for (const connectionId of connectionIds) {
      const ws = this.connections.get(connectionId);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
        sentCount++;
      }
    }

    logger.debug('LocalWSAdapter: Broadcast to user', {
      userId,
      event,
      recipientCount: sentCount,
    });
  }

  /**
   * Check if the broadcaster is connected
   */
  isConnected(): boolean {
    return this.isRunning && this.wss !== null;
  }

  // ---- Additional Methods ----

  /**
   * Get the underlying connection store
   */
  getConnectionStore(): ConnectionStore {
    return this.connectionStore;
  }

  /**
   * Get current metrics
   */
  getMetrics(): {
    isRunning: boolean;
    totalConnections: number;
    connectionsByRoom: Record<string, number>;
  } {
    const store = this.connectionStore as LocalConnectionStore;
    const storeMetrics = store.getMetrics?.() || {
      totalConnections: this.connections.size,
      connectionsByRoom: {},
    };

    return {
      isRunning: this.isRunning,
      totalConnections: storeMetrics.totalConnections,
      connectionsByRoom: storeMetrics.connectionsByRoom,
    };
  }

  /**
   * Get a connection by ID (for testing)
   */
  getConnection(connectionId: string): ExtendedWebSocket | undefined {
    return this.connections.get(connectionId);
  }
}
