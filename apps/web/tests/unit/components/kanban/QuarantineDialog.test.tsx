/**
 * Unit Tests for QuarantineDialog Component
 * Story 4.5: Strap Completion and Inventory Entry - Task 20
 * AC #7: Option to quarantine if quality issues found
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import QuarantineDialog from '../../../../src/components/kanban/QuarantineDialog';
import type { Strap } from '@strap-tracker/shared/types';

expect.extend(toHaveNoViolations);

describe('QuarantineDialog', () => {
  const mockStrap: Strap = {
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
    currentStepIndex: 3,
    status: 'InProgress',
    priority: 'Normal',
    components: [],
    pcbId: 'pcb-12345',
    startedAt: new Date('2025-10-30T10:00:00Z'),
    completedAt: null,
    scrappedAt: null,
    scrapReason: null,
    orderId: null,
    createdBy: 'user-1',
    assignedTo: 'user-2',
    productionNotes: null,
    stepHistory: [],
  };

  const mockOnSubmit = vi.fn();
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Dialog Rendering', () => {
    it('should render dialog with proper title and ARIA labels', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Quarantine Strap')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-labelledby', 'quarantine-dialog-title');
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-describedby', 'quarantine-dialog-description');
    });

    it('should display strap details', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByText(/STR-2025-001/)).toBeInTheDocument();
      expect(screen.getByText(/Standard Assembly/)).toBeInTheDocument();
    });

    it('should display warning alert about order availability', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByText(/This strap will be marked as unavailable for orders/)).toBeInTheDocument();
    });

    it('should not render when open is false', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={false}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('Reason Selection', () => {
    it('should render reason dropdown with all options', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const reasonSelect = screen.getByLabelText(/quarantine reason/i);
      expect(reasonSelect).toBeInTheDocument();

      // Click to open dropdown
      await user.click(reasonSelect);

      // Check all reason options are present
      await waitFor(() => {
        expect(screen.getByText('Quality Issue')).toBeInTheDocument();
        expect(screen.getByText('Component Defect')).toBeInTheDocument();
        expect(screen.getByText('PCB Failure')).toBeInTheDocument();
        expect(screen.getByText('Other')).toBeInTheDocument();
      });
    });

    it('should have default reason selected', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const reasonSelect = screen.getByLabelText(/quarantine reason/i) as HTMLInputElement;
      expect(reasonSelect.value).toBe('Quality Issue');
    });

    it('should allow changing quarantine reason', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const reasonSelect = screen.getByLabelText(/quarantine reason/i);
      await user.click(reasonSelect);

      const componentDefectOption = screen.getByText('Component Defect');
      await user.click(componentDefectOption);

      await waitFor(() => {
        expect((reasonSelect as HTMLInputElement).value).toBe('Component Defect');
      });
    });
  });

  describe('Issue Description', () => {
    it('should render issue description field with character counter', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const descriptionField = screen.getByLabelText(/issue description/i);
      expect(descriptionField).toBeInTheDocument();
      expect(screen.getByText('0/1000 characters')).toBeInTheDocument();
    });

    it('should update character counter as user types', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const descriptionField = screen.getByLabelText(/issue description/i);
      await user.type(descriptionField, 'Test issue description');

      await waitFor(() => {
        expect(screen.getByText('22/1000 characters')).toBeInTheDocument();
      });
    });

    it('should enforce 1000 character limit', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const descriptionField = screen.getByLabelText(/issue description/i) as HTMLTextAreaElement;
      expect(descriptionField).toHaveAttribute('maxlength', '1000');
    });

    it('should be multiline text field', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const descriptionField = screen.getByLabelText(/issue description/i);
      expect(descriptionField.tagName).toBe('TEXTAREA');
    });
  });

  describe('PCB Salvage Option', () => {
    it('should show PCB salvage checkbox when PCB is assigned', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByLabelText(/Mark PCB for salvage/)).toBeInTheDocument();
    });

    it('should not show PCB salvage checkbox when no PCB assigned', () => {
      const strapWithoutPcb = { ...mockStrap, pcbId: null };
      render(
        <QuarantineDialog
          strap={strapWithoutPcb}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.queryByLabelText(/Mark PCB for salvage/)).not.toBeInTheDocument();
    });

    it('should allow toggling PCB salvage checkbox', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const salvageCheckbox = screen.getByLabelText(/Mark PCB for salvage/) as HTMLInputElement;
      expect(salvageCheckbox.checked).toBe(false);

      await user.click(salvageCheckbox);
      expect(salvageCheckbox.checked).toBe(true);

      await user.click(salvageCheckbox);
      expect(salvageCheckbox.checked).toBe(false);
    });
  });

  describe('Submit Validation', () => {
    it('should disable submit button when description is empty', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const submitButton = screen.getByRole('button', { name: /quarantine strap/i });
      expect(submitButton).toBeDisabled();
    });

    it('should enable submit button when description is provided', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const descriptionField = screen.getByLabelText(/issue description/i);
      await user.type(descriptionField, 'Component failed quality inspection');

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /quarantine strap/i });
        expect(submitButton).not.toBeDisabled();
      });
    });

    it('should not submit with only whitespace in description', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const descriptionField = screen.getByLabelText(/issue description/i);
      await user.type(descriptionField, '   ');

      const submitButton = screen.getByRole('button', { name: /quarantine strap/i });
      expect(submitButton).toBeDisabled();
    });
  });

  describe('User Interactions', () => {
    it('should call onSubmit with correct parameters when form is submitted', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      // Fill in description
      const descriptionField = screen.getByLabelText(/issue description/i);
      await user.type(descriptionField, 'Component failed quality inspection');

      // Submit
      const submitButton = screen.getByRole('button', { name: /quarantine strap/i });
      await user.click(submitButton);

      expect(mockOnSubmit).toHaveBeenCalledTimes(1);
      expect(mockOnSubmit).toHaveBeenCalledWith(
        'Quality Issue',
        'Component failed quality inspection',
        false
      );
    });

    it('should include PCB salvage flag in submission', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      // Fill in description
      const descriptionField = screen.getByLabelText(/issue description/i);
      await user.type(descriptionField, 'PCB failure, salvageable');

      // Check salvage PCB
      const salvageCheckbox = screen.getByLabelText(/Mark PCB for salvage/);
      await user.click(salvageCheckbox);

      // Change reason to PCB Failure
      const reasonSelect = screen.getByLabelText(/quarantine reason/i);
      await user.click(reasonSelect);
      const pcbFailureOption = screen.getByText('PCB Failure');
      await user.click(pcbFailureOption);

      // Submit
      const submitButton = screen.getByRole('button', { name: /quarantine strap/i });
      await user.click(submitButton);

      expect(mockOnSubmit).toHaveBeenCalledWith(
        'PCB Failure',
        'PCB failure, salvageable',
        true
      );
    });

    it('should call onClose when Cancel button is clicked', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should reset form state after closing', async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      // Fill in description
      const descriptionField = screen.getByLabelText(/issue description/i);
      await user.type(descriptionField, 'Test description');

      // Close dialog
      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      // Reopen
      rerender(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      // Form should be reset
      const newDescriptionField = screen.getByLabelText(/issue description/i) as HTMLTextAreaElement;
      expect(newDescriptionField.value).toBe('');
    });
  });

  describe('Keyboard Navigation', () => {
    it('should close dialog with Escape key', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      await user.keyboard('{Escape}');

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should auto-focus on reason field when dialog opens', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const reasonField = screen.getByLabelText(/quarantine reason/i);
      expect(reasonField).toHaveFocus();
    });

    it('should allow Tab navigation through form fields', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      // Reason field should be focused
      const reasonField = screen.getByLabelText(/quarantine reason/i);
      expect(reasonField).toHaveFocus();

      // Tab to description field
      await user.tab();
      const descriptionField = screen.getByLabelText(/issue description/i);
      expect(descriptionField).toHaveFocus();
    });
  });

  describe('Focus Management', () => {
    it('should trap focus within dialog when open', async () => {
      const user = userEvent.setup();
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      // Focus should be within dialog
      const dialog = screen.getByRole('dialog');
      expect(dialog.contains(document.activeElement)).toBe(true);

      // Tab through elements
      await user.tab();

      // Focus should still be within dialog
      expect(dialog.contains(document.activeElement)).toBe(true);
    });
  });

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have proper ARIA labels on form fields', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByLabelText(/quarantine reason/i)).toHaveAttribute('aria-label');
      expect(screen.getByLabelText(/issue description/i)).toHaveAttribute('aria-label');
    });

    it('should have descriptive button labels', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /quarantine strap/i })).toBeInTheDocument();
    });
  });

  describe('Info Alerts', () => {
    it('should display recovery info alert', () => {
      render(
        <QuarantineDialog
          strap={mockStrap}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByText(/Quarantined straps can be reviewed/)).toBeInTheDocument();
    });
  });
});
