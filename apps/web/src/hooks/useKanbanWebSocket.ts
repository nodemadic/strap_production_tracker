import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useKanbanStore } from '../stores/kanbanStore';
import { Snackbar, Alert } from '@mui/material';
import type {
  StrapMovedEvent,
  StrapUpdatedEvent,
  StrapCreatedEvent,
  StrapPCBAssignedEvent,
  StrapStepCompletedEvent,
  StrapBlockedEvent,
  StrapUnblockedEvent,
  StrapStepSkippedEvent,
  StrapStepUndoneEvent,
  StrapCompletedEvent,
  StrapQuarantinedEvent,
  Strap,
} from '@strap-tracker/shared/types';

interface UseKanbanWebSocketOptions {
  workflowId: string | null;
  token: string | null;
  enabled?: boolean;
}

// WebSocket URL from environment (defaults to localhost for local dev with noop broadcaster)
const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';

/**
 * WebSocket message structure from API Gateway
 */
interface WebSocketMessage {
  event: string;
  data: unknown;
}

export const useKanbanWebSocket = ({ workflowId, token, enabled = true }: UseKanbanWebSocketOptions) => {
  const wsRef = useRef<WebSocket | null>(null);
  const retryCountRef = useRef(0);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyRealtimeUpdate = useKanbanStore(state => state.applyRealtimeUpdate);
  const updateStrapPCB = useKanbanStore(state => state.updateStrapPCB);
  const handleStepExecutionEvent = useKanbanStore(state => state.handleStepExecutionEvent);
  const handleCompletionEvent = useKanbanStore(state => state.handleCompletionEvent);

  // State for toast notifications
  const [notification, setNotification] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'info' | 'warning' | 'error';
  }>({
    open: false,
    message: '',
    severity: 'info',
  });

  // Connection state
  const [isConnected, setIsConnected] = useState(false);

  const showNotification = useCallback((message: string, severity: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    setNotification({ open: true, message, severity });
  }, []);

  const hideNotification = useCallback(() => {
    setNotification(prev => ({ ...prev, open: false }));
  }, []);

  /**
   * Handle incoming WebSocket events
   */
  const handleEvent = useCallback((eventType: string, eventData: unknown) => {
    console.log(`Received ${eventType} event:`, eventData);

    switch (eventType) {
      case 'strap.moved':
        applyRealtimeUpdate(eventData as StrapMovedEvent);
        break;

      case 'strap.updated':
        applyRealtimeUpdate(eventData as StrapUpdatedEvent);
        break;

      case 'strap.created': {
        const createdEvent = eventData as StrapCreatedEvent;
        // Add new strap to the board
        const { straps, columns, filters, workflowId: currentWorkflowId } = useKanbanStore.getState();

        // Only add if strap belongs to current workflow
        if (createdEvent.strap && createdEvent.strap.workflowId === currentWorkflowId) {
          // Check if strap passes current filters
          const matchesFilters = !filters?.status ||
            filters.status.length === 0 ||
            filters.status.includes(createdEvent.strap.status);

          if (matchesFilters) {
            straps.set(createdEvent.strap.uid, createdEvent.strap as Strap);
            const stepIndex = createdEvent.strap.currentStepIndex;
            const column = columns.get(stepIndex) || [];
            column.push(createdEvent.strap.uid);
            columns.set(stepIndex, column);
            useKanbanStore.setState({ straps, columns });
          }
        }
        showNotification(`New strap ${createdEvent.strap?.uid} created`, 'info');
        break;
      }

      case 'strap.scrapped': {
        const scrappedEvent = eventData as { data: { uid: string; scrapReason: string; performedBy: string } };
        const { straps, columns } = useKanbanStore.getState();
        const strapUid = scrappedEvent.data?.uid;

        if (strapUid) {
          const strap = straps.get(strapUid);
          if (strap) {
            // Remove from current column
            const column = columns.get(strap.currentStepIndex) || [];
            const updatedColumn = column.filter(id => id !== strapUid);
            columns.set(strap.currentStepIndex, updatedColumn);

            // Update strap status
            strap.status = 'Scrapped' as any;
            straps.set(strapUid, strap);

            useKanbanStore.setState({ straps, columns });
          }
          showNotification(`Strap ${strapUid} scrapped: ${scrappedEvent.data?.scrapReason}`, 'warning');
        }
        break;
      }

      case 'strap.batch.created': {
        const batchEvent = eventData as { count: number; uids: string[]; workflowId: string };
        showNotification(`Batch created: ${batchEvent.count} new straps`, 'info');
        // Note: Individual strap.created events will populate the board
        break;
      }

      case 'strap.bulk-scrapped': {
        const bulkEvent = eventData as {
          data: {
            results: Array<{ uid: string; success: boolean }>;
            successCount: number;
            failureCount: number;
            performedBy: string;
          }
        };
        const { straps, columns } = useKanbanStore.getState();

        // Remove scrapped straps from view
        bulkEvent.data?.results?.forEach(result => {
          if (result.success) {
            const strap = straps.get(result.uid);
            if (strap) {
              const column = columns.get(strap.currentStepIndex) || [];
              const updatedColumn = column.filter(id => id !== result.uid);
              columns.set(strap.currentStepIndex, updatedColumn);
              strap.status = 'Scrapped' as any;
              straps.set(result.uid, strap);
            }
          }
        });

        useKanbanStore.setState({ straps, columns });
        showNotification(
          `Bulk scrap: ${bulkEvent.data?.successCount} succeeded, ${bulkEvent.data?.failureCount} failed`,
          bulkEvent.data?.failureCount > 0 ? 'warning' : 'info'
        );
        break;
      }

      case 'strap.unscrapped': {
        const unscrappedEvent = eventData as {
          data: {
            uid: string;
            restoredStatus: string;
            restoredStepIndex: number;
            performedBy: string;
          }
        };
        const { straps, columns, filters } = useKanbanStore.getState();
        const strapUid = unscrappedEvent.data?.uid;

        if (strapUid) {
          const strap = straps.get(strapUid);
          if (strap) {
            // Update strap status and step
            strap.status = unscrappedEvent.data.restoredStatus as any;
            strap.currentStepIndex = unscrappedEvent.data.restoredStepIndex;
            straps.set(strapUid, strap);

            // Add to appropriate column if matches filters
            const matchesFilters = !filters?.status ||
              filters.status.length === 0 ||
              filters.status.includes(strap.status);

            if (matchesFilters) {
              const column = columns.get(strap.currentStepIndex) || [];
              if (!column.includes(strapUid)) {
                column.push(strapUid);
                columns.set(strap.currentStepIndex, column);
              }
            }

            useKanbanStore.setState({ straps, columns });
          }
          showNotification(`Strap ${strapUid} restored to ${unscrappedEvent.data?.restoredStatus}`, 'success');
        }
        break;
      }

      case 'strap.pcb_assigned': {
        const pcbEvent = eventData as StrapPCBAssignedEvent;
        if (pcbEvent.pcb) {
          updateStrapPCB(pcbEvent.strapUid, pcbEvent.pcb);
        } else {
          console.warn('PCB data missing from strap.pcb_assigned event');
        }
        break;
      }

      case 'strap.step.completed': {
        const stepEvent = eventData as StrapStepCompletedEvent;
        handleStepExecutionEvent(stepEvent);
        showNotification(
          `Step completed on ${stepEvent.strapUid} by ${stepEvent.completedBy}`,
          'success'
        );
        break;
      }

      case 'strap.blocked': {
        const blockedEvent = eventData as StrapBlockedEvent;
        handleStepExecutionEvent(blockedEvent);
        showNotification(
          `Strap ${blockedEvent.strapUid} blocked by ${blockedEvent.blockedBy}: ${blockedEvent.reason}`,
          'warning'
        );
        break;
      }

      case 'strap.unblocked': {
        const unblockedEvent = eventData as StrapUnblockedEvent;
        handleStepExecutionEvent(unblockedEvent);
        showNotification(
          `Strap ${unblockedEvent.strapUid} unblocked by ${unblockedEvent.unblockedBy}`,
          'success'
        );
        break;
      }

      case 'strap.step.skipped': {
        const skippedEvent = eventData as StrapStepSkippedEvent;
        handleStepExecutionEvent(skippedEvent);
        showNotification(
          `Step skipped on ${skippedEvent.strapUid} by ${skippedEvent.skippedBy}`,
          'info'
        );
        break;
      }

      case 'strap.step.undone': {
        const undoneEvent = eventData as StrapStepUndoneEvent;
        handleStepExecutionEvent(undoneEvent);
        showNotification(
          `Step undone on ${undoneEvent.strapUid} by ${undoneEvent.undoneBy}`,
          'warning'
        );
        break;
      }

      case 'strap.completed': {
        const completedEvent = eventData as StrapCompletedEvent;
        handleCompletionEvent(completedEvent);

        // Format metrics summary for notification
        const metrics = (completedEvent as any).metrics;
        const durationMinutes = Math.round((metrics?.totalDurationMs || 0) / 60000);
        const metricsText = metrics ? ` - Duration: ${durationMinutes}m` : '';

        showNotification(
          `Strap ${completedEvent.strapUid} completed by ${completedEvent.completedBy}${metricsText}`,
          'success'
        );
        break;
      }

      case 'strap.quarantined': {
        const quarantinedEvent = eventData as StrapQuarantinedEvent;
        handleCompletionEvent(quarantinedEvent);
        showNotification(
          `Strap ${quarantinedEvent.strapUid} quarantined: ${quarantinedEvent.reason}`,
          'warning'
        );
        break;
      }

      case 'strap.status.changed': {
        const statusEvent = eventData as any;
        console.log('Received strap.status.changed event:', statusEvent);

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
        console.warn('Unknown event type:', eventType);
    }
  }, [applyRealtimeUpdate, updateStrapPCB, handleStepExecutionEvent, handleCompletionEvent, showNotification]);

  useEffect(() => {
    // Don't connect if disabled, no workflow, or no token
    if (!enabled || !workflowId || !token) {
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
      console.log('Connecting to WebSocket...');

      // Connect with token in query string (required by API Gateway)
      const ws = new WebSocket(`${wsUrl}?token=${token}`);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('WebSocket connected');
        retryCountRef.current = 0;
        setIsConnected(true);

        // Send joinRoom action (API Gateway uses message-based routing)
        ws.send(JSON.stringify({
          action: 'joinRoom',
          roomId: `workflow:${workflowId}`,
        }));
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WebSocketMessage;

          if (message.event && message.data) {
            handleEvent(message.event, message.data);
          } else {
            console.warn('Received message without event/data structure:', message);
          }
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      ws.onclose = (event) => {
        console.log('WebSocket disconnected', { code: event.code, reason: event.reason });
        setIsConnected(false);
        wsRef.current = null;

        // Reconnect with exponential backoff (unless component is unmounting)
        if (enabled) {
          const delay = Math.min(1000 * Math.pow(2, retryCountRef.current), 30000);
          console.log(`Reconnecting in ${delay}ms...`);

          reconnectTimeoutRef.current = setTimeout(() => {
            retryCountRef.current++;
            connectWebSocket();
          }, delay);
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    };

    connectWebSocket();

    // Cleanup
    return () => {
      clearReconnectTimeout();
      if (wsRef.current) {
        // Send leaveRoom before disconnecting
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ action: 'leaveRoom' }));
        }
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [workflowId, token, enabled, handleEvent]);

  return {
    isConnected,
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
