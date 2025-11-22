/**
 * Unit Tests for UndoStepDialog Component
 * Story 4.4: Production Step Execution - Task 20
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { UndoStepDialog } from '../../../../src/components/kanban/UndoStepDialog';
import type { Strap } from '@shared/types';

expect.extend(toHaveNoViolations);

describe('UndoStepDialog', () => {
  const mockOnClose = vi.fn();
  const mockOnSubmit = vi.fn();

  const mockStrapWithinWindow: Strap = {
    uid: 'STRAP-001',
    workflowId: 'workflow-1',
    workflowVersion: 1,
    currentStepIndex: 1,
    status: 'InProgress',
    priority: 'Normal',
    components: [],
    pcbId: null,
    startedAt: new Date(Date.now() - 600000),
    completedAt: null,
    scrappedAt: null,
    scrapReason: null,
    orderId: null,
    createdBy: 'user-1',
    assignedTo: null,
    productionNotes: null,
    stepHistory: [
      {
        stepIndex: 0,
        startedAt: new Date(Date.now() - 600000),
        completedAt: new Date(Date.now() - 300000), // 5 minutes ago (within 30 min window)
        completedBy: 'user-1',
        notes: 'Completed step 0',
      },
      {
        stepIndex: 1,
        startedAt: new Date(Date.now() - 300000),
        completedAt: null,
        completedBy: null,
        notes: null,
      },
    ],
  };

  const mockStrapOutsideWindow: Strap = {
    ...mockStrapWithinWindow,
    stepHistory: [
      {
        stepIndex: 0,
        startedAt: new Date(Date.now() - 3000000),
        completedAt: new Date(Date.now() - 2700000), // 45 minutes ago (outside window)
        completedBy: 'user-1',
        notes: 'Completed step 0',
      },
      {
        stepIndex: 1,
        startedAt: new Date(Date.now() - 2700000),
        completedAt: null,
        completedBy: null,
        notes: null,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Dialog Rendering', () => {
    it('should render undo step dialog', () => {
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/undo.*step/i)).toBeInTheDocument();
    });

    it('should display time remaining countdown', () => {
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      expect(screen.getByText(/time remaining|minutes.*left/i)).toBeInTheDocument();
    });

    it('should display step details that will be undone', () => {
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      expect(screen.getByText(/step.*0/i)).toBeInTheDocument();
    });

    it('should warn about inventory reversal', () => {
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      expect(screen.getByText(/inventory.*revert|restore/i)).toBeInTheDocument();
    });
  });

  describe('Time Window Validation', () => {
    it('should enable submit button within time window', () => {
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const submitButton = screen.getByRole('button', { name: /undo|submit/i });
      expect(submitButton).not.toBeDisabled();
    });

    it('should disable submit button outside time window', () => {
      render(
        <UndoStepDialog
          strap={mockStrapOutsideWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const submitButton = screen.getByRole('button', { name: /undo|submit/i });
      expect(submitButton).toBeDisabled();
    });

    it('should display expiration message when outside window', () => {
      render(
        <UndoStepDialog
          strap={mockStrapOutsideWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      expect(screen.getByText(/expired|too late/i)).toBeInTheDocument();
    });
  });

  describe('Reason Input', () => {
    it('should require reason input', async () => {
      const user = userEvent.setup();
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const submitButton = screen.getByRole('button', { name: /undo|submit/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/required/i)).toBeInTheDocument();
      });
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should validate maximum 500 characters', async () => {
      const user = userEvent.setup();
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const reasonField = screen.getByLabelText(/reason/i);
      const longText = 'a'.repeat(501);
      await user.type(reasonField, longText);

      await waitFor(() => {
        expect(screen.getByText(/maximum.*500/i)).toBeInTheDocument();
      });
    });

    it('should submit with valid reason', async () => {
      const user = userEvent.setup();
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const reasonField = screen.getByLabelText(/reason/i);
      await user.type(reasonField, 'Incorrect assembly, need to redo');

      const submitButton = screen.getByRole('button', { name: /undo|submit/i });
      await user.click(submitButton);

      expect(mockOnSubmit).toHaveBeenCalledWith('Incorrect assembly, need to redo');
    });
  });

  describe('Focus Management', () => {
    it('should auto-focus on reason field when dialog opens', async () => {
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      await waitFor(() => {
        const reasonField = screen.getByLabelText(/reason/i);
        expect(reasonField).toHaveFocus();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have ARIA live region for countdown updates', () => {
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const countdown = screen.getByText(/time remaining|minutes.*left/i);
      const liveRegion = countdown.closest('[aria-live]');
      expect(liveRegion).toHaveAttribute('aria-live', 'polite');
    });

    it('should have descriptive dialog title', () => {
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-labelledby');
    });
  });

  describe('Cancel Action', () => {
    it('should call onClose when cancel button clicked', async () => {
      const user = userEvent.setup();
      render(
        <UndoStepDialog
          strap={mockStrapWithinWindow}
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          undoTimeWindowMinutes={30}
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });
  });
});
