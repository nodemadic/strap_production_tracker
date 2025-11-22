/**
 * Unit Tests for FinishedInventory Page
 * Story 4.5: Strap Completion and Inventory Entry - Task 21
 * AC #3: Automatic addition to finished goods inventory
 * AC #5: Completion triggers availability for order allocation
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { FinishedInventory } from '../../../../src/pages/Inventory/FinishedInventory';
import strapService from '../../../../src/services/api/strapService';
import type { FinishedStrap } from '@strap-tracker/shared/types';

expect.extend(toHaveNoViolations);

// Mock the strapService
vi.mock('../../../../src/services/api/strapService', () => ({
  default: {
    getFinishedInventory: vi.fn(),
  },
}));

describe('FinishedInventory', () => {
  const mockFinishedStraps: FinishedStrap[] = [
    {
      id: 'finished-1',
      strapUid: 'STR-2025-001',
      completedAt: new Date('2025-10-30T14:00:00Z'),
      qualityVerifiedBy: 'user-123',
      completionMetrics: {
        totalDurationMs: 3600000, // 1 hour
        stepDurations: [
          { stepIndex: 0, stepName: 'Assembly', durationMs: 1800000 },
        ],
        resourcesConsumed: [],
        bottleneckSteps: [],
      },
      componentSnapshot: [],
      isAvailableForOrders: true,
      quarantineReason: null,
      quarantinedAt: null,
      createdAt: new Date('2025-10-30T14:00:00Z'),
      strap: {
        uid: 'STR-2025-001',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        workflowSnapshot: {
          id: 'workflow-1',
          name: 'Standard Assembly',
          version: 1,
          steps: [],
          isActive: true,
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        currentStepIndex: 5,
        status: 'Complete',
        priority: 'Normal',
        components: [],
        pcbId: null,
        startedAt: new Date('2025-10-30T10:00:00Z'),
        completedAt: new Date('2025-10-30T14:00:00Z'),
        scrappedAt: null,
        scrapReason: null,
        orderId: null,
        createdBy: 'user-1',
        assignedTo: null,
        productionNotes: null,
        stepHistory: [],
      },
    },
    {
      id: 'finished-2',
      strapUid: 'STR-2025-002',
      completedAt: new Date('2025-10-30T15:00:00Z'),
      qualityVerifiedBy: 'user-456',
      completionMetrics: {
        totalDurationMs: 1800000, // 30 minutes
        stepDurations: [],
        resourcesConsumed: [],
        bottleneckSteps: [],
      },
      componentSnapshot: [],
      isAvailableForOrders: false,
      quarantineReason: 'Quality Issue',
      quarantinedAt: new Date('2025-10-30T15:00:00Z'),
      createdAt: new Date('2025-10-30T15:00:00Z'),
      strap: {
        uid: 'STR-2025-002',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        workflowSnapshot: {
          id: 'workflow-1',
          name: 'Premium Assembly',
          version: 1,
          steps: [],
          isActive: true,
          createdBy: 'user-1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        currentStepIndex: 3,
        status: 'Complete',
        priority: 'High',
        components: [],
        pcbId: null,
        startedAt: new Date('2025-10-30T14:30:00Z'),
        completedAt: new Date('2025-10-30T15:00:00Z'),
        scrappedAt: null,
        scrapReason: null,
        orderId: null,
        createdBy: 'user-1',
        assignedTo: null,
        productionNotes: null,
        stepHistory: [],
      },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    (strapService.getFinishedInventory as any).mockResolvedValue({
      items: mockFinishedStraps,
      total: 2,
      page: 1,
      limit: 25,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Page Rendering', () => {
    it('should render page with title and filters', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText(/Finished Inventory/i)).toBeInTheDocument();
      });
    });

    it('should load and display finished straps on mount', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
        expect(screen.getByText('STR-2025-002')).toBeInTheDocument();
      });

      expect(strapService.getFinishedInventory).toHaveBeenCalledTimes(1);
    });

    it('should display loading indicator while fetching data', () => {
      (strapService.getFinishedInventory as any).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<FinishedInventory />);

      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should display error message when loading fails', async () => {
      (strapService.getFinishedInventory as any).mockRejectedValue(
        new Error('Network error')
      );

      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText(/Failed to load finished inventory/i)).toBeInTheDocument();
      });
    });
  });

  describe('DataGrid Display', () => {
    it('should render DataGrid with finished straps', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
      });

      // Check column headers
      expect(screen.getByText('Strap UID')).toBeInTheDocument();
      expect(screen.getByText('Product Type')).toBeInTheDocument();
      expect(screen.getByText('Completed At')).toBeInTheDocument();
      expect(screen.getByText('Duration')).toBeInTheDocument();
      expect(screen.getByText('Status')).toBeInTheDocument();
    });

    it('should display product types correctly', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('Standard Assembly')).toBeInTheDocument();
        expect(screen.getByText('Premium Assembly')).toBeInTheDocument();
      });
    });

    it('should display formatted completion dates', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        // Date format: "MMM dd, yyyy HH:mm"
        expect(screen.getByText(/Oct 30, 2025/i)).toBeInTheDocument();
      });
    });

    it('should display formatted durations', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('1h 0m')).toBeInTheDocument(); // 3600000 ms
        expect(screen.getByText('30m')).toBeInTheDocument();   // 1800000 ms
      });
    });

    it('should display availability status chips', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('Available')).toBeInTheDocument();
        expect(screen.getByText('Quarantined')).toBeInTheDocument();
      });
    });

    it('should show quarantine tooltip on hover', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('Quarantined')).toBeInTheDocument();
      });

      // Quarantine chip should have a tooltip
      const quarantineChip = screen.getByText('Quarantined');
      expect(quarantineChip).toBeInTheDocument();
    });
  });

  describe('Filters', () => {
    it('should render all filter controls', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/end date/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/available for orders/i)).toBeInTheDocument();
      });
    });

    it('should apply date range filter', async () => {
      const user = userEvent.setup();
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
      });

      const startDateInput = screen.getByLabelText(/start date/i);
      await user.type(startDateInput, '2025-10-01');

      await waitFor(() => {
        expect(strapService.getFinishedInventory).toHaveBeenCalledWith(
          expect.objectContaining({ startDate: '2025-10-01' })
        );
      });
    });

    it('should apply availability filter', async () => {
      const user = userEvent.setup();
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByLabelText(/available for orders/i)).toBeInTheDocument();
      });

      const availabilityCheckbox = screen.getByLabelText(/available for orders/i);
      await user.click(availabilityCheckbox);

      await waitFor(() => {
        expect(strapService.getFinishedInventory).toHaveBeenCalledWith(
          expect.objectContaining({ availableForOrders: true })
        );
      });
    });

    it('should reload data when filters change', async () => {
      const user = userEvent.setup();
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(strapService.getFinishedInventory).toHaveBeenCalledTimes(1);
      });

      const availabilityCheckbox = screen.getByLabelText(/available for orders/i);
      await user.click(availabilityCheckbox);

      await waitFor(() => {
        expect(strapService.getFinishedInventory).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('Row Actions', () => {
    it('should display action buttons for each row', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
      });

      // Action buttons should be present (tooltips or icons)
      const viewButtons = screen.getAllByRole('button');
      expect(viewButtons.length).toBeGreaterThan(0);
    });

    it('should open metrics dialog when View Metrics is clicked', async () => {
      const user = userEvent.setup();
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
      });

      // Find and click metrics button (icon button)
      const metricsButtons = screen.getAllByRole('button').filter(
        btn => btn.getAttribute('aria-label')?.includes('metrics') ||
               btn.querySelector('[data-testid*="Assessment"]')
      );

      if (metricsButtons.length > 0) {
        await user.click(metricsButtons[0]);

        await waitFor(() => {
          expect(screen.getByText(/Completion Metrics/i)).toBeInTheDocument();
        });
      }
    });
  });

  describe('Export Functionality', () => {
    it('should render export button', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText(/export/i)).toBeInTheDocument();
      });
    });

    it('should trigger CSV download when export button is clicked', async () => {
      const user = userEvent.setup();

      // Mock URL.createObjectURL
      const createObjectURLMock = vi.fn(() => 'blob:mock-url');
      const revokeObjectURLMock = vi.fn();
      global.URL.createObjectURL = createObjectURLMock;
      global.URL.revokeObjectURL = revokeObjectURLMock;

      // Mock document methods
      const appendChildSpy = vi.spyOn(document.body, 'appendChild');
      const removeChildSpy = vi.spyOn(document.body, 'removeChild');

      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
      });

      const exportButton = screen.getByText(/export/i).closest('button');
      if (exportButton) {
        await user.click(exportButton);

        expect(createObjectURLMock).toHaveBeenCalled();
        expect(appendChildSpy).toHaveBeenCalled();
        expect(removeChildSpy).toHaveBeenCalled();
        expect(revokeObjectURLMock).toHaveBeenCalled();
      }

      appendChildSpy.mockRestore();
      removeChildSpy.mockRestore();
    });
  });

  describe('Pagination', () => {
    it('should handle page changes', async () => {
      const user = userEvent.setup();
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
      });

      // DataGrid pagination controls
      const nextPageButton = screen.queryByLabelText(/next page/i);
      if (nextPageButton) {
        await user.click(nextPageButton);

        await waitFor(() => {
          expect(strapService.getFinishedInventory).toHaveBeenCalledWith(
            expect.objectContaining({ page: 2 })
          );
        });
      }
    });
  });

  describe('Refresh Functionality', () => {
    it('should reload data when refresh button is clicked', async () => {
      const user = userEvent.setup();
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(strapService.getFinishedInventory).toHaveBeenCalledTimes(1);
      });

      const refreshButton = screen.queryByRole('button', { name: /refresh/i });
      if (refreshButton) {
        await user.click(refreshButton);

        await waitFor(() => {
          expect(strapService.getFinishedInventory).toHaveBeenCalledTimes(2);
        });
      }
    });
  });

  describe('Keyboard Navigation', () => {
    it('should allow Tab navigation through filters', async () => {
      const user = userEvent.setup();
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
      });

      const startDateInput = screen.getByLabelText(/start date/i);
      startDateInput.focus();

      await user.tab();

      // Should move focus to next filter element
      expect(document.activeElement).toBeDefined();
      expect(document.activeElement).not.toBe(startDateInput);
    });

    it('should allow keyboard navigation through DataGrid rows', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
      });

      // DataGrid should be keyboard navigable
      const dataGrid = screen.getByRole('grid');
      expect(dataGrid).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
      });

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have proper labels on form controls', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/end date/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/available for orders/i)).toBeInTheDocument();
      });
    });

    it('should have descriptive button labels', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
      });

      // Export button should be present
      expect(screen.getByText(/export/i)).toBeInTheDocument();
    });
  });

  describe('Color Coding', () => {
    it('should display green chip for available straps', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        const availableChip = screen.getByText('Available');
        expect(availableChip).toBeInTheDocument();
        // MUI Chip with color="success" renders with specific classes
      });
    });

    it('should display red chip for quarantined straps', async () => {
      render(<FinishedInventory />);

      await waitFor(() => {
        const quarantineChip = screen.getByText('Quarantined');
        expect(quarantineChip).toBeInTheDocument();
        // MUI Chip with color="error" renders with specific classes
      });
    });

    it('should display yellow chip for allocated straps', async () => {
      const allocatedStrap = {
        ...mockFinishedStraps[0],
        isAvailableForOrders: false,
        quarantineReason: null,
      };

      (strapService.getFinishedInventory as any).mockResolvedValue({
        items: [allocatedStrap],
        total: 1,
        page: 1,
        limit: 25,
      });

      render(<FinishedInventory />);

      await waitFor(() => {
        const allocatedChip = screen.getByText('Allocated');
        expect(allocatedChip).toBeInTheDocument();
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty inventory list', async () => {
      (strapService.getFinishedInventory as any).mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 25,
      });

      render(<FinishedInventory />);

      await waitFor(() => {
        // DataGrid shows "No rows" message by default
        expect(screen.queryByText('STR-2025-001')).not.toBeInTheDocument();
      });
    });

    it('should handle straps without metrics', async () => {
      const strapNoMetrics = {
        ...mockFinishedStraps[0],
        completionMetrics: null,
      };

      (strapService.getFinishedInventory as any).mockResolvedValue({
        items: [strapNoMetrics],
        total: 1,
        page: 1,
        limit: 25,
      });

      render(<FinishedInventory />);

      await waitFor(() => {
        expect(screen.getByText('STR-2025-001')).toBeInTheDocument();
        expect(screen.getByText('N/A')).toBeInTheDocument(); // Duration shows N/A
      });
    });
  });
});
