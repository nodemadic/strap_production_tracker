import { Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../utils/config';
import { logger } from '../utils/logger';

/**
 * JWT payload interface
 */
interface JWTPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
}

/**
 * Authenticate WebSocket connection using JWT token
 * Expects token in auth.token or query.token
 */
export const authenticateSocket = (socket: Socket, next: (err?: Error) => void) => {
  try {
    // Get token from auth or query params
    const token = socket.handshake.auth.token || socket.handshake.query.token;

    if (!token || typeof token !== 'string') {
      logger.warn('WebSocket authentication failed: No token provided', {
        socketId: socket.id,
      });
      return next(new Error('Authentication error: No token provided'));
    }

    // Verify JWT token
    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;

    // Attach user data to socket
    socket.data.userId = decoded.userId;
    socket.data.email = decoded.email;
    socket.data.userName = decoded.name;
    socket.data.role = decoded.role;

    logger.debug('WebSocket authenticated', {
      socketId: socket.id,
      userId: decoded.userId,
      userName: decoded.name,
    });

    next();
  } catch (error) {
    logger.warn('WebSocket authentication failed: Invalid token', {
      socketId: socket.id,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    next(new Error('Authentication error: Invalid token'));
  }
};
