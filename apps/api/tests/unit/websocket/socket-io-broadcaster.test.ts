/**
 * SocketIOBroadcaster Unit Tests
 * Story 6.0.1: WebSocket Abstraction Layer
 */

import { Server as SocketIOServer } from 'socket.io';
import { SocketIOBroadcaster } from '../../../src/websocket/socket-io-broadcaster';

// Mock the logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('SocketIOBroadcaster', () => {
  let mockIo: jest.Mocked<SocketIOServer>;
  let broadcaster: SocketIOBroadcaster;

  beforeEach(() => {
    // Create mock Socket.io server
    const mockEmit = jest.fn();
    const mockTo = jest.fn(() => ({ emit: mockEmit }));
    mockIo = {
      to: mockTo,
    } as unknown as jest.Mocked<SocketIOServer>;

    broadcaster = new SocketIOBroadcaster(mockIo);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create instance with Socket.io server', () => {
      expect(broadcaster).toBeInstanceOf(SocketIOBroadcaster);
    });
  });

  describe('broadcastToRoom', () => {
    it('should call io.to(room).emit(event, data)', async () => {
      const room = 'workflow:test-123';
      const event = 'strap.moved';
      const data = { strapUid: 'S001', fromStep: 0, toStep: 1 };

      await broadcaster.broadcastToRoom(room, event, data);

      expect(mockIo.to).toHaveBeenCalledWith(room);
      expect(mockIo.to(room).emit).toHaveBeenCalledWith(event, data);
    });

    it('should handle various event types', async () => {
      const testCases = [
        { event: 'strap.created', data: { strap: { uid: 'S001' } } },
        { event: 'strap.scrapped', data: { strapUid: 'S001', reason: 'damaged' } },
        { event: 'strap.step.completed', data: { strapUid: 'S001', stepIndex: 2 } },
        { event: 'strap.blocked', data: { strapUid: 'S001', reason: 'missing parts' } },
      ];

      for (const { event, data } of testCases) {
        await broadcaster.broadcastToRoom('workflow:123', event, data);
        expect(mockIo.to).toHaveBeenCalledWith('workflow:123');
        expect(mockIo.to('workflow:123').emit).toHaveBeenCalledWith(event, data);
      }
    });

    it('should handle complex data objects', async () => {
      const complexData = {
        type: 'strap.batch.created',
        workflowId: 'wf-123',
        count: 10,
        uids: ['S001', 'S002', 'S003'],
        metadata: {
          createdBy: 'user-123',
          timestamp: new Date(),
        },
      };

      await broadcaster.broadcastToRoom('workflow:123', 'strap.batch.created', complexData);

      expect(mockIo.to('workflow:123').emit).toHaveBeenCalledWith('strap.batch.created', complexData);
    });
  });

  describe('broadcastToUser', () => {
    it('should broadcast to user room with user: prefix', async () => {
      const userId = 'user-uuid-123';
      const event = 'notification';
      const data = { message: 'Your task is complete' };

      await broadcaster.broadcastToUser(userId, event, data);

      expect(mockIo.to).toHaveBeenCalledWith(`user:${userId}`);
      expect(mockIo.to(`user:${userId}`).emit).toHaveBeenCalledWith(event, data);
    });
  });

  describe('isConnected', () => {
    it('should return true when io server is available', () => {
      expect(broadcaster.isConnected()).toBe(true);
    });
  });
});
