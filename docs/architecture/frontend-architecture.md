# Frontend Architecture

> **Note:** The frontend architecture has been updated to support the CQRS backend pattern with 202 Accepted responses for writes and WebSocket-driven updates. The WebSocket layer uses an abstracted provider pattern for environment parity.

## Component Architecture

### Component Organization
```text
src/
├── components/
│   ├── common/
│   │   ├── DataGrid/
│   │   ├── DragDropWrapper/
│   │   ├── StatusIndicator/
│   │   ├── QuickActionPanel/
│   │   └── DevBadge.tsx          # Development mode indicator
│   ├── kanban/
│   │   ├── KanbanBoard/
│   │   ├── KanbanCard/
│   │   ├── KanbanColumn/
│   │   └── StrapDetails/
│   ├── workflow/
│   │   ├── WorkflowCanvas/
│   │   ├── StepBlock/
│   │   ├── StepLibrary/
│   │   └── ConnectionLine/
│   ├── inventory/
│   │   ├── ComponentCard/
│   │   ├── StockAdjustment/
│   │   └── CompatibilityMatrix/
│   └── pcb/
│       ├── PCBKanban/
│       ├── SerialAssignment/
│       └── PCBHistory/
├── hooks/
│   ├── useWebSocket.ts           # WebSocket connection management
│   ├── useOptimisticUpdate.ts    # Optimistic UI updates for CQRS
│   ├── useDragDrop.ts
│   └── useKeyboardNav.ts
├── services/
│   ├── api/
│   │   ├── client.ts             # Axios client with 202 handling
│   │   └── strapService.ts
│   └── websocket/
│       ├── WebSocketProvider.tsx  # Context provider for WS
│       └── websocketService.ts    # Abstracted WS client
├── providers/
│   └── WebSocketContext.tsx       # WebSocket React context
└── stores/
    ├── kanbanStore.ts
    ├── workflowStore.ts
    └── inventoryStore.ts
```

### Component Template
```typescript
// Example: KanbanCard.tsx
import { FC, memo, useCallback } from 'react';
import { Card, CardContent, Chip, Typography } from '@mui/material';
import { useDraggable } from '@dnd-kit/core';
import { useStrapStore } from '@/stores/strapStore';
import { Strap } from '@/types';

interface KanbanCardProps {
  strap: Strap;
  onQuickAction: (action: string, strapId: string) => void;
}

export const KanbanCard: FC<KanbanCardProps> = memo(({ strap, onQuickAction }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: strap.uid,
    data: { type: 'strap', strap }
  });

  const updateStrap = useStrapStore(state => state.updateStrap);

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    opacity: isDragging ? 0.5 : 1,
  } : undefined;

  const handleDoubleClick = useCallback(() => {
    // Open inline details panel
  }, [strap.uid]);

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onDoubleClick={handleDoubleClick}
      className="kanban-card"
      data-testid={`strap-card-${strap.uid}`}
    >
      <CardContent>
        <Typography variant="h6">{strap.uid}</Typography>
        <Chip
          label={strap.priority}
          color={strap.priority === 'Urgent' ? 'error' : 'default'}
          size="small"
        />
        {strap.pcbId && (
          <Typography variant="caption">
            PCB: {strap.pcbSerialNumber}
          </Typography>
        )}
        <div className="elapsed-time">
          {formatElapsedTime(strap.currentStepStartedAt)}
        </div>
      </CardContent>
    </Card>
  );
});
```

## State Management Architecture

