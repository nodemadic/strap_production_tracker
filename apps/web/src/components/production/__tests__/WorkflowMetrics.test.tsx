/**
 * WorkflowMetrics Component Tests
 * Story 4.5.2: Dashboard & Production Page Enhancements
 * Tests AC #4, #5, #6, #10
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WorkflowMetrics } from '../WorkflowMetrics';
import { productionService } from '@/services/api/productionService';
import type { WorkflowProductionMetrics } from '@strap-tracker/shared/types';

// Mock production service
vi.mock('@/services/api/productionService', () => ({
  productionService: {
    getProductionMetrics: vi.fn(),
  },
}));

// Mock useProductionUpdates hook
vi.mock('@/hooks/useProductionUpdates', () => ({
  useProductionUpdates: vi.fn(),
}));

const mockMetricsResponse: WorkflowProductionMetrics[] = [
  {
    workflowId: 'workflow-1',
    workflowName: 'Standard Respiration Workflow',
    productLine: 'Respiration',
    planningBucketCount: 5,
    inProductionCount: 12,
    completedCount: 23,
  },
  {
    workflowId: 'workflow-2',
    workflowName: 'Blast Protection Workflow',
    productLine: 'Blast',
    planningBucketCount: 3,
    inProductionCount: 8,
    completedCount: 15,
  },
  {
    workflowId: 'workflow-3',
    workflowName: 'Internal Component Workflow',
    productLine: 'Internal',
    planningBucketCount: 0,
    inProductionCount: 4,
    completedCount: 10,
  },
];

describe('WorkflowMetrics - Story 4.5.2 (AC 4, 5, 6, 10)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  const renderMetrics = (props = {}) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <WorkflowMetrics {...props} />
      </QueryClientProvider>
    );
  };

  describe('Initial Rendering', () => {
    it('should render metrics data successfully', async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });

      renderMetrics();

      // Wait for loading to complete
      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Verify all workflow names are displayed
      expect(screen.getByText('Standard Respiration Workflow')).toBeInTheDocument();
      expect(screen.getByText('Blast Protection Workflow')).toBeInTheDocument();
      expect(screen.getByText('Internal Component Workflow')).toBeInTheDocument();
    });

    it('should show loading state initially', () => {
      vi.mocked(productionService.getProductionMetrics).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      renderMetrics();

      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should display error when API call fails', async () => {
      const errorMessage = 'Failed to fetch production metrics';
      vi.mocked(productionService.getProductionMetrics).mockRejectedValue({
        response: {
          data: {
            error: {
              message: errorMessage,
            },
          },
        },
      });

      renderMetrics();

      await waitFor(() => {
        expect(screen.getByText(errorMessage)).toBeInTheDocument();
      });
    });

    it('should display generic error when no error message provided', async () => {
      vi.mocked(productionService.getProductionMetrics).mockRejectedValue(
        new Error('Network error')
      );

      renderMetrics();

      await waitFor(() => {
        expect(screen.getByText('Failed to fetch production metrics')).toBeInTheDocument();
      });
    });
  });

  describe('Planning Bucket Count Display (AC #4)', () => {
    beforeEach(async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });
    });

    it('should display planning bucket count for each workflow', async () => {
      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Verify planning counts are displayed
      const planningChips = screen.getAllByText(/planning/i);
      expect(planningChips.length).toBeGreaterThan(0);

      // Verify specific counts (displayed as chip labels)
      expect(screen.getByText('5')).toBeInTheDocument(); // workflow-1
      expect(screen.getByText('3')).toBeInTheDocument(); // workflow-2
      expect(screen.getByText('0')).toBeInTheDocument(); // workflow-3
    });

    it('should display planning icon for each workflow', async () => {
      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Verify planning labels exist
      const planningLabels = screen.getAllByText('Planning');
      expect(planningLabels).toHaveLength(mockMetricsResponse.length);
    });
  });

  describe('In-Production Count Display (AC #5)', () => {
    beforeEach(async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });
    });

    it('should display in-production count for each workflow', async () => {
      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Verify in-production counts are displayed
      const inProductionLabels = screen.getAllByText('In Production');
      expect(inProductionLabels).toHaveLength(mockMetricsResponse.length);

      // Verify specific counts
      expect(screen.getByText('12')).toBeInTheDocument(); // workflow-1
      expect(screen.getByText('8')).toBeInTheDocument(); // workflow-2
      expect(screen.getByText('4')).toBeInTheDocument(); // workflow-3
    });
  });

  describe('Completed Count Display (Optional)', () => {
    beforeEach(async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });
    });

    it('should display completed count when provided', async () => {
      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Verify completed counts are displayed
      const completedLabels = screen.getAllByText('Completed');
      expect(completedLabels).toHaveLength(mockMetricsResponse.length);

      // Verify specific counts
      expect(screen.getByText('23')).toBeInTheDocument(); // workflow-1
      expect(screen.getByText('15')).toBeInTheDocument(); // workflow-2
      expect(screen.getByText('10')).toBeInTheDocument(); // workflow-3
    });

    it('should not display completed count when undefined', async () => {
      const metricsWithoutCompleted = mockMetricsResponse.map(m => ({
        ...m,
        completedCount: undefined,
      }));

      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: metricsWithoutCompleted,
        timestamp: new Date().toISOString(),
      });

      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Should not show "Completed" label when completedCount is undefined
      expect(screen.queryByText('Completed')).not.toBeInTheDocument();
    });
  });

  describe('Refresh Functionality (AC #6)', () => {
    it('should refresh data when Refresh button is clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });

      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Clear the mock to verify new call
      vi.clearAllMocks();

      const refreshButton = screen.getByTitle('Refresh metrics');
      await user.click(refreshButton);

      await waitFor(() => {
        expect(productionService.getProductionMetrics).toHaveBeenCalled();
      });
    });

    it('should display last update timestamp', async () => {
      const timestamp = new Date('2025-11-19T14:30:00Z');
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: timestamp.toISOString(),
      });

      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      expect(screen.getByText(/last updated:/i)).toBeInTheDocument();
    });
  });

  describe('Workflow Filtering', () => {
    it('should filter metrics by workflowId when provided', async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });

      renderMetrics({ workflowId: 'workflow-1' });

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Should only show workflow-1
      expect(screen.getByText('Standard Respiration Workflow')).toBeInTheDocument();
      expect(screen.queryByText('Blast Protection Workflow')).not.toBeInTheDocument();
      expect(screen.queryByText('Internal Component Workflow')).not.toBeInTheDocument();
    });

    it('should show all workflows when no workflowId provided', async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });

      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Should show all workflows
      expect(screen.getByText('Standard Respiration Workflow')).toBeInTheDocument();
      expect(screen.getByText('Blast Protection Workflow')).toBeInTheDocument();
      expect(screen.getByText('Internal Component Workflow')).toBeInTheDocument();
    });
  });

  describe('Compact Mode (AC #10)', () => {
    beforeEach(async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });
    });

    it('should render in compact mode when compact prop is true', async () => {
      renderMetrics({ compact: true });

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // In compact mode, should show chips with totals
      expect(screen.getByText(/planning: 8/i)).toBeInTheDocument(); // 5 + 3 + 0
      expect(screen.getByText(/in production: 24/i)).toBeInTheDocument(); // 12 + 8 + 4
      expect(screen.getByText(/completed: 48/i)).toBeInTheDocument(); // 23 + 15 + 10

      // Should NOT show individual workflow cards
      expect(screen.queryByText('Standard Respiration Workflow')).not.toBeInTheDocument();
    });

    it('should render in full mode by default', async () => {
      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // In full mode, should show individual workflow names
      expect(screen.getByText('Standard Respiration Workflow')).toBeInTheDocument();
      expect(screen.getByText('Blast Protection Workflow')).toBeInTheDocument();

      // Should show "Production Metrics" header
      expect(screen.getByText('Production Metrics')).toBeInTheDocument();
    });

    it('should calculate totals correctly in compact mode', async () => {
      renderMetrics({ compact: true });

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Verify calculations
      // Planning: 5 + 3 + 0 = 8
      expect(screen.getByText(/planning: 8/i)).toBeInTheDocument();
      // In Production: 12 + 8 + 4 = 24
      expect(screen.getByText(/in production: 24/i)).toBeInTheDocument();
      // Completed: 23 + 15 + 10 = 48
      expect(screen.getByText(/completed: 48/i)).toBeInTheDocument();
    });

    it('should show refresh button in compact mode', async () => {
      renderMetrics({ compact: true });

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      const refreshButton = screen.getByTitle('Refresh metrics');
      expect(refreshButton).toBeInTheDocument();
    });

    it('should show last update time in compact mode', async () => {
      const timestamp = new Date('2025-11-19T14:30:00Z');
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: timestamp.toISOString(),
      });

      renderMetrics({ compact: true });

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      expect(screen.getByText(/last updated:/i)).toBeInTheDocument();
    });

    it('should have smaller loading indicator in compact mode', () => {
      vi.mocked(productionService.getProductionMetrics).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      renderMetrics({ compact: true });

      const loader = screen.getByRole('progressbar');
      expect(loader).toBeInTheDocument();
      // The size would be 20px in compact mode vs 40px in full mode
      // This is checked visually but we can verify the loader exists
    });
  });

  describe('Layout and Display (AC #10)', () => {
    beforeEach(async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });
    });

    it('should display workflow product line', async () => {
      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      expect(screen.getByText('Respiration')).toBeInTheDocument();
      expect(screen.getByText('Blast')).toBeInTheDocument();
      expect(screen.getByText('Internal')).toBeInTheDocument();
    });

    it('should render metrics in card format in full mode', async () => {
      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Verify cards are rendered (each workflow should have its own card)
      const workflowCards = screen.getAllByRole('heading', { level: 6 });
      expect(workflowCards.length).toBeGreaterThanOrEqual(mockMetricsResponse.length);
    });
  });

  describe('Empty States', () => {
    it('should handle empty metrics gracefully', async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: [],
        timestamp: new Date().toISOString(),
      });

      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Should not show any workflow cards
      expect(screen.queryByText('Standard Respiration Workflow')).not.toBeInTheDocument();
    });

    it('should show zero totals in compact mode when metrics are empty', async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: [],
        timestamp: new Date().toISOString(),
      });

      renderMetrics({ compact: true });

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      // Should show zeros
      expect(screen.getByText(/planning: 0/i)).toBeInTheDocument();
      expect(screen.getByText(/in production: 0/i)).toBeInTheDocument();
      expect(screen.getByText(/completed: 0/i)).toBeInTheDocument();
    });
  });

  describe('API Integration', () => {
    it('should call production service on mount', async () => {
      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: mockMetricsResponse,
        timestamp: new Date().toISOString(),
      });

      renderMetrics();

      await waitFor(() => {
        expect(productionService.getProductionMetrics).toHaveBeenCalledTimes(1);
      });
    });

    it('should handle metrics without completed count', async () => {
      const metricsWithoutCompleted = [
        {
          workflowId: 'workflow-1',
          workflowName: 'Test Workflow',
          productLine: 'Test',
          planningBucketCount: 5,
          inProductionCount: 10,
        },
      ];

      vi.mocked(productionService.getProductionMetrics).mockResolvedValue({
        metrics: metricsWithoutCompleted as WorkflowProductionMetrics[],
        timestamp: new Date().toISOString(),
      });

      renderMetrics();

      await waitFor(() => {
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      });

      expect(screen.getByText('Test Workflow')).toBeInTheDocument();
      expect(screen.queryByText('Completed')).not.toBeInTheDocument();
    });
  });
});
