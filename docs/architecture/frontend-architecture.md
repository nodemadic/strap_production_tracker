# Frontend Architecture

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
│   ├── useWebSocket.ts
│   ├── useOptimisticUpdate.ts
│   ├── useDragDrop.ts
│   └── useKeyboardNav.ts
├── services/
│   ├── api/
│   └── websocket/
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
