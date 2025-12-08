/**
 * Production Updates Hook
 *
 * Story 6.6.11: Updated to use WebSocket provider system
 *
 * Listens for WebSocket events to trigger production data refresh (AC #6)
 */

import { useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { createWSProvider, type WSProvider } from '../websocket';

interface UseProductionUpdatesOptions {
  workflowId?: string;
  enabled?: boolean;
  onStrapCompleted?: () => void;
  onStrapMoved?: () => void;
  onStrapCreated?: () => void;
  onStrapScrapped?: () => void;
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

  const providerRef = useRef<WSProvider | null>(null);
  const { token } = useAuthStore();

  // Message handler
  const handleMessage = useCallback((event: string, data: unknown) => {
    console.log('Production update:', event, data);

    switch (event) {
      case 'strap.completed':
        onStrapCompleted?.();
        break;
      case 'strap.moved':
        onStrapMoved?.();
        break;
      case 'strap.created':
        onStrapCreated?.();
        break;
      case 'strap.scrapped':
        onStrapScrapped?.();
        break;
    }
  }, [onStrapCompleted, onStrapMoved, onStrapCreated, onStrapScrapped]);

  useEffect(() => {
    // Only connect if enabled and we have a token
    if (!enabled || !token) {
      return;
    }

    // Create WebSocket provider
    const provider = createWSProvider(token);
    providerRef.current = provider;

    // Set up message handler
    const unsubMessage = provider.onMessage(handleMessage);

    // Set up connection state handler
    const unsubState = provider.onConnectionStateChange((state) => {
      if (state === 'connected' && workflowId) {
        // Join workflow room if specified
        provider.joinRoom('workflow', workflowId);
      }
    });

    // Connect
    provider.connect().catch((error) => {
      console.error('Production updates WebSocket connection failed:', error);
    });

    // Cleanup on unmount
    return () => {
      unsubMessage();
      unsubState();

      if (providerRef.current) {
        if (workflowId) {
          providerRef.current.leaveRoom();
        }
        providerRef.current.disconnect();
        providerRef.current = null;
      }
    };
  }, [enabled, token, workflowId, handleMessage]);

  return {
    provider: providerRef.current,
  };
};
