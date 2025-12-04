/**
 * Production Updates Hook
 * Story 4.5.2: Dashboard & Production Page Enhancements - Phase 4
 * Listens for WebSocket events to trigger production data refresh (AC #6)
 */

import { useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from '@/stores/authStore';

interface UseProductionUpdatesOptions {
  workflowId?: string;
  enabled?: boolean;
  onStrapCompleted?: () => void;
  onStrapMoved?: () => void;
  onStrapCreated?: () => void;
  onStrapScrapped?: () => void;
}

// WebSocket URL from environment (defaults to localhost for local dev with noop broadcaster)
const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';

/**
 * WebSocket message structure
 */
interface WebSocketMessage {
  event: string;
  data: unknown;
}

/**
 * Hook to listen for real-time production updates via WebSocket
 * Story 4.5.2 - Phase 4: AC #6
 *
 * Auto-refreshes metrics when straps move between columns or complete
 */
export const useProductionUpdates = (options: UseProductionUpdatesOptions = {}) => {
  const {
    workflowId,
    enabled = true,
    onStrapCompleted,
    onStrapMoved,
    onStrapCreated,
    onStrapScrapped,
  } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const retryCountRef = useRef(0);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { token } = useAuthStore();

  const handleMessage = useCallback((event: MessageEvent) => {
    try {
      const message = JSON.parse(event.data) as WebSocketMessage;

      if (!message.event) {
        return;
      }

      switch (message.event) {
        case 'strap.completed':
          console.log('Strap completed:', message.data);
          onStrapCompleted?.();
          break;
        case 'strap.moved':
          console.log('Strap moved:', message.data);
          onStrapMoved?.();
          break;
        case 'strap.created':
          console.log('Strap created:', message.data);
          onStrapCreated?.();
          break;
        case 'strap.scrapped':
          console.log('Strap scrapped:', message.data);
          onStrapScrapped?.();
          break;
      }
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  }, [onStrapCompleted, onStrapMoved, onStrapCreated, onStrapScrapped]);

  useEffect(() => {
    // Only connect if enabled and we have a token
    if (!enabled || !token) {
      return;
    }

    // Cleanup function for reconnect timeout
    const clearReconnectTimeout = () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    const connectWebSocket = () => {
      // Connect with token in query string (required by API Gateway)
      const ws = new WebSocket(`${wsUrl}?token=${token}`);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('Production updates WebSocket connected');
        retryCountRef.current = 0;

        // Join workflow room if specified
        if (workflowId) {
          ws.send(JSON.stringify({
            action: 'joinRoom',
            roomId: `workflow:${workflowId}`,
          }));
        }
      };

      ws.onmessage = handleMessage;

      ws.onclose = (event) => {
        console.log('Production updates WebSocket disconnected', { code: event.code });
        wsRef.current = null;

        // Reconnect with exponential backoff
        if (enabled) {
          const delay = Math.min(1000 * Math.pow(2, retryCountRef.current), 30000);
          reconnectTimeoutRef.current = setTimeout(() => {
            retryCountRef.current++;
            connectWebSocket();
          }, delay);
        }
      };

      ws.onerror = (error) => {
        console.error('Production updates WebSocket error:', error);
      };
    };

    connectWebSocket();

    // Cleanup on unmount
    return () => {
      clearReconnectTimeout();
      if (wsRef.current) {
        if (workflowId && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ action: 'leaveRoom' }));
        }
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled, token, workflowId, handleMessage]);

  return {
    socket: wsRef.current,
  };
};
