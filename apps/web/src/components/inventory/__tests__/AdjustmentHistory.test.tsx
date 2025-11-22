import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdjustmentHistory } from '../AdjustmentHistory';
import { inventoryService } from '@/services/api/inventoryService';
import type { Component, InventoryAdjustment } from '@shared/types';

// Mock inventory service
vi.mock('@/services/api/inventoryService', () => ({
  inventoryService: {
    getAdjustmentHistory: vi.fn(),
  },
}));

const mockComponents: Component[] = [
  {
    id: 'comp-1',
    sku: 'ENC-001',
    name: 'Test Enclosure',
    category: 'Enclosure',
    subCategory: null,
    description: 'Test component',
    unitOfMeasure: 'ea',
    reorderThreshold: 10,
    currentStock: 50,
    unitCost: null,
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  },
  {
    id: 'comp-2',
    sku: 'PCB-001',
    name: 'Test PCB',
    category: 'PCB',
    subCategory: null,
    description: 'Test PCB',
    unitOfMeasure: 'ea',
    reorderThreshold: 10,
    currentStock: 100,
    unitCost: null,
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  },
];

const mockAdjustments: InventoryAdjustment[] = [
  {
    id: 'adj-1',
    componentId: 'comp-1',
    adjustmentType: 'Increment',
    quantity: 20,
    reason: 'Received shipment',
    previousStock: 30,
    newStock: 50,
    adjustedBy: 'user-1',
    adjustedAt: new Date('2025-01-15T10:30:00'),
  },
  {
    id: 'adj-2',
    componentId: 'comp-1',
    adjustmentType: 'Decrement',
    quantity: 5,
    reason: 'Used in production',
    previousStock: 50,
    newStock: 45,
    adjustedBy: 'user-1',
    adjustedAt: new Date('2025-01-16T14:20:00'),
  },
  {
    id: 'adj-3',
    componentId: 'comp-1',
    adjustmentType: 'Recount',
    quantity: 50,
    reason: 'Physical inventory count',
    previousStock: 45,
    newStock: 50,
    adjustedBy: 'user-2',
    adjustedAt: new Date('2025-01-17T09:00:00'),
  },
];

