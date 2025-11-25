/**
 * WebSocket Test Server Helper
 * Provides a reusable WebSocket server setup for integration tests
 * that need real-time functionality testing
 */

import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createServer } from 'http';
import { initializeWebSocketServer } from '../../../src/websocket/server';
import { setWebSocketServer } from '../../../src/services/strap.service';

export interface WebSocketTestServer {
  httpServer: HTTPServer;
  io: SocketIOServer;
  port: number;
  close: () => Promise<void>;
}

/**
 * Initialize a WebSocket server for testing
 * Creates an HTTP server and attaches Socket.IO for integration tests
 *
 * @returns WebSocketTestServer instance with server, io, and cleanup method
 *
 * @example
 * ```typescript
 * let wsServer: WebSocketTestServer;
 *
 * beforeAll(async () => {
 *   wsServer = await initializeWebSocketTestServer();
 * });
 *
 * afterAll(async () => {
 *   await wsServer.close();
 * });
 * ```
 */
export async function initializeWebSocketTestServer(): Promise<WebSocketTestServer> {
  // Create HTTP server
  const httpServer = createServer();

  // Initialize WebSocket server
  const io = initializeWebSocketServer(httpServer);

  // Register WebSocket server with strap service so controllers can emit events during tests
  setWebSocketServer(io);

  // Start server on random available port
  await new Promise<void>((resolve) => {
    httpServer.listen(0, resolve);
  });

  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to get server port');
  }

  const port = address.port;

  // Return server instance with cleanup method
  return {
    httpServer,
    io,
    port,
    close: async () => {
      return new Promise<void>((resolve, reject) => {
        // Socket.IO's close() already closes the underlying HTTP server,
        // so we only need to call io.close() - not httpServer.close()
        io.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
    },
  };
}

/**
 * Get the WebSocket connection URL for a test server
 * @param port Server port number
 * @returns WebSocket connection URL
 */
export function getWebSocketUrl(port: number): string {
  return `http://localhost:${port}`;
}
