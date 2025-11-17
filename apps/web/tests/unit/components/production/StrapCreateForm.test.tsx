/**
 * Unit tests for StrapCreateForm component
 * Story 4.2: Strap Creation and Initialization - Task 12
 * Tests form validation, workflow selection, and error handling
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrapCreateForm } from '../../../../src/components/production/StrapCreateForm';
import { StrapPriority, type Workflow } from '@strap-tracker/shared/types';
import * as kanbanStore from '../../../../src/stores/kanbanStore';

// Mock kanbanStore
vi.mock('../../../../src/stores/kanbanStore', () => ({
  useKanbanStore: vi.fn(),
}));

describe('StrapCreateForm', () => {
  const mockWorkflows: Workflow[] = [
    {
      id: '550e8400-e29b-41d4-a716-446655440001',
      name: 'Assembly Workflow',
      version: 1,
      isActive: true,
      productLine: 'Respiration',
      steps: [
        {
          id: 'step-1',
          order: 0,
          name: 'Initial Assembly',
          type: 'Manual',
          requiredComponents: [
            { componentId: 'comp-1', quantity: 2 },
            { componentId: 'comp-2', quantity: 1 },
          ],
          estimatedDuration: 30,
        },
      ],
      createdAt: new Date('2025-01-01'),
      updatedAt: new Date('2025-01-01'),
      createdBy: 'user-1',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440002',
      name: 'Testing Workflow',
      version: 1,
      isActive: true,
      productLine: 'Blast',
      steps: [
        {
          id: 'step-2',
          order: 0,
          name: 'Testing',
          type: 'Testing',
          requiredComponents: [
            { componentId: 'comp-3', quantity: 1 },
          ],
          estimatedDuration: 15,
        },
      ],
      createdAt: new Date('2025-01-01'),
      updatedAt: new Date('2025-01-01'),
      createdBy: 'user-1',
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440003',
      name: 'Inactive Workflow',
      version: 1,
      isActive: false,
      productLine: 'Internal',
      steps: [],
      createdAt: new Date('2025-01-01'),
      updatedAt: new Date('2025-01-01'),
      createdBy: 'user-1',
    },
  ];

  const mockCreateStrap = vi.fn();
  const mockOnSuccess = vi.fn();
  const mockOnCancel = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup kanban store mock
    vi.mocked(kanbanStore.useKanbanStore).mockImplementation((selector: any) => {
      const state = {
        createStrap: mockCreateStrap,
      };
      // If selector is a function, call it with state, otherwise return the field
      return typeof selector === 'function' ? selector(state) : mockCreateStrap;
    });
  });

  const defaultProps = {
    workflows: mockWorkflows,
    onSuccess: mockOnSuccess,
    onCancel: mockOnCancel,
  };

  describe('Form Rendering', () => {
    it('should render form with all required fields', () => {
      render(<StrapCreateForm {...defaultProps} />);

      expect(screen.getByText('Create New Strap')).toBeInTheDocument();
      expect(screen.getByLabelText(/Workflow/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Priority/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Production Notes/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Create Strap/i })).toBeInTheDocument();
    });

    it('should only show active workflows in dropdown', async () => {
      const user = userEvent.setup();
      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);

      await waitFor(() => {
        expect(screen.getByText(/Assembly Workflow/)).toBeInTheDocument();
        expect(screen.getByText(/Testing Workflow/)).toBeInTheDocument();
        expect(screen.queryByText(/Inactive Workflow/)).not.toBeInTheDocument();
      });
    });

    it('should show cancel button when onCancel provided', () => {
      render(<StrapCreateForm {...defaultProps} />);
      expect(screen.getByRole('button', { name: /Cancel/i })).toBeInTheDocument();
    });

    it('should not show cancel button when onCancel not provided', () => {
      render(<StrapCreateForm workflows={mockWorkflows} />);
      expect(screen.queryByRole('button', { name: /Cancel/i })).not.toBeInTheDocument();
    });
  });

  describe('Workflow Selection and Component Display', () => {
    it('should display component requirements when workflow is selected', async () => {
      const user = userEvent.setup();
      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);

      const assemblyOption = screen.getByText(/Assembly Workflow/);
      await user.click(assemblyOption);

      await waitFor(() => {
        expect(screen.getByText('Step 0 Components:')).toBeInTheDocument();
        expect(screen.getByText(/2x Component ID: comp-1/)).toBeInTheDocument();
        expect(screen.getByText(/1x Component ID: comp-2/)).toBeInTheDocument();
      });
    });

    it('should update component display when different workflow is selected', async () => {
      const user = userEvent.setup();
      render(<StrapCreateForm {...defaultProps} />);

      // Select first workflow
      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      await waitFor(() => {
        expect(screen.getByText(/2x Component ID: comp-1/)).toBeInTheDocument();
      });

      // Select second workflow
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Testing Workflow/));

      await waitFor(() => {
        expect(screen.queryByText(/2x Component ID: comp-1/)).not.toBeInTheDocument();
        expect(screen.getByText(/1x Component ID: comp-3/)).toBeInTheDocument();
      });
    });

    it('should not display components section when no workflow selected', () => {
      render(<StrapCreateForm {...defaultProps} />);
      expect(screen.queryByText('Step 0 Components:')).not.toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should have submit button disabled when no workflow selected', () => {
      render(<StrapCreateForm {...defaultProps} />);

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      expect(submitButton).toBeDisabled();
    });

    it('should enable submit button when workflow is selected', async () => {
      const user = userEvent.setup();
      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /Create Strap/i });
        expect(submitButton).not.toBeDisabled();
      });
    });

    it('should validate production notes are optional', async () => {
      const user = userEvent.setup();
      render(<StrapCreateForm {...defaultProps} />);

      const notesField = screen.getByLabelText(/Production Notes/);
      expect(notesField).toBeInTheDocument();

      // Should not show validation error for empty notes
      await user.click(notesField);
      await user.tab();

      await waitFor(() => {
        expect(screen.queryByText(/notes.*required/i)).not.toBeInTheDocument();
      });
    });

    it('should allow all priority levels to be selected', async () => {
      const user = userEvent.setup();
      render(<StrapCreateForm {...defaultProps} />);

      const prioritySelect = screen.getByLabelText(/Priority/);
      await user.click(prioritySelect);

      await waitFor(() => {
        const normalOptions = screen.getAllByText('Normal');
        const highOption = screen.getByText('High');
        const urgentOption = screen.getByText('Urgent');

        // Check that these options are present (at least one Normal for default + menu item)
        expect(normalOptions.length).toBeGreaterThan(0);
        expect(highOption).toBeInTheDocument();
        expect(urgentOption).toBeInTheDocument();
      });
    });
  });

  describe('Form Submission', () => {
    it('should call createStrap with correct data on valid submission', async () => {
      const user = userEvent.setup();
      mockCreateStrap.mockResolvedValue({ uid: 'STR-2025-001' });

      render(<StrapCreateForm {...defaultProps} />);

      // Select workflow
      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      // Select priority
      const prioritySelect = screen.getByLabelText(/Priority/);
      await user.click(prioritySelect);
      // Use getByRole to get the menu item specifically
      await user.click(screen.getByRole('option', { name: 'High' }));

      // Add notes
      const notesField = screen.getByLabelText(/Production Notes/);
      await user.type(notesField, 'Test production notes');

      // Submit form
      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockCreateStrap).toHaveBeenCalledWith(
          expect.objectContaining({
            workflowId: '550e8400-e29b-41d4-a716-446655440001',
            priority: StrapPriority.High,
            notes: 'Test production notes',
          })
        );
      });
    });

    it('should call onSuccess callback with strap UID after successful creation', async () => {
      const user = userEvent.setup();
      mockCreateStrap.mockResolvedValue({ uid: 'STR-2025-001' });

      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalledWith('STR-2025-001');
      });
    });

    it('should show loading state during submission', async () => {
      const user = userEvent.setup();
      mockCreateStrap.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      await user.click(submitButton);

      // Check loading state
      expect(screen.getByRole('button', { name: /Creating.../i })).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should disable form inputs during submission', async () => {
      const user = userEvent.setup();
      mockCreateStrap.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      await user.click(submitButton);

      // Check all inputs are disabled
      await waitFor(() => {
        expect(screen.getByLabelText(/Workflow/)).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByLabelText(/Priority/)).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByLabelText(/Production Notes/)).toBeDisabled();
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error message when submission fails', async () => {
      const user = userEvent.setup();
      mockCreateStrap.mockRejectedValue(new Error('Insufficient inventory'));

      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Insufficient inventory')).toBeInTheDocument();
      });
    });

    it('should display generic error when error has no message', async () => {
      const user = userEvent.setup();
      mockCreateStrap.mockRejectedValue({});

      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Failed to create strap')).toBeInTheDocument();
      });
    });

    it('should clear error message on new submission attempt', async () => {
      const user = userEvent.setup();
      mockCreateStrap
        .mockRejectedValueOnce(new Error('First error'))
        .mockResolvedValueOnce({ uid: 'STR-2025-001' });

      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });

      // First submission fails
      await user.click(submitButton);
      await waitFor(() => {
        expect(screen.getByText('First error')).toBeInTheDocument();
      });

      // Second submission succeeds
      await user.click(submitButton);
      await waitFor(() => {
        expect(screen.queryByText('First error')).not.toBeInTheDocument();
      });
    });

    it('should re-enable form after error', async () => {
      const user = userEvent.setup();
      mockCreateStrap.mockRejectedValue(new Error('Test error'));

      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Test error')).toBeInTheDocument();
      });

      // Form should be enabled again
      expect(submitButton).not.toBeDisabled();
    });
  });

  describe('Cancel Functionality', () => {
    it('should call onCancel when cancel button clicked', async () => {
      const user = userEvent.setup();
      render(<StrapCreateForm {...defaultProps} />);

      const cancelButton = screen.getByRole('button', { name: /Cancel/i });
      await user.click(cancelButton);

      expect(mockOnCancel).toHaveBeenCalledTimes(1);
    });

    it('should disable cancel button during submission', async () => {
      const user = userEvent.setup();
      mockCreateStrap.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      render(<StrapCreateForm {...defaultProps} />);

      const workflowSelect = screen.getByLabelText(/Workflow/);
      await user.click(workflowSelect);
      await user.click(screen.getByText(/Assembly Workflow/));

      const submitButton = screen.getByRole('button', { name: /Create Strap/i });
      await user.click(submitButton);

      const cancelButton = screen.getByRole('button', { name: /Cancel/i });
      expect(cancelButton).toBeDisabled();
    });
  });

  describe('Default Values', () => {
    it('should default priority to Normal', () => {
      render(<StrapCreateForm {...defaultProps} />);

      const prioritySelect = screen.getByLabelText(/Priority/);
      // MUI Select shows the selected value as the input value
      expect(prioritySelect.closest('.MuiInputBase-root')).toHaveTextContent('Normal');
    });

    it('should have empty workflow by default', () => {
      render(<StrapCreateForm {...defaultProps} />);

      const workflowInput = screen.getByRole('combobox', { name: /Workflow/ });
      // Material-UI Select uses a hidden input with the actual value
      const hiddenInput = workflowInput.parentElement?.querySelector('input[name="workflowId"]');
      expect(hiddenInput).toHaveValue('');
    });
  });
});
