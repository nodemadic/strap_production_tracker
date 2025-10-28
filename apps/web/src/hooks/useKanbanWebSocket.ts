import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useKanbanStore } from '../stores/kanbanStore';
import type { StrapMovedEvent, StrapUpdatedEvent } from '@strap-tracker/shared/types';

interface UseKanbanWebSocketOptions {
  workflowId: string | null;
  token: string | null;
  enabled?: boolean;
}

export const useKanbanWebSocket = ({ workflowId, token, enabled = true }: UseKanbanWebSocketOptions) => {
  const socketRef = useRef<Socket | null>(null);
  const applyRealtimeUpdate = useKanbanStore(state => state.applyRealtimeUpdate);

  useEffect(() => {
    // Don't connect if disabled, no workflow, or no token
    if (!enabled || !workflowId || !token) {
      return;
    }

    // Create WebSocket connection
    const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';
    const socket = io(wsUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    // Connection handlers
    socket.on('connect', () => {
      console.log('WebSocket connected');
      // Join workflow room
      socket.emit('join-workflow', workflowId);
    });

    socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
    });

    socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
    });

    // Listen for strap events
    socket.on('strap.moved', (event: StrapMovedEvent) => {
      console.log('Received strap.moved event:', event);
      applyRealtimeUpdate(event);
    });

    socket.on('strap.updated', (event: StrapUpdatedEvent) => {
      console.log('Received strap.updated event:', event);
      applyRealtimeUpdate(event);
    });

    // Cleanup on unmount or when dependencies change
    return () => {
      if (socket) {
        socket.emit('leave-workflow', workflowId);
        socket.disconnect();
      }
    };
  }, [workflowId, token, enabled, applyRealtimeUpdate]);

  return {
    isConnected: socketRef.current?.connected ?? false,
  };
};