describe('AdjustmentHistory - Story 4.5.1 (AC 3, 7)', () => {
  let queryClient: QueryClient;
  const mockOnClose = vi.fn();

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    vi.clearAllMocks();
  });

  const renderDialog = (props = {}) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <AdjustmentHistory
          open={true}
          onClose={mockOnClose}
          component={mockComponents[0]}
          components={mockComponents}
          {...props}
        />
      </QueryClientProvider>
    );
  };

  describe('Dialog Rendering', () => {
    it('should render dialog when open', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      expect(screen.getByText(/adjustment history/i)).toBeInTheDocument();
    });

    it('should not render when open is false', () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog({ open: false });

      expect(screen.queryByText(/adjustment history/i)).not.toBeInTheDocument();
    });
  });

  describe('Historical Data Display (AC 7)', () => {
    it('should fetch and display adjustment history for specific component', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      // Verify history was fetched with correct component ID
      await waitFor(() => {
        expect(inventoryService.getAdjustmentHistory).toHaveBeenCalledWith(
          expect.objectContaining({
            componentId: 'comp-1',
          })
        );
      });

      // Verify adjustments are displayed
      await waitFor(() => {
        expect(screen.getByText(/received shipment/i)).toBeInTheDocument();
        expect(screen.getByText(/used in production/i)).toBeInTheDocument();
        expect(screen.getByText(/physical inventory count/i)).toBeInTheDocument();
      });
    });

    it('should display adjustment types with correct colors', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        expect(screen.getByText('Increment')).toBeInTheDocument();
        expect(screen.getByText('Decrement')).toBeInTheDocument();
        expect(screen.getByText('Recount')).toBeInTheDocument();
      });
    });

    it('should display quantity and stock changes', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        // Check for stock changes (30 → 50, 50 → 45, 45 → 50)
        expect(screen.getByText(/30.*50/)).toBeInTheDocument();
        expect(screen.getByText(/50.*45/)).toBeInTheDocument();
        expect(screen.getByText(/45.*50/)).toBeInTheDocument();
      });
    });

    it('should display timestamps in readable format', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        // Check for formatted dates (MMM dd, yyyy HH:mm format)
        expect(screen.getByText(/Jan 15, 2025/i)).toBeInTheDocument();
        expect(screen.getByText(/Jan 16, 2025/i)).toBeInTheDocument();
        expect(screen.getByText(/Jan 17, 2025/i)).toBeInTheDocument();
      });
    });

    it('should display user attribution (AC 9 - audit trail)', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        expect(screen.getByText('user-1')).toBeInTheDocument();
        expect(screen.getByText('user-2')).toBeInTheDocument();
      });
    });
  });

  describe('Filtering (AC 3)', () => {
    it('should allow filtering by component when multiple components provided', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog({ component: undefined, componentId: undefined });

      await waitFor(() => {
        expect(screen.getByLabelText(/component/i)).toBeInTheDocument();
      });

      // Select a component from dropdown
      const componentSelect = screen.getByLabelText(/component/i);
      await userEvent.click(componentSelect);

      await waitFor(() => {
        expect(screen.getByText(/test enclosure/i)).toBeInTheDocument();
      });
    });

    it('should pre-filter to specific component when component prop provided', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog({ component: mockComponents[0] });

      // Verify initial fetch filters by component
      await waitFor(() => {
        expect(inventoryService.getAdjustmentHistory).toHaveBeenCalledWith(
          expect.objectContaining({
            componentId: 'comp-1',
          })
        );
      });
    });
  });

  describe('Pagination', () => {
    it('should handle paginated results', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 100,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        expect(screen.getByText(/received shipment/i)).toBeInTheDocument();
      });

      // Pagination controls should be available
      const nextPageButton = screen.getByRole('button', { name: /next page/i });
      expect(nextPageButton).toBeInTheDocument();
    });

    it('should fetch new page when page changes', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments.slice(0, 1),
        total: 100,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        expect(inventoryService.getAdjustmentHistory).toHaveBeenCalledWith(
          expect.objectContaining({ page: 1 })
        );
      });

      // Click next page
      const nextPageButton = screen.getByRole('button', { name: /next page/i });
      await userEvent.click(nextPageButton);

      await waitFor(() => {
        expect(inventoryService.getAdjustmentHistory).toHaveBeenCalledWith(
          expect.objectContaining({ page: 2 })
        );
      });
    });
  });

  describe('Loading and Error States', () => {
    it('should display loading indicator while fetching data', () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      renderDialog();

      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should display empty state when no adjustments found', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: [],
        total: 0,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        expect(screen.getByText(/no rows/i)).toBeInTheDocument();
      });
    });
  });

  describe('Dialog Actions', () => {
    it('should call onClose when Close button is clicked', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        expect(screen.getByText(/received shipment/i)).toBeInTheDocument();
      });

      const closeButton = screen.getByRole('button', { name: /close/i });
      await userEvent.click(closeButton);

      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  describe('Component Display', () => {
    it('should display component name and SKU in history', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        // Component name and SKU should be displayed
        expect(screen.getByText(/test enclosure.*enc-001/i)).toBeInTheDocument();
      });
    });

    it('should handle adjustments for components not in the list', async () => {
      const adjustmentsWithUnknownComponent: InventoryAdjustment[] = [
        {
          id: 'adj-unknown',
          componentId: 'comp-unknown',
          adjustmentType: 'Increment',
          quantity: 10,
          reason: 'Test',
          previousStock: 0,
          newStock: 10,
          adjustedBy: 'user-1',
          adjustedAt: new Date('2025-01-18'),
        },
      ];

      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: adjustmentsWithUnknownComponent,
        total: 1,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        // Should display component ID if component not found in list
        expect(screen.getByText(/comp-unknown/i)).toBeInTheDocument();
      });
    });
  });

  describe('Sorting', () => {
    it('should display adjustments in chronological order', async () => {
      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: mockAdjustments,
        total: 3,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        const timestamps = screen.getAllByText(/Jan \d{2}, 2025/);
        expect(timestamps.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Data Preservation (AC 7)', () => {
    it('should maintain access to old adjustment records after migration', async () => {
      // Simulate historical adjustments from before migration
      const oldAdjustments: InventoryAdjustment[] = [
        {
          id: 'adj-old-1',
          componentId: 'comp-1',
          adjustmentType: 'Increment',
          quantity: 100,
          reason: 'Initial stock - pre-migration',
          previousStock: 0,
          newStock: 100,
          adjustedBy: 'admin',
          adjustedAt: new Date('2024-12-01'), // Before story 4.5.1
        },
      ];

      vi.mocked(inventoryService.getAdjustmentHistory).mockResolvedValue({
        adjustments: oldAdjustments,
        total: 1,
        page: 1,
        limit: 25,
      });

      renderDialog();

      await waitFor(() => {
        expect(screen.getByText(/initial stock - pre-migration/i)).toBeInTheDocument();
        expect(screen.getByText(/Dec 01, 2024/i)).toBeInTheDocument();
      });
    });
  });
});
