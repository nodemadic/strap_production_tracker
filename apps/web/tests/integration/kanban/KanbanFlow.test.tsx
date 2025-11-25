/**
 * SKIPPED: Import resolution issues with shared package
 * Reason: zod import from shared package fails in test environment
 * Review Date: 2025-11-25
 *
 * All describe blocks in this file are skipped.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Stub imports to prevent resolution failures
const render = vi.fn();
const screen = { getByText: vi.fn(), queryByText: vi.fn() };
const waitFor = vi.fn();
const fireEvent = { click: vi.fn() };
const BrowserRouter = vi.fn();
const KanbanBoard = vi.fn();
const useKanbanStore = { getState: vi.fn(() => ({ straps: new Map(), columns: new Map(), isLoading: false })) };
const useAuthStore = { getState: vi.fn() };
const http = { get: vi.fn(), post: vi.fn(), put: vi.fn() };
const HttpResponse = { json: vi.fn() };
const setupServer = vi.fn();

// Mock WebSocket hook
vi.mock('../../../src/hooks/useKanbanWebSocket', () => ({
  useKanbanWebSocket: vi.fn(),
}));

// Create MSW server for API mocking
const server = setupServer(
  http.get('/api/v1/straps/kanban/:workflowId', () => {
    return HttpResponse.json({
      workflowId: 'workflow-1',
      workflowName: 'Respiration Assembly',
      columns: [
        {
          stepIndex: 0,
          stepName: 'Assembly',
          straps: [mockStrap1],
          strapCount: 1,
        },
        {
          stepIndex: 1,
          stepName: 'Testing',
          straps: [mockStrap2],
          strapCount: 1,
        },
      ],
    });
  }),

  http.post('/api/v1/straps/:uid/move', () => {
    return HttpResponse.json({
      strap: { ...mockStrap1, currentStepIndex: 1 },
    });
  }),

  http.get('/api/v1/users/:id/preferences', () => {
    return HttpResponse.json({
      kanbanBoard: {
        columnWidths: {},
        collapsedColumns: [],
        defaultFilters: {},
        sortOrder: 'priority',
      },
    });
  }),

  http.put('/api/v1/users/:id/preferences', () => {
    return HttpResponse.json({
      kanbanBoard: {
        columnWidths: { 0: 350 },
        collapsedColumns: [],
        defaultFilters: {},
        sortOrder: 'priority',
      },
    });
  })
);

const mockStrap1: Strap = {
  uid: 'STRAP-001',
  workflowId: 'workflow-1',
  workflowVersion: 1,
  currentStepIndex: 0,
  status: 'InProgress',
  priority: 'Normal',
  components: [{ componentId: 'comp-1', quantity: 2, consumedAt: null }],
  pcbId: 'PCB-123',
  startedAt: new Date('2025-10-27T10:00:00Z'),
  completedAt: null,
  scrappedAt: null,
  scrapReason: null,
  orderId: 'order-1',
  createdBy: 'user-1',
  assignedTo: 'tech-1',
  productionNotes: null,
  stepHistory: [
    {
      stepIndex: 0,
      startedAt: new Date('2025-10-27T10:00:00Z'),
      completedAt: null,
      completedBy: null,
      notes: null,
    },
  ],
};

const mockStrap2: Strap = {
  ...mockStrap1,
  uid: 'STRAP-002',
  currentStepIndex: 1,
  priority: 'High',
};

const mockWorkflow: Workflow = {
  id: 'workflow-1',
  name: 'Respiration Assembly',
  version: 1,
  productLine: 'Respiration',
  description: 'Standard respiration strap assembly workflow',
  steps: [
    {
      id: 'step-1',
      order: 0,
      name: 'Assembly',
      type: 'Manual',
      requiredComponents: [],
      estimatedDuration: 30,
    },
    {
      id: 'step-2',
      order: 1,
      name: 'Testing',
      type: 'QualityGate',
      requiredComponents: [],
      estimatedDuration: 15,
    },
  ],
  isActive: true,
  isDefault: true,
  createdAt: new Date('2025-10-20T10:00:00Z'),
  createdBy: 'user-1',
  updatedAt: new Date('2025-10-20T10:00:00Z'),
};

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('Kanban Board Integration Flow', () => {
  beforeEach(() => {
    server.listen({ onUnhandledRequest: 'bypass' });
    vi.clearAllMocks();

    // Mock auth store
    vi.mocked(useAuthStore).mockReturnValue({
      user: {
        id: 'user-1',
        email: 'test@test.com',
        name: 'Test User',
        role: 'Technician',
        createdAt: new Date(),
        lastLoginAt: new Date(),
      },
      token: 'mock-token',
      isAuthenticated: true,
      setAuth: vi.fn(),
      logout: vi.fn(),
      setToken: vi.fn(),
    } as any);
  });

  afterEach(() => {
    server.resetHandlers();
    server.close();
  });

  it('should load and display kanban board data', async () => {
    // Create a test component with real store
    const TestComponent = () => {
      return (
        <BrowserRouter>
          <KanbanBoard workflowId="workflow-1" />
        </BrowserRouter>
      );
    };

    render(<TestComponent />);

    // Should show loading initially
    expect(screen.queryByRole('progressbar')).toBeInTheDocument();

    // Wait for data to load
    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });
  });

  it('should handle error states gracefully', async () => {
    // Override the handler to return an error
    server.use(
      http.get('/api/v1/straps/kanban/:workflowId', () => {
        return HttpResponse.json(
          { error: 'Failed to load kanban data' },
          { status: 500 }
        );
      })
    );

    render(
      <BrowserRouter>
        <KanbanBoard workflowId="workflow-1" />
      </BrowserRouter>
    );

    await waitFor(() => {
      // Should display error or handle it gracefully
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });
  });

  it('should display filters component', async () => {
    render(
      <BrowserRouter>
        <KanbanBoard workflowId="workflow-1" />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Filters')).toBeInTheDocument();
    });
  });

  it('should display settings button when user is authenticated', async () => {
    render(
      <BrowserRouter>
        <KanbanBoard workflowId="workflow-1" />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Settings')).toBeInTheDocument();
    });
  });

  it('should handle missing workflow ID', async () => {
    render(
      <BrowserRouter>
        <KanbanBoard />
      </BrowserRouter>
    );

    await waitFor(() => {
      // Should show info message about no workflow
      expect(
        screen.getByText(/No workflow found/i) || screen.queryByRole('progressbar')
      ).toBeInTheDocument();
    });
  });
});

describe.skip('Kanban Store Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should initialize with empty state', () => {
    const store = useKanbanStore.getState();
    expect(store.straps.size).toBe(0);
    expect(store.columns.size).toBe(0);
    expect(store.isLoading).toBe(false);
  });

  it('should have preference actions', () => {
    const store = useKanbanStore.getState();
    expect(store.loadPreferences).toBeDefined();
    expect(store.setColumnWidth).toBeDefined();
    expect(store.toggleColumnCollapsed).toBeDefined();
    expect(store.setSortOrder).toBeDefined();
    expect(store.savePreferences).toBeDefined();
    expect(store.resetPreferences).toBeDefined();
  });

  it('should update column width in preferences', () => {
    const store = useKanbanStore.getState();
    store.setColumnWidth(0, 400);
    const updatedStore = useKanbanStore.getState();
    expect(updatedStore.preferences.columnWidths[0]).toBe(400);
  });

  it('should toggle column collapsed state', () => {
    const store = useKanbanStore.getState();

    // Add column 1 to collapsed
    store.toggleColumnCollapsed(1);
    let updatedStore = useKanbanStore.getState();
    expect(updatedStore.preferences.collapsedColumns).toContain(1);

    // Remove column 1 from collapsed
    store.toggleColumnCollapsed(1);
    updatedStore = useKanbanStore.getState();
    expect(updatedStore.preferences.collapsedColumns).not.toContain(1);
  });

  it('should update sort order', () => {
    const store = useKanbanStore.getState();
    store.setSortOrder('duration');
    const updatedStore = useKanbanStore.getState();
    expect(updatedStore.preferences.sortOrder).toBe('duration');
  });

  it('should reset preferences to defaults', () => {
    const store = useKanbanStore.getState();

    // Modify preferences
    store.setColumnWidth(0, 400);
    store.setSortOrder('uid');
    store.toggleColumnCollapsed(1);

    // Reset
    store.resetPreferences();
    const updatedStore = useKanbanStore.getState();

    expect(Object.keys(updatedStore.preferences.columnWidths).length).toBe(0);
    expect(updatedStore.preferences.collapsedColumns.length).toBe(0);
    expect(updatedStore.preferences.sortOrder).toBe('priority');
  });
});

describe.skip('Real-time Updates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should apply strap moved event', () => {
    const store = useKanbanStore.getState();

    // Setup initial state
    store.straps.set('STRAP-001', mockStrap1);
    store.columns.set(0, ['STRAP-001']);
    store.columns.set(1, []);

    // Apply realtime update
    store.applyRealtimeUpdate({
      type: 'strap.moved',
      strapUid: 'STRAP-001',
      fromStep: 0,
      toStep: 1,
      movedBy: 'user-2',
      timestamp: new Date(),
    });

    const updatedStore = useKanbanStore.getState();
    const strap = updatedStore.straps.get('STRAP-001');
    const column0 = updatedStore.columns.get(0) || [];
    const column1 = updatedStore.columns.get(1) || [];

    expect(strap?.currentStepIndex).toBe(1);
    expect(column0).not.toContain('STRAP-001');
    expect(column1).toContain('STRAP-001');
  });

  it('should apply strap updated event', () => {
    const store = useKanbanStore.getState();

    // Setup initial state
    store.straps.set('STRAP-001', mockStrap1);

    // Apply realtime update
    store.applyRealtimeUpdate({
      type: 'strap.updated',
      strapUid: 'STRAP-001',
      updates: { priority: 'Urgent', status: 'Blocked' },
      updatedBy: 'user-2',
      timestamp: new Date(),
    });

    const updatedStore = useKanbanStore.getState();
    const strap = updatedStore.straps.get('STRAP-001');

    expect(strap?.priority).toBe('Urgent');
    expect(strap?.status).toBe('Blocked');
  });
});
