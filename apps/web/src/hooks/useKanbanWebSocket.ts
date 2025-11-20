import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useKanbanStore } from '../stores/kanbanStore';
import { Snackbar, Alert } from '@mui/material';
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
  KanbanWebSocketEvent,
} from '@strap-tracker/shared/types';

interface UseKanbanWebSocketOptions {
  workflowId: string | null;
  token: string | null;
  enabled?: boolean;
}

export const useKanbanWebSocket = ({ workflowId, token, enabled = true }: UseKanbanWebSocketOptions) => {
  const socketRef = useRef<Socket | null>(null);
  const applyRealtimeUpdate = useKanbanStore(state => state.applyRealtimeUpdate);
  const updateStrapPCB = useKanbanStore(state => state.updateStrapPCB);
  const handleStepExecutionEvent = useKanbanStore(state => state.handleStepExecutionEvent);
  const handleCompletionEvent = useKanbanStore(state => state.handleCompletionEvent);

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

  const showNotification = (message: string, severity: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    setNotification({ open: true, message, severity });
  };

  const hideNotification = () => {
    setNotification(prev => ({ ...prev, open: false }));
  };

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

    // Listen for PCB assignment event - Story 4.3
    socket.on('strap.pcb_assigned', (event: StrapPCBAssignedEvent) => {
      console.log('Received strap.pcb_assigned event:', event);
      // Update the strap in store with PCB data from event
      if (event.pcb) {
        updateStrapPCB(event.strapUid, event.pcb);
      } else {
        console.warn('PCB data missing from strap.pcb_assigned event');
      }
    });

    // Story 4.4: Step Execution Event Listeners (AC #7)
    socket.on('strap.step.completed', (event: StrapStepCompletedEvent) => {
      console.log('Received strap.step.completed event:', event);
      handleStepExecutionEvent(event);
      showNotification(
        `Step completed on ${event.strapUid} by ${event.completedBy}`,
        'success'
      );
    });

    socket.on('strap.blocked', (event: StrapBlockedEvent) => {
      console.log('Received strap.blocked event:', event);
      handleStepExecutionEvent(event);
      showNotification(
        `Strap ${event.strapUid} blocked by ${event.blockedBy}: ${event.reason}`,
        'warning'
      );
    });

    socket.on('strap.unblocked', (event: StrapUnblockedEvent) => {
      console.log('Received strap.unblocked event:', event);
      handleStepExecutionEvent(event);
      showNotification(
        `Strap ${event.strapUid} unblocked by ${event.unblockedBy}`,
        'success'
      );
    });

    socket.on('strap.step.skipped', (event: StrapStepSkippedEvent) => {
      console.log('Received strap.step.skipped event:', event);
      handleStepExecutionEvent(event);
      showNotification(
        `Step skipped on ${event.strapUid} by ${event.skippedBy}`,
        'info'
      );
    });

    socket.on('strap.step.undone', (event: StrapStepUndoneEvent) => {
      console.log('Received strap.step.undone event:', event);
      handleStepExecutionEvent(event);
      showNotification(
        `Step undone on ${event.strapUid} by ${event.undoneBy}`,
        'warning'
      );
    });

    // Story 4.5: Completion Event Listeners (AC #1, #6, #7)
    socket.on('strap.completed', (event: StrapCompletedEvent) => {
      console.log('Received strap.completed event:', event);
      handleCompletionEvent(event);

      // Format metrics summary for notification (AC #6)
      const durationMinutes = Math.round((event.metrics?.totalDurationMs || 0) / 60000);
      const metricsText = event.metrics
        ? ` - Duration: ${durationMinutes}m`
        : '';

      showNotification(
        `Strap ${event.strapUid} completed by ${event.completedBy}${metricsText}`,
        'success'
      );
    });

    socket.on('strap.quarantined', (event: StrapQuarantinedEvent) => {
      console.log('Received strap.quarantined event:', event);
      handleCompletionEvent(event);
      showNotification(
        `Strap ${event.strapUid} quarantined: ${event.reason}`,
        'warning'
      );
    });

    // Story 4.5.3 Dev Note ISSUE 1: Status Change Event Listener
    socket.on('strap.status.changed', (event: any) => {
      console.log('Received strap.status.changed event:', event);

      // Get the current filters to check if strap should be removed
      const { straps, columns, filters } = useKanbanStore.getState();
      const strap = straps.get(event.strapUid);

      if (strap) {
        // Update the strap status
        strap.status = event.newStatus;
        straps.set(event.strapUid, strap);

        // Check if strap should be removed from view based on filters
        if (filters?.status && filters.status.length > 0) {
          if (!filters.status.includes(event.newStatus)) {
            // Remove from column if it doesn't match filter
            const currentStepIndex = strap.currentStepIndex;
            const column = columns.get(currentStepIndex) || [];
            const updatedColumn = column.filter(id => id !== event.strapUid);
            columns.set(currentStepIndex, updatedColumn);
            console.log(`Removed strap ${event.strapUid} from view - status ${event.newStatus} doesn't match filter`);
          }
        }

        // Force a re-render by updating the store
        useKanbanStore.setState({ straps, columns });
      }

      showNotification(
        `Strap ${event.strapUid} status changed from ${event.previousStatus} to ${event.newStatus}`,
        'info'
      );
    });

    // Cleanup on unmount or when dependencies change
    return () => {
      if (socket) {
        socket.emit('leave-workflow', workflowId);
        socket.disconnect();
      }
    };
  }, [workflowId, token, enabled, applyRealtimeUpdate, updateStrapPCB, handleStepExecutionEvent, handleCompletionEvent]);

  return {
    isConnected: socketRef.current?.connected ?? false,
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
