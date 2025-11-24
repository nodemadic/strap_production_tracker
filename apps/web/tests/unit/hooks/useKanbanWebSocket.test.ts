import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useKanbanWebSocket } from '../../../src/hooks/useKanbanWebSocket';
import { useKanbanStore } from '../../../src/stores/kanbanStore';
import { io } from 'socket.io-client';
import type { StrapMovedEvent, StrapUpdatedEvent } from '@strap-tracker/shared/types';

// Mock socket.io-client
vi.mock('socket.io-client', () => ({
  io: vi.fn(),
}));

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('useKanbanWebSocket', () => {
  let mockSocket: any;

  beforeEach(() => {
    // Reset store
    useKanbanStore.getState().reset();

    // Create mock socket
    mockSocket = {
      connected: false,
      on: vi.fn(),
      emit: vi.fn(),
      disconnect: vi.fn(),
    };

    // Mock io to return our mock socket
    vi.mocked(io).mockReturnValue(mockSocket as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should not connect when workflowId is null', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: null,
        token: 'test-token',
      })
    );

    expect(io).not.toHaveBeenCalled();
  });

  it('should not connect when token is null', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: null,
      })
    );

    expect(io).not.toHaveBeenCalled();
  });

  it('should not connect when enabled is false', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
        enabled: false,
      })
    );

    expect(io).not.toHaveBeenCalled();
  });

  it('should connect with correct configuration', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    expect(io).toHaveBeenCalledWith('ws://localhost:3000', {
      auth: { token: 'test-token' },
      transports: ['websocket', 'polling'],
    });
  });

  it('should register event listeners', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    expect(mockSocket.on).toHaveBeenCalledWith('connect', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('disconnect', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('connect_error', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('strap.moved', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('strap.updated', expect.any(Function));
  });

  it('should join workflow room on connect', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    // Get the connect handler
    const connectHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'connect')[1];

    // Simulate connection
    connectHandler();

    expect(mockSocket.emit).toHaveBeenCalledWith('join-workflow', 'workflow-1');
  });

  it('should handle strap.moved events', () => {
    // Setup store with initial strap
    useKanbanStore.setState({
      straps: new Map([
        [
          'STRAP-001',
          {
            uid: 'STRAP-001',
            currentStepIndex: 0,
          } as any,
        ],
      ]),
      columns: new Map([[0, ['STRAP-001']]]),
    });

    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    // Get the strap.moved handler
    const movedHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'strap.moved')[1];

    // Simulate event
    const event: StrapMovedEvent = {
      type: 'strap.moved',
      strapUid: 'STRAP-001',
      fromStep: 0,
      toStep: 1,
      movedBy: 'user-2',
      timestamp: new Date(),
    };

    movedHandler(event);

    // Verify store was updated
    const strap = useKanbanStore.getState().straps.get('STRAP-001');
    expect(strap?.currentStepIndex).toBe(1);
  });

  it('should handle strap.updated events', () => {
    // Setup store with initial strap
    useKanbanStore.setState({
      straps: new Map([
        [
          'STRAP-001',
          {
            uid: 'STRAP-001',
            status: 'InProgress',
            priority: 'Normal',
          } as any,
        ],
      ]),
      columns: new Map([[0, ['STRAP-001']]]),
    });

    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    // Get the strap.updated handler
    const updatedHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'strap.updated')[1];

    // Simulate event
    const event: StrapUpdatedEvent = {
      type: 'strap.updated',
      strapUid: 'STRAP-001',
      updates: {
        status: 'Blocked',
        priority: 'Urgent',
      },
      updatedBy: 'user-2',
      timestamp: new Date(),
    };

    updatedHandler(event);

    // Verify store was updated
    const strap = useKanbanStore.getState().straps.get('STRAP-001');
    expect(strap?.status).toBe('Blocked');
    expect(strap?.priority).toBe('Urgent');
  });

  it('should disconnect and leave room on unmount', () => {
    const { unmount } = renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    unmount();

    expect(mockSocket.emit).toHaveBeenCalledWith('leave-workflow', 'workflow-1');
    expect(mockSocket.disconnect).toHaveBeenCalled();
  });

  it('should reconnect when workflowId changes', () => {
    const { rerender } = renderHook(
      ({ workflowId }) =>
        useKanbanWebSocket({
          workflowId,
          token: 'test-token',
        }),
      {
        initialProps: { workflowId: 'workflow-1' },
      }
    );

    // First connection
    expect(io).toHaveBeenCalledTimes(1);

    // Change workflowId
    rerender({ workflowId: 'workflow-2' });

    // Should disconnect old and connect new
    expect(mockSocket.disconnect).toHaveBeenCalled();
    expect(io).toHaveBeenCalledTimes(2);
  });

  it('should use custom WS URL from environment', () => {
    // Mock environment variable
    const originalEnv = import.meta.env.VITE_WS_URL;
    import.meta.env.VITE_WS_URL = 'https://custom-ws.example.com';

    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    expect(io).toHaveBeenCalledWith('https://custom-ws.example.com', expect.any(Object));

    // Restore
    import.meta.env.VITE_WS_URL = originalEnv;
  });
});
