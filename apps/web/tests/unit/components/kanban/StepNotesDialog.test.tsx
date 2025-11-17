/**
 * Unit Tests for StepNotesDialog Component
 * Story 4.4: Production Step Execution - Task 20
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { StepNotesDialog } from '../../../../src/components/kanban/StepNotesDialog';

expect.extend(toHaveNoViolations);

describe('StepNotesDialog', () => {
  const mockOnClose = vi.fn();
  const mockOnSubmit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Dialog Rendering', () => {
    it('should render when open', () => {
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByLabelText(/notes/i)).toBeInTheDocument();
    });

    it('should not render when closed', () => {
      render(
        <StepNotesDialog
          open={false}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('should have proper ARIA labels', () => {
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-labelledby');
      expect(dialog).toHaveAttribute('aria-describedby');
    });
  });

  describe('Notes Input', () => {
    it('should render multiline text field', () => {
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const notesField = screen.getByLabelText(/notes/i);
      expect(notesField).toBeInTheDocument();
      expect(notesField.tagName).toBe('TEXTAREA');
    });

    it('should allow text input', async () => {
      const user = userEvent.setup();
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const notesField = screen.getByLabelText(/notes/i);
      await user.type(notesField, 'Assembly completed successfully');

      expect(notesField).toHaveValue('Assembly completed successfully');
    });

    it('should validate maximum character length (500 characters)', async () => {
      const user = userEvent.setup();
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const notesField = screen.getByLabelText(/notes/i);
      const longText = 'a'.repeat(501);
      await user.type(notesField, longText);

      await waitFor(() => {
        expect(screen.getByText(/maximum.*500/i)).toBeInTheDocument();
      });
    });

    it('should accept optional notes (empty is valid)', async () => {
      const user = userEvent.setup();
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const submitButton = screen.getByRole('button', { name: /submit|complete/i });
      await user.click(submitButton);

      expect(mockOnSubmit).toHaveBeenCalledWith('');
    });
  });

  describe('Dialog Actions', () => {
    it('should call onSubmit with notes when submit button clicked', async () => {
      const user = userEvent.setup();
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const notesField = screen.getByLabelText(/notes/i);
      await user.type(notesField, 'Step completed');

      const submitButton = screen.getByRole('button', { name: /submit|complete/i });
      await user.click(submitButton);

      expect(mockOnSubmit).toHaveBeenCalledWith('Step completed');
    });

    it('should call onClose when cancel button clicked', async () => {
      const user = userEvent.setup();
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });
  });

  describe('Keyboard Navigation', () => {
    it('should close dialog with Escape key', async () => {
      const user = userEvent.setup();
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      await user.keyboard('{Escape}');

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it('should submit with Enter key (Ctrl+Enter in textarea)', async () => {
      const user = userEvent.setup();
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const notesField = screen.getByLabelText(/notes/i);
      await user.type(notesField, 'Quick note');
      await user.keyboard('{Control>}{Enter}{/Control}');

      expect(mockOnSubmit).toHaveBeenCalledWith('Quick note');
    });
  });

  describe('Focus Management', () => {
    it('should auto-focus on notes field when dialog opens', async () => {
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      await waitFor(() => {
        const notesField = screen.getByLabelText(/notes/i);
        expect(notesField).toHaveFocus();
      });
    });

    it('should restore focus when dialog closes', async () => {
      const user = userEvent.setup();
      const triggerButton = document.createElement('button');
      triggerButton.textContent = 'Trigger';
      document.body.appendChild(triggerButton);
      triggerButton.focus();

      const { rerender } = render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      rerender(
        <StepNotesDialog
          open={false}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      await waitFor(() => {
        expect(triggerButton).toHaveFocus();
      });

      document.body.removeChild(triggerButton);
    });
  });

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have descriptive title', () => {
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByText(/step notes|add notes/i)).toBeInTheDocument();
    });

    it('should have proper label association', () => {
      render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const notesField = screen.getByLabelText(/notes/i);
      const label = screen.getByText(/notes/i);

      expect(notesField).toHaveAttribute('id');
      expect(label).toHaveAttribute('for', notesField.getAttribute('id'));
    });
  });

  describe('Clear Input', () => {
    it('should clear notes when dialog closes and reopens', async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const notesField = screen.getByLabelText(/notes/i);
      await user.type(notesField, 'Some notes');

      expect(notesField).toHaveValue('Some notes');

      // Close dialog
      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      // Reopen dialog
      rerender(
        <StepNotesDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
        />
      );

      const notesFieldReopened = screen.getByLabelText(/notes/i);
      expect(notesFieldReopened).toHaveValue('');
    });
  });
});
