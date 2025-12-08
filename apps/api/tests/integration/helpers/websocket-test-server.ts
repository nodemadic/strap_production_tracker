/**
 * WebSocket Test Server Helper
 * Story 6.6.10: Updated for LocalWSAdapter (replacing Socket.IO)
 *
 * Note: Socket.IO has been removed as part of the SQLite/CQRS migration.
 * This module now provides a no-op stub for backwards compatibility.
 * WebSocket integration tests should use the new LocalWSAdapter directly.
 */

import { Server as HTTPServer } from 'http';
import { createServer } from 'http';

export interface WebSocketTestServer {
  httpServer: HTTPServer;
  io: any;
  port: number;
  close: () => Promise<void>;
}

/**
 * Initialize a WebSocket server for testing
 * Note: This is now a stub - Socket.IO has been removed in favor of LocalWSAdapter
 *
 * For new tests, use the LocalWSAdapter directly from:
 * - apps/api/src/websocket/local-ws-adapter.ts
 * - apps/api/src/websocket/local-connection-store.ts
 */
export async function initializeWebSocketTestServer(): Promise<WebSocketTestServer> {
  // Create HTTP server
  const httpServer = createServer();

  // Start server on random available port
  await new Promise<void>((resolve) => {
    httpServer.listen(0, resolve);
  });

  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to get server port');
  }

  const port = address.port;

  // Return server instance with cleanup method (no-op for io since Socket.IO removed)
  return {
    httpServer,
    io: {
      // No-op stub for backwards compatibility
      emit: () => {},
      on: () => {},
      close: (cb?: (err?: Error) => void) => {
        httpServer.close();
        if (cb) cb();
      },
    },
    port,
    close: async () => {
      return new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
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
  return `ws://localhost:${port}`;
}
