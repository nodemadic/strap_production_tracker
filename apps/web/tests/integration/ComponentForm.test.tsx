import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ComponentForm } from '@/components/ComponentForm';
import * as componentService from '@/services/api/componentService';
import { ComponentCategory } from '@shared/types';

// Mock component service
vi.mock('@/services/api/componentService', () => ({
  createComponent: vi.fn(),
  updateComponent: vi.fn(),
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

const mockComponent = {
  id: '1',
  sku: 'ENC-001',
  name: 'Enclosure Type A',
  category: ComponentCategory.Enclosure,
  subCategory: 'Version D',
  description: 'Test enclosure',
  unitOfMeasure: 'ea',
  currentStock: 100,
  reorderThreshold: 20,
  unitCost: 15.5,
  isActive: true,
  createdAt: '2025-10-21T00:00:00Z',
  updatedAt: '2025-10-21T00:00:00Z',
};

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

describe('ComponentForm Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNavigate.mockClear();
  });

  describe('Create Mode', () => {
    it('should render create form with empty fields', () => {
      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      expect(screen.getByLabelText(/sku/i)).toHaveValue('');
      expect(screen.getByLabelText(/^name/i)).toHaveValue('');
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });

    it('should display validation errors for required fields', async () => {
      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      // Wait for validation errors
      await waitFor(() => {
        expect(screen.getByText(/sku is required/i)).toBeInTheDocument();
        expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      });
    });

    it('should successfully create a component with valid data', async () => {
      const user = userEvent.setup();

      vi.mocked(componentService.createComponent).mockResolvedValue({
        id: '1',
        sku: 'TEST-001',
        name: 'Test Component',
        category: ComponentCategory.Enclosure,
        unitOfMeasure: 'ea',
        reorderThreshold: 10,
        currentStock: 0,
        isActive: true,
        createdAt: '2025-10-21T00:00:00Z',
        updatedAt: '2025-10-21T00:00:00Z',
      });

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      // Fill in required fields
      const skuInput = screen.getByLabelText(/sku/i);
      const nameInput = screen.getByLabelText(/^name/i);
      const unitInput = screen.getByLabelText(/unit of measure/i);

      await user.clear(skuInput);
      await user.type(skuInput, 'TEST-001');

      await user.clear(nameInput);
      await user.type(nameInput, 'Test Component');

      await user.clear(unitInput);
      await user.type(unitInput, 'ea');

      // Submit form
      const saveButton = screen.getByRole('button', { name: /save/i });
      await user.click(saveButton);

      // Verify create was called
      await waitFor(() => {
        expect(componentService.createComponent).toHaveBeenCalledWith(
          expect.objectContaining({
            sku: 'TEST-001',
            name: 'Test Component',
            unitOfMeasure: 'ea',
          })
        );
      });

      // Verify navigation after success
      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/components');
      });
    });

    it('should validate SKU length', async () => {
      const user = userEvent.setup();

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      const skuInput = screen.getByLabelText(/sku/i);
      await user.type(skuInput, 'A'.repeat(101)); // 101 characters

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText(/sku must be less than 100 characters/i)).toBeInTheDocument();
      });
    });

    it('should validate reorder threshold is non-negative', async () => {
      const user = userEvent.setup();

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      const thresholdInput = screen.getByLabelText(/reorder threshold/i);
      await user.clear(thresholdInput);
      await user.type(thresholdInput, '-5');

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText(/reorder threshold must be 0 or greater/i)).toBeInTheDocument();
      });
    });

    it('should handle hierarchical category selection', async () => {
      const user = userEvent.setup();

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      // Select category
      const categorySelect = screen.getByLabelText(/^category/i);
      await user.click(categorySelect);

      const enclosureOption = await screen.findByText('Enclosure');
      await user.click(enclosureOption);

      // Enter sub-category
      const subCategoryInput = screen.getByLabelText(/sub-category/i);
      await user.type(subCategoryInput, 'Version D');

      expect(subCategoryInput).toHaveValue('Version D');
    });

    it('should cancel and navigate back', async () => {
      const user = userEvent.setup();

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockNavigate).toHaveBeenCalledWith('/components');
    });
  });

  describe('Edit Mode', () => {
    it('should render edit form with pre-populated fields', () => {
      render(<ComponentForm mode="edit" component={mockComponent} />, {
        wrapper: createWrapper(),
      });

      expect(screen.getByLabelText(/sku/i)).toHaveValue('ENC-001');
      expect(screen.getByLabelText(/^name/i)).toHaveValue('Enclosure Type A');
      expect(screen.getByLabelText(/sub-category/i)).toHaveValue('Version D');
      expect(screen.getByLabelText(/description/i)).toHaveValue('Test enclosure');
    });

    it('should successfully update a component with valid data', async () => {
      const user = userEvent.setup();

      vi.mocked(componentService.updateComponent).mockResolvedValue({
        ...mockComponent,
        name: 'Updated Enclosure',
      });

      render(<ComponentForm mode="edit" component={mockComponent} />, {
        wrapper: createWrapper(),
      });

      // Update name field
      const nameInput = screen.getByLabelText(/^name/i);
      await user.clear(nameInput);
      await user.type(nameInput, 'Updated Enclosure');

      // Submit form
      const saveButton = screen.getByRole('button', { name: /save/i });
      await user.click(saveButton);

      // Verify update was called
      await waitFor(() => {
        expect(componentService.updateComponent).toHaveBeenCalledWith(
          '1',
          expect.objectContaining({
            name: 'Updated Enclosure',
          })
        );
      });

      // Verify navigation after success
      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/components');
      });
    });

    it('should handle update errors gracefully', async () => {
      const user = userEvent.setup();
      const errorMessage = 'Component with SKU "ENC-001" already exists';

      vi.mocked(componentService.updateComponent).mockRejectedValue({
        response: {
          data: {
            error: {
              message: errorMessage,
            },
          },
        },
      });

      render(<ComponentForm mode="edit" component={mockComponent} />, {
        wrapper: createWrapper(),
      });

      const saveButton = screen.getByRole('button', { name: /save/i });
      await user.click(saveButton);

      // Verify error is displayed
      await waitFor(() => {
        expect(screen.getByText(errorMessage)).toBeInTheDocument();
      });
    });
  });

  describe('Form Validation', () => {
    it('should validate all numeric fields are non-negative', async () => {
      const user = userEvent.setup();

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      // Test currentStock validation
      const stockInput = screen.getByLabelText(/current stock/i);
      await user.clear(stockInput);
      await user.type(stockInput, '-10');

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText(/current stock must be 0 or greater/i)).toBeInTheDocument();
      });
    });

    it('should validate unit cost is non-negative', async () => {
      const user = userEvent.setup();

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      const costInput = screen.getByLabelText(/unit cost/i);
      await user.clear(costInput);
      await user.type(costInput, '-5.50');

      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText(/unit cost must be 0 or greater/i)).toBeInTheDocument();
      });
    });

    it('should accept optional fields as empty', async () => {
      const user = userEvent.setup();

      vi.mocked(componentService.createComponent).mockResolvedValue({
        id: '1',
        sku: 'TEST-002',
        name: 'Minimal Component',
        category: ComponentCategory.Other,
        unitOfMeasure: 'ea',
        reorderThreshold: 0,
        currentStock: 0,
        isActive: true,
        createdAt: '2025-10-21T00:00:00Z',
        updatedAt: '2025-10-21T00:00:00Z',
      });

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      // Fill only required fields
      await user.type(screen.getByLabelText(/sku/i), 'TEST-002');
      await user.type(screen.getByLabelText(/^name/i), 'Minimal Component');
      await user.clear(screen.getByLabelText(/unit of measure/i));
      await user.type(screen.getByLabelText(/unit of measure/i), 'ea');

      // Leave optional fields empty (description, subCategory, unitCost)

      const saveButton = screen.getByRole('button', { name: /save/i });
      await user.click(saveButton);

      await waitFor(() => {
        expect(componentService.createComponent).toHaveBeenCalled();
      });
    });
  });

  describe('User Experience', () => {
    it('should show loading indicator during submission', async () => {
      const user = userEvent.setup();

      // Make the create call hang to simulate loading
      vi.mocked(componentService.createComponent).mockImplementation(
        () => new Promise(() => {})
      );

      render(<ComponentForm mode="create" />, { wrapper: createWrapper() });

      // Fill in valid data
      await user.type(screen.getByLabelText(/sku/i), 'TEST-003');
      await user.type(screen.getByLabelText(/^name/i), 'Loading Test');

      const saveButton = screen.getByRole('button', { name: /save/i });
      await user.click(saveButton);

      // Verify loading indicator appears
      await waitFor(() => {
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
      });
    });
  });
});