### State Structure
```typescript
// stores/kanbanStore.ts
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

interface KanbanState {
  straps: Map<string, Strap>;
  columns: Map<number, string[]>; // stepIndex -> strapIds
  activeWorkflow: string | null;
  filters: {
    productLine?: string;
    priority?: string;
    assignee?: string;
  };

  // Actions
  loadStraps: (workflowId: string) => Promise<void>;
  moveStrap: (strapId: string, toStep: number) => void;
  updateStrapOptimistic: (strapId: string, updates: Partial<Strap>) => void;
  reconcileFromServer: (strapId: string, serverData: Strap) => void;
  applyRealtimeUpdate: (update: StrapUpdate) => void;
}

export const useKanbanStore = create<KanbanState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      straps: new Map(),
      columns: new Map(),
      activeWorkflow: null,
      filters: {},

      loadStraps: async (workflowId) => {
        const straps = await strapService.getByWorkflow(workflowId);
        set(state => {
          state.straps.clear();
          state.columns.clear();

          straps.forEach(strap => {
            state.straps.set(strap.uid, strap);
            const column = state.columns.get(strap.currentStepIndex) || [];
            column.push(strap.uid);
            state.columns.set(strap.currentStepIndex, column);
          });

          state.activeWorkflow = workflowId;
        });
      },

      moveStrap: (strapId, toStep) => {
        set(state => {
          const strap = state.straps.get(strapId);
          if (!strap) return;

          // Optimistic update
          const fromColumn = state.columns.get(strap.currentStepIndex) || [];
          const toColumn = state.columns.get(toStep) || [];

          state.columns.set(
            strap.currentStepIndex,
            fromColumn.filter(id => id !== strapId)
          );
          toColumn.push(strapId);
          state.columns.set(toStep, toColumn);

          strap.currentStepIndex = toStep;
        });

        // API call in background
        strapService.advanceStep(strapId, toStep)
          .catch(() => {
            // Rollback on failure
            get().reconcileFromServer(strapId, /* original data */);
          });
      },

      // Additional methods...
    }))
  )
);
```

### State Management Patterns
- Optimistic updates for drag-drop operations
- Server reconciliation for consistency
- Subscription-based WebSocket updates
- Immer for immutable updates with mutable syntax
- Map-based storage for O(1) lookups

## Routing Architecture

### Route Organization
```text
src/
├── routes/
│   ├── index.tsx
│   ├── guards/
│   │   └── AuthGuard.tsx
│   └── layouts/
│       ├── MainLayout.tsx
│       └── ProductionLayout.tsx
├── pages/
│   ├── Dashboard/
│   ├── Production/
│   │   ├── Kanban/
│   │   └── Workflows/
│   ├── Inventory/
│   │   ├── Components/
│   │   └── PCBs/
│   └── Orders/
```

### Protected Route Pattern
```typescript
// routes/guards/AuthGuard.tsx
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

interface AuthGuardProps {
  requiredRole?: UserRole[];
  fallbackPath?: string;
}

export const AuthGuard: FC<AuthGuardProps> = ({
  requiredRole,
  fallbackPath = '/login'
}) => {
  const { user, isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to={fallbackPath} replace />;
  }

  if (requiredRole && !requiredRole.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
};
```

## Frontend Services Layer

### API Client Setup
```typescript
// services/api/client.ts
import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for auth
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired, try refresh or logout
      const refreshed = await useAuthStore.getState().refreshToken();
      if (refreshed) {
        return apiClient(error.config); // Retry original request
      }
    }

    // Show error notification
    showErrorNotification(error.response?.data?.error?.message);
    return Promise.reject(error);
  }
);
```

### Service Example
```typescript
// services/api/strapService.ts
import { apiClient } from './client';
import { Strap, StrapCreate, PCBAssignment } from '@/types';

class StrapService {
  async getByWorkflow(workflowId: string): Promise<Strap[]> {
    const { data } = await apiClient.get('/straps', {
      params: { workflowId, includeHistory: false }
    });
    return data.data;
  }

  async create(payload: StrapCreate): Promise<Strap> {
    const { data } = await apiClient.post('/straps', payload);
    return data;
  }

  async advanceStep(uid: string, notes?: string): Promise<Strap> {
    const { data } = await apiClient.post(`/straps/${uid}/advance`, { notes });
    return data;
  }

  async assignPCB(uid: string, assignment: PCBAssignment): Promise<Strap> {
    const { data } = await apiClient.post(`/straps/${uid}/assign-pcb`, assignment);
    return data;
  }

  async scrap(uid: string, reason: string, salvagePCB: boolean): Promise<void> {
    await apiClient.post(`/straps/${uid}/scrap`, { reason, salvagePCB });
  }
}

export const strapService = new StrapService();
```

## CQRS Pattern Support

The frontend handles the CQRS pattern where write operations return `202 Accepted` and updates arrive via WebSocket.

### API Client with 202 Handling

