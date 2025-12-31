/**
 * Unit Tests for WebSocket Broadcaster Implementations
 * Story 6.5.1: WebSocket Abstraction Layer
 */

import { Server as SocketIOServer } from 'socket.io';
import { SocketIOBroadcaster } from '../../../src/websocket/socket-io-broadcaster';
import { NoOpBroadcaster } from '../../../src/websocket/noop-broadcaster';
import {
  createBroadcaster,
  setBroadcaster,
  getBroadcaster,
} from '../../../src/websocket/broadcaster-factory';
import { config } from '../../../src/utils/config';

// Mock the logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock the config
jest.mock('../../../src/utils/config', () => ({
  config: {
    websocketProvider: 'socketio',
  },
}));

describe('WebSocket Broadcaster', () => {
  describe('SocketIOBroadcaster', () => {
    let mockIO: jest.Mocked<SocketIOServer>;
    let broadcaster: SocketIOBroadcaster;

    beforeEach(() => {
      // Create a mock Socket.io server
      mockIO = {
        to: jest.fn().mockReturnThis(),
        emit: jest.fn(),
        engine: {},
      } as unknown as jest.Mocked<SocketIOServer>;

      broadcaster = new SocketIOBroadcaster(mockIO);
    });

    afterEach(() => {
      jest.clearAllMocks();
    });

    describe('broadcastToRoom', () => {
      it('should broadcast event to the specified room', async () => {
        const room = 'workflow:123';
        const event = 'strap.moved';
        const data = { strapUid: 'S001', fromStep: 0, toStep: 1 };

        await broadcaster.broadcastToRoom(room, event, data);

        expect(mockIO.to).toHaveBeenCalledWith(room);
        expect(mockIO.emit).toHaveBeenCalledWith(event, data);
      });

      it('should handle complex event data', async () => {
        const room = 'workflow:abc-123';
        const event = 'strap.created';
        const data = {
          type: 'strap.created',
          strap: {
            uid: 'S001',
            workflowId: 'abc-123',
            status: 'Queued',
            components: [{ componentId: 'c1', quantity: 2 }],
          },
          timestamp: new Date(),
        };

        await broadcaster.broadcastToRoom(room, event, data);

        expect(mockIO.to).toHaveBeenCalledWith(room);
        expect(mockIO.emit).toHaveBeenCalledWith(event, data);
      });
    });

    describe('broadcastToUser', () => {
      it('should broadcast event to user room', async () => {
        const userId = 'user-uuid-123';
        const event = 'notification';
        const data = { message: 'Task complete' };

        await broadcaster.broadcastToUser(userId, event, data);

        expect(mockIO.to).toHaveBeenCalledWith(`user:${userId}`);
        expect(mockIO.emit).toHaveBeenCalledWith(event, data);
      });
    });

    describe('isConnected', () => {
      it('should return true when Socket.io engine is available', () => {
        expect(broadcaster.isConnected()).toBe(true);
      });

      it('should return false when Socket.io engine is undefined', () => {
        const disconnectedIO = {
          to: jest.fn().mockReturnThis(),
          emit: jest.fn(),
          engine: undefined,
        } as unknown as jest.Mocked<SocketIOServer>;

        const disconnectedBroadcaster = new SocketIOBroadcaster(disconnectedIO);
        expect(disconnectedBroadcaster.isConnected()).toBe(false);
      });
    });
  });

  describe('NoOpBroadcaster', () => {
    let broadcaster: NoOpBroadcaster;

    beforeEach(() => {
      broadcaster = new NoOpBroadcaster();
    });

    describe('broadcastToRoom', () => {
      it('should complete without throwing', async () => {
        await expect(
          broadcaster.broadcastToRoom('workflow:123', 'strap.moved', { data: 'test' })
        ).resolves.toBeUndefined();
      });

      it('should not throw on any room/event combination', async () => {
        await expect(
          broadcaster.broadcastToRoom('any-room', 'any-event', null)
        ).resolves.toBeUndefined();
      });
    });

    describe('broadcastToUser', () => {
      it('should complete without throwing', async () => {
        await expect(
          broadcaster.broadcastToUser('user-123', 'notification', { message: 'test' })
        ).resolves.toBeUndefined();
      });
    });

    describe('isConnected', () => {
      it('should always return false', () => {
        expect(broadcaster.isConnected()).toBe(false);
      });
    });
  });

  describe('Broadcaster Factory', () => {
    let mockIO: jest.Mocked<SocketIOServer>;

    beforeEach(() => {
      mockIO = {
        to: jest.fn().mockReturnThis(),
        emit: jest.fn(),
        engine: {},
      } as unknown as jest.Mocked<SocketIOServer>;

      // Reset global broadcaster
      setBroadcaster(null as any);
    });

    afterEach(() => {
      jest.clearAllMocks();
    });

    describe('createBroadcaster', () => {
      it('should create SocketIOBroadcaster when provider is socketio', () => {
        (config as any).websocketProvider = 'socketio';

        const broadcaster = createBroadcaster(mockIO);

        expect(broadcaster).toBeInstanceOf(SocketIOBroadcaster);
      });

      it('should create NoOpBroadcaster when provider is noop', () => {
        (config as any).websocketProvider = 'noop';

        const broadcaster = createBroadcaster();

        expect(broadcaster).toBeInstanceOf(NoOpBroadcaster);
      });

      it('should throw error when socketio provider has no io instance', () => {
        (config as any).websocketProvider = 'socketio';

        expect(() => createBroadcaster()).toThrow(
          'SocketIOBroadcaster requires a Socket.io Server instance'
        );
      });

      it('should throw error for apigateway provider (requires async)', () => {
        (config as any).websocketProvider = 'apigateway';
        delete process.env.WEBSOCKET_ENDPOINT;
        delete process.env.CONNECTIONS_TABLE;

        // apigateway provider requires createBroadcasterAsync() to avoid loading AWS SDK in local dev
        expect(() => createBroadcaster()).toThrow(
          'ApiGatewayBroadcaster must be created via createBroadcasterAsync() for serverless environments'
        );
      });

      it('should throw error for unknown provider', () => {
        (config as any).websocketProvider = 'unknown';

        expect(() => createBroadcaster()).toThrow(
          "Unknown WEBSOCKET_PROVIDER: unknown. Valid values: 'local', 'socketio', 'noop', 'apigateway'"
        );
      });
    });

    describe('setBroadcaster/getBroadcaster', () => {
      it('should store and retrieve broadcaster instance', () => {
        const broadcaster = new NoOpBroadcaster();

        setBroadcaster(broadcaster);

        expect(getBroadcaster()).toBe(broadcaster);
      });

      it('should return null when no broadcaster is set', () => {
        expect(getBroadcaster()).toBeNull();
      });

      it('should allow replacing broadcaster', () => {
        const broadcaster1 = new NoOpBroadcaster();
        const broadcaster2 = new NoOpBroadcaster();

        setBroadcaster(broadcaster1);
        expect(getBroadcaster()).toBe(broadcaster1);

        setBroadcaster(broadcaster2);
        expect(getBroadcaster()).toBe(broadcaster2);
      });
    });
  });
});
