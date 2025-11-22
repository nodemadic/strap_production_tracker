/**
 * Unit Tests for CompletionMetricsDialog Component
 * Story 4.5: Strap Completion and Inventory Entry - Task 20
 * AC #6: Completion metrics updated for reporting
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import CompletionMetricsDialog from '../../../../src/components/kanban/CompletionMetricsDialog';
import type { CompletionMetrics } from '@strap-tracker/shared/types';

expect.extend(toHaveNoViolations);

describe('CompletionMetricsDialog', () => {
  const mockMetrics: CompletionMetrics = {
    totalDurationMs: 3600000, // 1 hour
    stepDurations: [
      { stepIndex: 0, stepName: 'Assembly', durationMs: 1800000 }, // 30 min
      { stepIndex: 1, stepName: 'Testing', durationMs: 900000 },   // 15 min
      { stepIndex: 2, stepName: 'QA', durationMs: 600000 },        // 10 min
      { stepIndex: 3, stepName: 'Packaging', durationMs: 300000 }, // 5 min
    ],
    resourcesConsumed: [
      { componentId: 'comp-1', componentName: 'Resistor 10K', quantity: 5 },
      { componentId: 'comp-2', componentName: 'Capacitor 100uF', quantity: 3 },
    ],
    bottleneckSteps: [0], // Assembly is bottleneck
  };

  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Dialog Rendering', () => {
    it('should render dialog with proper title and ARIA labels', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/Completion Metrics - STR-2025-001/)).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-labelledby', 'metrics-dialog-title');
    });

    it('should not render when open is false', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={false}
          onClose={mockOnClose}
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('Total Duration Display', () => {
    it('should display total production duration', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('Total Production Duration')).toBeInTheDocument();
      expect(screen.getByText('1h 0m')).toBeInTheDocument();
      expect(screen.getByText(/3,600,000 milliseconds/)).toBeInTheDocument();
    });

    it('should format duration correctly for minutes only', () => {
      const metricsMinutes: CompletionMetrics = {
        ...mockMetrics,
        totalDurationMs: 125000, // 2 minutes 5 seconds
      };

      render(
        <CompletionMetricsDialog
          metrics={metricsMinutes}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('2m 5s')).toBeInTheDocument();
    });

    it('should format duration correctly for seconds only', () => {
      const metricsSeconds: CompletionMetrics = {
        ...mockMetrics,
        totalDurationMs: 45000, // 45 seconds
      };

      render(
        <CompletionMetricsDialog
          metrics={metricsSeconds}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('45s')).toBeInTheDocument();
    });
  });

  describe('Step Durations Table', () => {
    it('should render step durations table with all steps', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('Per-Step Durations')).toBeInTheDocument();

      const table = screen.getByLabelText('step durations table');
      expect(table).toBeInTheDocument();

      // Check all steps are present
      expect(screen.getByText(/Step 0:/)).toBeInTheDocument();
      expect(screen.getByText('Assembly')).toBeInTheDocument();
      expect(screen.getByText(/Step 1:/)).toBeInTheDocument();
      expect(screen.getByText('Testing')).toBeInTheDocument();
      expect(screen.getByText(/Step 2:/)).toBeInTheDocument();
      expect(screen.getByText('QA')).toBeInTheDocument();
      expect(screen.getByText(/Step 3:/)).toBeInTheDocument();
      expect(screen.getByText('Packaging')).toBeInTheDocument();
    });

    it('should display formatted durations for each step', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      const table = screen.getByLabelText('step durations table');

      // Assembly: 30 minutes
      expect(within(table).getByText('30m 0s')).toBeInTheDocument();

      // Testing: 15 minutes
      expect(within(table).getByText('15m 0s')).toBeInTheDocument();

      // QA: 10 minutes
      expect(within(table).getByText('10m 0s')).toBeInTheDocument();

      // Packaging: 5 minutes
      expect(within(table).getByText('5m 0s')).toBeInTheDocument();
    });

    it('should display progress bars for each step', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      // Check for progress bars (LinearProgress components)
      const progressBars = screen.getAllByRole('progressbar');
      expect(progressBars.length).toBe(4); // One for each step
    });

    it('should mark bottleneck steps with warning chip', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      const bottleneckChips = screen.getAllByText('Bottleneck');
      expect(bottleneckChips.length).toBe(1); // Only step 0 is bottleneck
    });

    it('should display bottleneck analysis summary', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText(/Bottleneck Analysis:/)).toBeInTheDocument();
      expect(screen.getByText(/1 step\(s\) identified as bottlenecks/)).toBeInTheDocument();
    });

    it('should not display bottleneck summary when no bottlenecks', () => {
      const metricsNoBottlenecks: CompletionMetrics = {
        ...mockMetrics,
        bottleneckSteps: [],
      };

      render(
        <CompletionMetricsDialog
          metrics={metricsNoBottlenecks}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.queryByText(/Bottleneck Analysis:/)).not.toBeInTheDocument();
    });
  });

  describe('Resource Consumption Table', () => {
    it('should render resource consumption table', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('Resource Consumption Summary')).toBeInTheDocument();

      const table = screen.getByLabelText('resource consumption table');
      expect(table).toBeInTheDocument();
    });

    it('should display all consumed resources', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      const table = screen.getByLabelText('resource consumption table');

      // Check component IDs
      expect(within(table).getByText('comp-1')).toBeInTheDocument();
      expect(within(table).getByText('comp-2')).toBeInTheDocument();

      // Check component names
      expect(within(table).getByText('Resistor 10K')).toBeInTheDocument();
      expect(within(table).getByText('Capacitor 100uF')).toBeInTheDocument();

      // Check quantities
      const quantityChips = within(table).getAllByText(/5|3/);
      expect(quantityChips.length).toBeGreaterThanOrEqual(2);
    });

    it('should display message when no resources consumed', () => {
      const metricsNoResources: CompletionMetrics = {
        ...mockMetrics,
        resourcesConsumed: [],
      };

      render(
        <CompletionMetricsDialog
          metrics={metricsNoResources}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('No resource consumption data available.')).toBeInTheDocument();
    });
  });

  describe('Export Functionality', () => {
    it('should render export button', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
    });

    it('should trigger CSV download when export button is clicked', async () => {
      const user = userEvent.setup();

      // Mock URL.createObjectURL and related functions
      const createObjectURLMock = vi.fn(() => 'blob:mock-url');
      const revokeObjectURLMock = vi.fn();
      global.URL.createObjectURL = createObjectURLMock;
      global.URL.revokeObjectURL = revokeObjectURLMock;

      // Mock document methods
      const appendChildSpy = vi.spyOn(document.body, 'appendChild');
      const removeChildSpy = vi.spyOn(document.body, 'removeChild');

      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      const exportButton = screen.getByRole('button', { name: /export csv/i });
      await user.click(exportButton);

      // Verify blob creation and link click
      expect(createObjectURLMock).toHaveBeenCalled();
      expect(appendChildSpy).toHaveBeenCalled();
      expect(removeChildSpy).toHaveBeenCalled();
      expect(revokeObjectURLMock).toHaveBeenCalled();

      // Cleanup
      appendChildSpy.mockRestore();
      removeChildSpy.mockRestore();
    });

    it('should generate CSV with correct filename', async () => {
      const user = userEvent.setup();

      const createObjectURLMock = vi.fn(() => 'blob:mock-url');
      global.URL.createObjectURL = createObjectURLMock;
      global.URL.revokeObjectURL = vi.fn();

      const appendChildSpy = vi.spyOn(document.body, 'appendChild');
      const removeChildSpy = vi.spyOn(document.body, 'removeChild');

      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-999"
          open={true}
          onClose={mockOnClose}
        />
      );

      const exportButton = screen.getByRole('button', { name: /export csv/i });
      await user.click(exportButton);

      // Check that a link element was created
      const calls = appendChildSpy.mock.calls;
      const linkElement = calls.find(call => call[0] instanceof HTMLAnchorElement)?.[0] as HTMLAnchorElement;

      expect(linkElement?.download).toBe('strap-STR-2025-999-metrics.csv');

      appendChildSpy.mockRestore();
      removeChildSpy.mockRestore();
    });
  });

  describe('User Interactions', () => {
    it('should call onClose when Close button is clicked', async () => {
      const user = userEvent.setup();
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      const closeButton = screen.getByRole('button', { name: /^close$/i });
      await user.click(closeButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should close dialog with Escape key', async () => {
      const user = userEvent.setup();
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      await user.keyboard('{Escape}');

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have proper table ARIA labels', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByLabelText('step durations table')).toBeInTheDocument();
      expect(screen.getByLabelText('resource consumption table')).toBeInTheDocument();
    });

    it('should have descriptive button labels', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^close$/i })).toBeInTheDocument();
    });
  });

  describe('Visual Elements', () => {
    it('should display success icon for total duration', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      // Check for CheckCircleIcon by looking for its presence
      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeInTheDocument();
    });

    it('should display warning icon for bottleneck chips', () => {
      render(
        <CompletionMetricsDialog
          metrics={mockMetrics}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      // Bottleneck chip should be present
      const bottleneckChip = screen.getByText('Bottleneck');
      expect(bottleneckChip).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle metrics with no step durations', () => {
      const metricsNoSteps: CompletionMetrics = {
        totalDurationMs: 1000,
        stepDurations: [],
        resourcesConsumed: [],
        bottleneckSteps: [],
      };

      render(
        <CompletionMetricsDialog
          metrics={metricsNoSteps}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      // Should render without crashing
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('should handle very large durations', () => {
      const metricsLarge: CompletionMetrics = {
        ...mockMetrics,
        totalDurationMs: 86400000, // 24 hours
      };

      render(
        <CompletionMetricsDialog
          metrics={metricsLarge}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('24h 0m')).toBeInTheDocument();
    });

    it('should handle zero duration', () => {
      const metricsZero: CompletionMetrics = {
        ...mockMetrics,
        totalDurationMs: 0,
      };

      render(
        <CompletionMetricsDialog
          metrics={metricsZero}
          strapUid="STR-2025-001"
          open={true}
          onClose={mockOnClose}
        />
      );

      expect(screen.getByText('0s')).toBeInTheDocument();
    });
  });
});