```typescript
// services/api/client.ts
import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for auth
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor handles 202 Accepted for CQRS writes
apiClient.interceptors.response.use(
  (response) => {
    // 202 Accepted means write is queued, update will arrive via WebSocket
    if (response.status === 202) {
      return {
        ...response,
        data: {
          ...response.data,
          _pending: true  // Flag for optimistic UI handling
        }
      };
    }
    return response;
  },
  async (error) => {
    if (error.response?.status === 401) {
      const refreshed = await useAuthStore.getState().refreshToken();
      if (refreshed) {
        return apiClient(error.config);
      }
    }
    showErrorNotification(error.response?.data?.error?.message);
    return Promise.reject(error);
  }
);
```

### Optimistic Updates Hook

```typescript
// hooks/useOptimisticUpdate.ts
import { useState, useCallback } from 'react';

interface OptimisticState<T> {
  data: T | null;
  pending: boolean;
  error: Error | null;
}

export function useOptimisticUpdate<T>(
  initialData: T | null,
  onWebSocketUpdate: (data: T) => void
) {
  const [state, setState] = useState<OptimisticState<T>>({
    data: initialData,
    pending: false,
    error: null
  });

  // Apply optimistic update immediately
  const applyOptimistic = useCallback((optimisticData: T) => {
    setState(prev => ({
      ...prev,
      data: optimisticData,
      pending: true,
      error: null
    }));
  }, []);

  // Called when WebSocket confirms the update
  const confirmUpdate = useCallback((confirmedData: T) => {
    setState(prev => ({
      ...prev,
      data: confirmedData,
      pending: false
    }));
    onWebSocketUpdate(confirmedData);
  }, [onWebSocketUpdate]);

  // Called when write fails (from DLQ or timeout)
  const revertUpdate = useCallback((error: Error, previousData: T) => {
    setState({
      data: previousData,
      pending: false,
      error
    });
  }, []);

  return {
    ...state,
    applyOptimistic,
    confirmUpdate,
    revertUpdate
  };
}
```

### Service Example with CQRS

```typescript
// services/api/strapService.ts - CQRS version
import { apiClient } from './client';
import { Strap, StrapCreate } from '@/types';

class StrapService {
  // READ operations return data directly
  async getByWorkflow(workflowId: string): Promise<Strap[]> {
    const { data } = await apiClient.get('/straps', {
      params: { workflowId }
    });
    return data.data;
  }

  // WRITE operations return 202 Accepted
  // Actual data arrives via WebSocket
  async create(payload: StrapCreate): Promise<{ queued: boolean }> {
    const { data, status } = await apiClient.post('/straps', payload);
    return {
      queued: status === 202,
      ...data
    };
  }

  async advanceStep(uid: string, notes?: string): Promise<{ queued: boolean }> {
    const { data, status } = await apiClient.post(`/straps/${uid}/advance`, { notes });
    return {
      queued: status === 202,
      ...data
    };
  }
}

export const strapService = new StrapService();
```

## WebSocket Architecture

The WebSocket layer is abstracted to work with both local development (`ws://`) and AWS production (API Gateway WebSocket).

### WebSocket Context Provider

```typescript
// providers/WebSocketContext.tsx
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/stores/authStore';

interface WebSocketMessage {
  type: string;
  data: any;
}

interface WebSocketContextValue {
  connected: boolean;
  subscribe: (room: string) => void;
  unsubscribe: (room: string) => void;
  onMessage: (handler: (msg: WebSocketMessage) => void) => () => void;
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const token = useAuthStore(state => state.token);

  // Determine WebSocket URL based on environment
  const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3001';

  useEffect(() => {
    if (!token) return;

    // Connect with JWT token
    const ws = new WebSocket(`${wsUrl}?token=${token}`);

    ws.onopen = () => {
      setConnected(true);
      console.log('WebSocket connected');
    };

    ws.onclose = () => {
      setConnected(false);
      console.log('WebSocket disconnected');
      // Implement reconnection logic
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    setSocket(ws);

    return () => {
      ws.close();
    };
  }, [token, wsUrl]);

  const subscribe = useCallback((room: string) => {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ action: 'subscribe', room }));
    }
  }, [socket]);

  const unsubscribe = useCallback((room: string) => {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ action: 'unsubscribe', room }));
    }
  }, [socket]);

  const onMessage = useCallback((handler: (msg: WebSocketMessage) => void) => {
    if (!socket) return () => {};

    const listener = (event: MessageEvent) => {
      try {
        const message = JSON.parse(event.data);
        handler(message);
      } catch (e) {
        console.error('Failed to parse WebSocket message:', e);
      }
    };

    socket.addEventListener('message', listener);
    return () => socket.removeEventListener('message', listener);
  }, [socket]);

  return (
    <WebSocketContext.Provider value={{ connected, subscribe, unsubscribe, onMessage }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocketContext() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocketContext must be used within WebSocketProvider');
  }
  return context;
}
```

