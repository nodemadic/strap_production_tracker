import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ComponentListPage } from '@/pages/Components/ComponentListPage';
import * as componentService from '@/services/api/componentService';

// Mock component service
vi.mock('@/services/api/componentService', () => ({
  getComponents: vi.fn(),
  deleteComponent: vi.fn(),
}));

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock window.confirm
global.confirm = vi.fn(() => true);

const mockComponents = [
  {
    id: '1',
    sku: 'ENC-001',
    name: 'Enclosure Type A',
    category: 'Enclosure',
    subCategory: 'Version D',
    unitOfMeasure: 'ea',
    currentStock: 100,
    reorderThreshold: 20,
    isActive: true,
    createdAt: '2025-10-21T00:00:00Z',
    updatedAt: '2025-10-21T00:00:00Z',
  },
  {
    id: '2',
    sku: 'PCB-001',
    name: 'PCB Board v2',
    category: 'PCB',
    subCategory: null,
    unitOfMeasure: 'ea',
    currentStock: 5,
    reorderThreshold: 10,
    isActive: true,
    createdAt: '2025-10-21T00:00:00Z',
    updatedAt: '2025-10-21T00:00:00Z',
  },
  {
    id: '3',
    sku: 'FIB-001',
    name: 'Fiber Cable 10m',
    category: 'Fiber',
    subCategory: null,
    unitOfMeasure: 'm',
    currentStock: 200,
    reorderThreshold: 50,
    isActive: true,
    createdAt: '2025-10-21T00:00:00Z',
    updatedAt: '2025-10-21T00:00:00Z',
  },
];

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{children}</BrowserRouter>
    </QueryClientProvider>
  );
};

describe('ComponentListPage Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();
  });

  it('should display loading state initially', () => {
    vi.mocked(componentService.getComponents).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<ComponentListPage />, { wrapper: createWrapper() });

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('should display component list after successful fetch', async () => {
    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: mockComponents,
      pagination: {
        total: 3,
        page: 1,
        limit: 25,
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // Verify components are displayed
    expect(screen.getByText('ENC-001')).toBeInTheDocument();
    expect(screen.getByText('Enclosure Type A')).toBeInTheDocument();
    expect(screen.getByText('PCB-001')).toBeInTheDocument();
    expect(screen.getByText('PCB Board v2')).toBeInTheDocument();
    expect(screen.getByText('FIB-001')).toBeInTheDocument();
    expect(screen.getByText('Fiber Cable 10m')).toBeInTheDocument();
  });

  it('should filter by category', async () => {
    const enclosureComponents = [mockComponents[0]];

    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: enclosureComponents,
      pagination: {
        total: 1,
        page: 1,
        limit: 25,
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // Find and interact with category filter
    const categorySelect = screen.getByLabelText(/category/i);
    fireEvent.mouseDown(categorySelect);

    const enclosureOption = await screen.findByText('Enclosure');
    fireEvent.click(enclosureOption);

    // Wait for filtered results
    await waitFor(() => {
      expect(componentService.getComponents).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'Enclosure',
        })
      );
    });
  });

  it('should handle search functionality', async () => {
    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: [mockComponents[0]],
      pagination: {
        total: 1,
        page: 1,
        limit: 25,
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // Find search input
    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: 'ENC-001' } });

    // Verify search is triggered
    await waitFor(() => {
      expect(componentService.getComponents).toHaveBeenCalledWith(
        expect.objectContaining({
          search: 'ENC-001',
        })
      );
    });
  });

  it('should support pagination', async () => {
    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: mockComponents,
      pagination: {
        total: 100,
        page: 1,
        limit: 25,
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // Verify pagination controls exist
    const paginationInfo = screen.getByText(/1–3 of 100/);
    expect(paginationInfo).toBeInTheDocument();
  });

  it('should navigate to create page when Create Component button is clicked', async () => {
    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: mockComponents,
      pagination: {
        total: 3,
        page: 1,
        limit: 25,
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    const createButton = screen.getByRole('button', { name: /create component/i });
    fireEvent.click(createButton);

    expect(mockNavigate).toHaveBeenCalledWith('/components/new');
  });

  it('should navigate to edit page when edit icon is clicked', async () => {
    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: mockComponents,
      pagination: {
        total: 3,
        page: 1,
        limit: 25,
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // Find edit buttons (there should be 3)
    const editButtons = screen.getAllByLabelText(/edit component/i);
    fireEvent.click(editButtons[0]);

    expect(mockNavigate).toHaveBeenCalledWith('/components/1/edit');
  });

  it('should handle delete action with confirmation', async () => {
    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: mockComponents,
      pagination: {
        total: 3,
        page: 1,
        limit: 25,
      },
    });

    vi.mocked(componentService.deleteComponent).mockResolvedValue(undefined);

    render(<ComponentListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // Find delete buttons
    const deleteButtons = screen.getAllByLabelText(/delete component/i);
    fireEvent.click(deleteButtons[0]);

    // Verify confirm was called
    expect(global.confirm).toHaveBeenCalled();

    // Wait for delete to be called
    await waitFor(() => {
      expect(componentService.deleteComponent).toHaveBeenCalledWith('1');
    });
  });

  it('should display error message on fetch failure', async () => {
    const errorMessage = 'Failed to fetch components';

    vi.mocked(componentService.getComponents).mockRejectedValue({
      response: {
        data: {
          error: {
            message: errorMessage,
          },
        },
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    // Wait for error to be displayed
    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it('should show low stock indicator for components below threshold', async () => {
    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: mockComponents,
      pagination: {
        total: 3,
        page: 1,
        limit: 25,
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // PCB-001 has currentStock (5) < reorderThreshold (10)
    // Should display low stock indicator
    const lowStockChips = screen.getAllByText(/low stock/i);
    expect(lowStockChips.length).toBeGreaterThan(0);
  });

  it('should open bulk import dialog when import button is clicked', async () => {
    vi.mocked(componentService.getComponents).mockResolvedValue({
      data: mockComponents,
      pagination: {
        total: 3,
        page: 1,
        limit: 25,
      },
    });

    render(<ComponentListPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    const importButton = screen.getByRole('button', { name: /bulk import/i });
    fireEvent.click(importButton);

    // Verify bulk import dialog is shown
    await waitFor(() => {
      expect(screen.getByText(/import components/i)).toBeInTheDocument();
    });
  });
});
