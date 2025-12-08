/**
 * Kanban WebSocket Hook
 *
 * Story 6.6.11: Updated to use WebSocket provider system
 *
 * Provides real-time updates for the Kanban board using the
 * environment-appropriate WebSocket provider (local or API Gateway).
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useKanbanStore } from '../stores/kanbanStore';
import { Snackbar, Alert } from '@mui/material';
import { createWSProvider, type WSProvider, type ConnectionState } from '../websocket';
import type {
  StrapMovedEvent,
  StrapUpdatedEvent,
  StrapPCBAssignedEvent,
  StrapStepCompletedEvent,
  StrapBlockedEvent,
  StrapUnblockedEvent,
  StrapStepSkippedEvent,
  StrapStepUndoneEvent,
  StrapCompletedEvent,
  StrapQuarantinedEvent,
} from '@strap-tracker/shared/types';
import { StrapStatus } from '@strap-tracker/shared/types';

interface UseKanbanWebSocketOptions {
  workflowId: string | null;
  token: string | null;
  enabled?: boolean;
}

export const useKanbanWebSocket = ({ workflowId, token, enabled = true }: UseKanbanWebSocketOptions) => {
  const providerRef = useRef<WSProvider | null>(null);
  const applyRealtimeUpdate = useKanbanStore(state => state.applyRealtimeUpdate);
  const updateStrapPCB = useKanbanStore(state => state.updateStrapPCB);
  const handleStepExecutionEvent = useKanbanStore(state => state.handleStepExecutionEvent);
  const handleCompletionEvent = useKanbanStore(state => state.handleCompletionEvent);

  // Connection state
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');

  // State for toast notifications (AC #7)
  const [notification, setNotification] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'info' | 'warning' | 'error';
  }>({
    open: false,
    message: '',
    severity: 'info',
  });

  const showNotification = useCallback((message: string, severity: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    setNotification({ open: true, message, severity });
  }, []);

  const hideNotification = useCallback(() => {
    setNotification(prev => ({ ...prev, open: false }));
  }, []);

  // Message handler - processes WebSocket events
  const handleMessage = useCallback((event: string, data: unknown) => {
    console.log(`WebSocket event: ${event}`, data);

    switch (event) {
      case 'strap.moved': {
        const strapEvent = data as StrapMovedEvent;
        applyRealtimeUpdate(strapEvent);
        break;
      }

      case 'strap.updated': {
        const strapEvent = data as StrapUpdatedEvent;
        applyRealtimeUpdate(strapEvent);
        break;
      }

      case 'strap.pcb_assigned': {
        // Story 4.3 - PCB assignment event
        const strapEvent = data as StrapPCBAssignedEvent;
        if (strapEvent.pcb) {
          updateStrapPCB(strapEvent.strapUid, strapEvent.pcb);
        } else {
          console.warn('PCB data missing from strap.pcb_assigned event');
        }
        break;
      }

      case 'strap.step.completed': {
        // Story 4.4: Step Execution Event (AC #7)
        const strapEvent = data as StrapStepCompletedEvent;
        handleStepExecutionEvent(strapEvent);
        showNotification(
          `Step completed on ${strapEvent.strapUid} by ${strapEvent.completedBy}`,
          'success'
        );
        break;
      }

      case 'strap.blocked': {
        const strapEvent = data as StrapBlockedEvent;
        handleStepExecutionEvent(strapEvent);
        showNotification(
          `Strap ${strapEvent.strapUid} blocked by ${strapEvent.blockedBy}: ${strapEvent.reason}`,
          'warning'
        );
        break;
      }

      case 'strap.unblocked': {
        const strapEvent = data as StrapUnblockedEvent;
        handleStepExecutionEvent(strapEvent);
        showNotification(
          `Strap ${strapEvent.strapUid} unblocked by ${strapEvent.unblockedBy}`,
          'success'
        );
        break;
      }

      case 'strap.step.skipped': {
        const strapEvent = data as StrapStepSkippedEvent;
        handleStepExecutionEvent(strapEvent);
        showNotification(
          `Step skipped on ${strapEvent.strapUid} by ${strapEvent.skippedBy}`,
          'info'
        );
        break;
      }

      case 'strap.step.undone': {
        const strapEvent = data as StrapStepUndoneEvent;
        handleStepExecutionEvent(strapEvent);
        showNotification(
          `Step undone on ${strapEvent.strapUid} by ${strapEvent.undoneBy}`,
          'warning'
        );
        break;
      }

      case 'strap.completed': {
        // Story 4.5: Completion Event (AC #1, #6, #7)
        const strapEvent = data as StrapCompletedEvent;
        handleCompletionEvent(strapEvent);

        // Format metrics summary for notification (AC #6)
        const durationMinutes = Math.round((strapEvent.completionMetrics?.totalDurationMs || 0) / 60000);
        const metricsText = strapEvent.completionMetrics
          ? ` - Duration: ${durationMinutes}m`
          : '';

        showNotification(
          `Strap ${strapEvent.strapUid} completed by ${strapEvent.completedBy}${metricsText}`,
          'success'
        );
        break;
      }

      case 'strap.quarantined': {
        const strapEvent = data as StrapQuarantinedEvent;
        handleCompletionEvent(strapEvent);
        showNotification(
          `Strap ${strapEvent.strapUid} quarantined: ${strapEvent.reason}`,
          'warning'
        );
        break;
      }

      case 'strap.status.changed': {
        // Story 4.5.3 Dev Note ISSUE 1: Status Change Event
        const statusEvent = data as {
          strapUid: string;
          newStatus: StrapStatus;
          previousStatus: StrapStatus;
        };

        // Get the current filters to check if strap should be removed
        const { straps, columns, filters } = useKanbanStore.getState();
        const strap = straps.get(statusEvent.strapUid);

        if (strap) {
          // Update the strap status
          strap.status = statusEvent.newStatus;
          straps.set(statusEvent.strapUid, strap);

          // Check if strap should be removed from view based on filters
          if (filters?.status && filters.status.length > 0) {
            if (!filters.status.includes(statusEvent.newStatus)) {
              // Remove from column if it doesn't match filter
              const currentStepIndex = strap.currentStepIndex;
              const column = columns.get(currentStepIndex) || [];
              const updatedColumn = column.filter(id => id !== statusEvent.strapUid);
              columns.set(currentStepIndex, updatedColumn);
              console.log(`Removed strap ${statusEvent.strapUid} from view - status ${statusEvent.newStatus} doesn't match filter`);
            }
          }

          // Force a re-render by updating the store
          useKanbanStore.setState({ straps, columns });
        }

        showNotification(
          `Strap ${statusEvent.strapUid} status changed from ${statusEvent.previousStatus} to ${statusEvent.newStatus}`,
          'info'
        );
        break;
      }

      default:
        console.log(`Unhandled WebSocket event: ${event}`, data);
    }
  }, [applyRealtimeUpdate, updateStrapPCB, handleStepExecutionEvent, handleCompletionEvent, showNotification]);

  useEffect(() => {
    // Don't connect if disabled, no workflow, or no token
    if (!enabled || !workflowId || !token) {
      return;
    }

    // Create WebSocket provider
    const provider = createWSProvider(token);
    providerRef.current = provider;

    // Set up handlers
    const unsubMessage = provider.onMessage(handleMessage);

    const unsubState = provider.onConnectionStateChange((state) => {
      setConnectionState(state);

      if (state === 'connected') {
        console.log('WebSocket connected, joining workflow room');
        provider.joinRoom('workflow', workflowId);
      } else if (state === 'disconnected') {
        console.log('WebSocket disconnected');
      } else if (state === 'reconnecting') {
        console.log('WebSocket reconnecting...');
      }
    });

    const unsubError = provider.onError((error) => {
      console.error('WebSocket error:', error);
      showNotification(`WebSocket error: ${error.message}`, 'error');
    });

    // Connect
    provider.connect().catch((error) => {
      console.error('WebSocket connection failed:', error);
    });

    // Cleanup on unmount or when dependencies change
    return () => {
      unsubMessage();
      unsubState();
      unsubError();

      if (providerRef.current) {
        providerRef.current.leaveRoom();
        providerRef.current.disconnect();
        providerRef.current = null;
      }
    };
  }, [workflowId, token, enabled, handleMessage, showNotification]);

  return {
    isConnected: connectionState === 'connected',
    connectionState,
    NotificationComponent: React.createElement(
      Snackbar,
      {
        open: notification.open,
        autoHideDuration: 5000,
        onClose: hideNotification,
        anchorOrigin: { vertical: 'bottom', horizontal: 'right' },
      },
      React.createElement(
        Alert,
        {
          onClose: hideNotification,
          severity: notification.severity,
          sx: { width: '100%' },
        },
        notification.message
      )
    ),
  };
};
