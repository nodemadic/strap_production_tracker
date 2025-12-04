import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useKanbanWebSocket } from '../../../src/hooks/useKanbanWebSocket';
import { useKanbanStore } from '../../../src/stores/kanbanStore';
import type { StrapMovedEvent, StrapUpdatedEvent } from '@strap-tracker/shared/types';

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 * Updated: Story 6.0.5 - Now uses native WebSocket instead of Socket.io
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

// Mock WebSocket
class MockWebSocket {
  static instances: MockWebSocket[] = [];

  url: string;
  readyState: number = WebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  send = vi.fn();
  close = vi.fn();

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  simulateOpen() {
    this.readyState = WebSocket.OPEN;
    this.onopen?.(new Event('open'));
  }

  simulateMessage(data: any) {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }));
  }

  simulateClose(code = 1000, reason = '') {
    this.readyState = WebSocket.CLOSED;
    this.onclose?.(new CloseEvent('close', { code, reason }));
  }

  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
}

describe.skip('useKanbanWebSocket', () => {
  beforeEach(() => {
    // Reset store
    useKanbanStore.getState().reset();
    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('should not connect when workflowId is null', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: null,
        token: 'test-token',
      })
    );

    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it('should not connect when token is null', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: null,
      })
    );

    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it('should not connect when enabled is false', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
        enabled: false,
      })
    );

    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it('should connect with token in query string', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockWebSocket.instances[0].url).toContain('token=test-token');
  });

  it('should send joinRoom action on connect', () => {
    renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    const ws = MockWebSocket.instances[0];
    ws.simulateOpen();

    expect(ws.send).toHaveBeenCalledWith(
      JSON.stringify({
        action: 'joinRoom',
        roomId: 'workflow:workflow-1',
      })
    );
  });

  it('should handle strap.moved events', async () => {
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

    const ws = MockWebSocket.instances[0];
    ws.simulateOpen();

    const event: StrapMovedEvent = {
      type: 'strap.moved',
      strapUid: 'STRAP-001',
      fromStep: 0,
      toStep: 1,
      movedBy: 'user-2',
      timestamp: new Date(),
    };

    await act(async () => {
      ws.simulateMessage({ event: 'strap.moved', data: event });
    });

    // Verify store was updated
    const strap = useKanbanStore.getState().straps.get('STRAP-001');
    expect(strap?.currentStepIndex).toBe(1);
  });

  it('should handle strap.updated events', async () => {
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

    const ws = MockWebSocket.instances[0];
    ws.simulateOpen();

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

    await act(async () => {
      ws.simulateMessage({ event: 'strap.updated', data: event });
    });

    // Verify store was updated
    const strap = useKanbanStore.getState().straps.get('STRAP-001');
    expect(strap?.status).toBe('Blocked');
    expect(strap?.priority).toBe('Urgent');
  });

  it('should send leaveRoom and close on unmount', () => {
    const { unmount } = renderHook(() =>
      useKanbanWebSocket({
        workflowId: 'workflow-1',
        token: 'test-token',
      })
    );

    const ws = MockWebSocket.instances[0];
    ws.simulateOpen();
    ws.send.mockClear();

    unmount();

    expect(ws.send).toHaveBeenCalledWith(JSON.stringify({ action: 'leaveRoom' }));
    expect(ws.close).toHaveBeenCalled();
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

    const ws1 = MockWebSocket.instances[0];
    ws1.simulateOpen();

    // Change workflowId
    rerender({ workflowId: 'workflow-2' });

    // Should close old and create new
    expect(ws1.close).toHaveBeenCalled();
    expect(MockWebSocket.instances).toHaveLength(2);
  });
});
