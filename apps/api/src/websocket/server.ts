import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { config } from '../utils/config';
import { logger } from '../utils/logger';
import { authenticateSocket } from './middleware';
import { registerKanbanHandlers } from './handlers';

/**
 * WebSocket rate limiting configuration per connection
 */
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_EVENTS_PER_WINDOW = 100;
const MAX_CONNECTIONS_PER_USER = 5;

/**
 * Track rate limiting per socket
 */
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const userConnectionsMap = new Map<string, Set<string>>();

/**
 * Initialize Socket.IO server with authentication and security
 * @param httpServer HTTP server instance to attach Socket.IO
 * @returns Configured Socket.IO server instance
 */
export const initializeWebSocketServer = (httpServer: HTTPServer): SocketIOServer => {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: config.corsOrigin,
      credentials: true,
    },
    // Connection timeout
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Authentication middleware
  io.use(authenticateSocket);

  // Connection handler
  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    const userName = socket.data.userName;

    logger.info('WebSocket client connected', {
      socketId: socket.id,
      userId,
      userName,
    });

    // Check connection limit per user
    const userConnections = userConnectionsMap.get(userId) || new Set();
    if (userConnections.size >= MAX_CONNECTIONS_PER_USER) {
      logger.warn('User exceeded max connections', { userId, userName });
      socket.emit('error', { message: 'Maximum connections exceeded' });
      socket.disconnect();
      return;
    }

    // Track connection
    userConnections.add(socket.id);
    userConnectionsMap.set(userId, userConnections);

    // Rate limiting middleware for all events
    socket.use((_packet, next) => {
      const now = Date.now();
      let rateLimitData = rateLimitMap.get(socket.id);

      if (!rateLimitData || now > rateLimitData.resetAt) {
        // Reset rate limit window
        rateLimitData = {
          count: 0,
          resetAt: now + RATE_LIMIT_WINDOW_MS,
        };
        rateLimitMap.set(socket.id, rateLimitData);
      }

      rateLimitData.count++;

      if (rateLimitData.count > MAX_EVENTS_PER_WINDOW) {
        logger.warn('WebSocket rate limit exceeded', {
          socketId: socket.id,
          userId,
          count: rateLimitData.count,
        });
        socket.emit('error', { message: 'Rate limit exceeded. Maximum 100 events per minute.' });
        return next(new Error('Rate limit exceeded'));
      }

      next();
    });

    // Register event handlers
    registerKanbanHandlers(io, socket);

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      logger.info('WebSocket client disconnected', {
        socketId: socket.id,
        userId,
        userName,
        reason,
      });

      // Clean up tracking
      const connections = userConnectionsMap.get(userId);
      if (connections) {
        connections.delete(socket.id);
        if (connections.size === 0) {
          userConnectionsMap.delete(userId);
        }
      }
      rateLimitMap.delete(socket.id);
    });

    // Handle errors
    socket.on('error', (error) => {
      logger.error('WebSocket error', {
        socketId: socket.id,
        userId,
        error: error.message,
      });
    });
  });

  logger.info('WebSocket server initialized');

  return io;
};

/**
 * Get room name for workflow
 * @param workflowId Workflow ID
 * @returns Room name
 */
export const getWorkflowRoom = (workflowId: string): string => {
  return `workflow:${workflowId}`;
};
