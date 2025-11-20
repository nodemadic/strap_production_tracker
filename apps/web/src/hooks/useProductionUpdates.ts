/**
 * Production Updates Hook
 * Story 4.5.2: Dashboard & Production Page Enhancements - Phase 4
 * Listens for WebSocket events to trigger production data refresh (AC #6)
 */

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/authStore';

interface UseProductionUpdatesOptions {
  workflowId?: string;
  enabled?: boolean;
  onStrapCompleted?: () => void;
  onStrapMoved?: () => void;
  onStrapCreated?: () => void;
  onStrapScrapped?: () => void;
}

const SOCKET_URL = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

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

  const socketRef = useRef<Socket | null>(null);
  const { token } = useAuthStore();

  useEffect(() => {
    // Only connect if enabled and we have a token
    if (!enabled || !token) {
      return;
    }

    // Initialize socket connection
    const socket = io(SOCKET_URL, {
      auth: {
        token,
      },
      transports: ['websocket'],
    });

    socketRef.current = socket;

    // Join workflow room if specified
    if (workflowId) {
      socket.emit('join-workflow', { workflowId });
    }

    // Listen for strap completion events (AC #6)
    socket.on('strap.completed', (data: any) => {
      console.log('Strap completed:', data);
      onStrapCompleted?.();
    });

    // Listen for strap moved events
    socket.on('strap.moved', (data: any) => {
      console.log('Strap moved:', data);
      onStrapMoved?.();
    });

    // Listen for strap created events
    socket.on('strap.created', (data: any) => {
      console.log('Strap created:', data);
      onStrapCreated?.();
    });

    // Listen for strap scrapped events
    socket.on('strap.scrapped', (data: any) => {
      console.log('Strap scrapped:', data);
      onStrapScrapped?.();
    });

    // Cleanup on unmount
    return () => {
      if (workflowId) {
        socket.emit('leave-workflow', { workflowId });
      }
      socket.disconnect();
      socketRef.current = null;
    };
  }, [enabled, token, workflowId, onStrapCompleted, onStrapMoved, onStrapCreated, onStrapScrapped]);

  return {
    socket: socketRef.current,
  };
};