### Store Integration with WebSocket

```typescript
// stores/kanbanStore.ts - WebSocket integration
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

interface KanbanState {
  straps: Map<string, Strap>;
  columns: Map<number, string[]>;
  pendingUpdates: Set<string>;  // Track optimistic updates

  // Actions
  loadStraps: (workflowId: string) => Promise<void>;
  moveStrapOptimistic: (strapId: string, toStep: number) => void;
  applyWebSocketUpdate: (update: StrapUpdate) => void;
}

export const useKanbanStore = create<KanbanState>()(
  immer((set, get) => ({
    straps: new Map(),
    columns: new Map(),
    pendingUpdates: new Set(),

    moveStrapOptimistic: (strapId, toStep) => {
      set(state => {
        const strap = state.straps.get(strapId);
        if (!strap) return;

        // Mark as pending
        state.pendingUpdates.add(strapId);

        // Optimistic column update
        const fromColumn = state.columns.get(strap.currentStepIndex) || [];
        const toColumn = state.columns.get(toStep) || [];

        state.columns.set(
          strap.currentStepIndex,
          fromColumn.filter(id => id !== strapId)
        );
        toColumn.push(strapId);
        state.columns.set(toStep, toColumn);

        // Optimistic strap update
        strap.currentStepIndex = toStep;
      });

      // API call (returns 202 Accepted)
      strapService.advanceStep(strapId).catch(() => {
        // Rollback handled via error WebSocket message
      });
    },

    // Called when WebSocket confirms the update
    applyWebSocketUpdate: (update) => {
      set(state => {
        switch (update.type) {
          case 'strap.created':
          case 'strap.updated':
          case 'strap.advanced':
            const strap = update.data;
            state.straps.set(strap.uid, strap);
            state.pendingUpdates.delete(strap.uid);
            // Rebuild columns from confirmed data
            rebuildColumns(state);
            break;

          case 'strap.error':
            // Handle failed write - revert optimistic update
            state.pendingUpdates.delete(update.data.uid);
            // Reload from server
            break;
        }
      });
    },
  }))
);
```

### Using WebSocket in Components

```typescript
// components/kanban/KanbanBoard.tsx
import { useEffect } from 'react';
import { useWebSocketContext } from '@/providers/WebSocketContext';
import { useKanbanStore } from '@/stores/kanbanStore';

export function KanbanBoard({ workflowId }: { workflowId: string }) {
  const { subscribe, unsubscribe, onMessage, connected } = useWebSocketContext();
  const applyWebSocketUpdate = useKanbanStore(state => state.applyWebSocketUpdate);
  const loadStraps = useKanbanStore(state => state.loadStraps);

  // Subscribe to workflow room on mount
  useEffect(() => {
    if (connected) {
      subscribe(`workflow-${workflowId}`);
      return () => unsubscribe(`workflow-${workflowId}`);
    }
  }, [workflowId, connected, subscribe, unsubscribe]);

  // Handle incoming WebSocket messages
  useEffect(() => {
    return onMessage((message) => {
      if (message.type.startsWith('strap.')) {
        applyWebSocketUpdate(message);
      }
    });
  }, [onMessage, applyWebSocketUpdate]);

  // Initial data load
  useEffect(() => {
    loadStraps(workflowId);
  }, [workflowId, loadStraps]);

  // ... render kanban columns
}
```

## Environment Configuration

```typescript
// Environment variables for frontend
VITE_API_URL=http://localhost:3000/api/v1    # Local: Express, AWS: API Gateway
VITE_WS_URL=ws://localhost:3001               # Local: ws server, AWS: API Gateway WS
```

| Environment | `VITE_API_URL` | `VITE_WS_URL` |
|-------------|----------------|---------------|
| Local Docker | `http://localhost:3000/api/v1` | `ws://localhost:3001` |
| AWS Dev | `https://api-dev.example.com/v1` | `wss://ws-dev.example.com` |
| AWS Prod | `https://api.example.com/v1` | `wss://ws.example.com` |
