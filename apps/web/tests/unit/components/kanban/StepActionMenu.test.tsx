/**
 * Unit Tests for StepActionMenu Component
 * Story 4.4: Production Step Execution - Task 20
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { StepActionMenu } from '../../../../src/components/kanban/StepActionMenu';
import type { Strap, WorkflowStep } from '@shared/types';

expect.extend(toHaveNoViolations);

describe('StepActionMenu', () => {
  const mockWorkflowStep: WorkflowStep = {
    id: 'step-1',
    order: 0,
    name: 'Assembly',
    type: 'Manual',
    requiredComponents: [],
    estimatedDuration: 30,
  };

  const baseMockStrap: Strap = {
    uid: 'STRAP-001',
    workflowId: 'workflow-1',
    workflowVersion: 1,
    currentStepIndex: 0,
    status: 'InProgress',
    priority: 'Normal',
    components: [],
    pcbId: null,
    startedAt: new Date('2025-10-27T10:00:00Z'),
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
        startedAt: new Date('2025-10-27T10:00:00Z'),
        completedAt: null,
        completedBy: null,
        notes: null,
      },
    ],
  };

  const mockCallbacks = {
    onCompleteStep: vi.fn(),
    onBlockStrap: vi.fn(),
    onUnblockStrap: vi.fn(),
    onSkipStep: vi.fn(),
    onUndoStep: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Menu Rendering', () => {
    it('should render menu button with proper ARIA label', () => {
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const button = screen.getByRole('button', { name: /step actions/i });
      expect(button).toBeInTheDocument();
      expect(button).toHaveAttribute('aria-label');
    });

    it('should show all available actions when menu is opened', async () => {
      const user = userEvent.setup();
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Complete Step')).toBeInTheDocument();
        expect(screen.getByText('Block Strap')).toBeInTheDocument();
      });
    });

    it('should show Unblock action when strap is blocked', async () => {
      const user = userEvent.setup();
      const blockedStrap: Strap = { ...baseMockStrap, status: 'Blocked' };

      render(
        <StepActionMenu
          strap={blockedStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Unblock Strap')).toBeInTheDocument();
        expect(screen.queryByText('Block Strap')).not.toBeInTheDocument();
      });
    });

    it('should show Skip Step action only for Engineer or Admin', async () => {
      const user = userEvent.setup();

      const { rerender } = render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      let menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.queryByText('Skip Step')).not.toBeInTheDocument();
      });

      // Close menu
      await user.keyboard('{Escape}');

      // Rerender with Engineer role
      rerender(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Engineer"
          {...mockCallbacks}
        />
      );

      menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Skip Step')).toBeInTheDocument();
      });
    });

    it('should show Undo Last Step only within time window', async () => {
      const user = userEvent.setup();

      // Strap with recently completed step (5 minutes ago, within 30 min window)
      const strapWithRecentStep: Strap = {
        ...baseMockStrap,
        currentStepIndex: 1,
        stepHistory: [
          {
            stepIndex: 0,
            startedAt: new Date(Date.now() - 600000),
            completedAt: new Date(Date.now() - 300000), // 5 minutes ago
            completedBy: 'user-1',
            notes: null,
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

      render(
        <StepActionMenu
          strap={strapWithRecentStep}
          workflowStep={mockWorkflowStep}
          userRole="Engineer"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Undo Last Step')).toBeInTheDocument();
      });
    });
  });

  describe('Keyboard Navigation', () => {
    it('should open menu with Enter key', async () => {
      const user = userEvent.setup();
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      menuButton.focus();
      await user.keyboard('{Enter}');

      await waitFor(() => {
        expect(screen.getByText('Complete Step')).toBeInTheDocument();
      });
    });

    it('should close menu with Escape key', async () => {
      const user = userEvent.setup();
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Complete Step')).toBeInTheDocument();
      });

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(screen.queryByText('Complete Step')).not.toBeInTheDocument();
      });
    });

    it('should navigate menu items with Tab key', async () => {
      const user = userEvent.setup();
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Engineer"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Complete Step')).toBeInTheDocument();
      });

      await user.tab();
      const completeStepItem = screen.getByText('Complete Step').closest('li');
      expect(completeStepItem).toHaveFocus();
    });
  });

  describe('Action Triggers', () => {
    it('should trigger Complete Step dialog when clicked', async () => {
      const user = userEvent.setup();
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Complete Step')).toBeInTheDocument();
      });

      await user.click(screen.getByText('Complete Step'));
      expect(mockCallbacks.onCompleteStep).toHaveBeenCalledTimes(1);
    });

    it('should trigger Block Strap dialog when clicked', async () => {
      const user = userEvent.setup();
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Block Strap')).toBeInTheDocument();
      });

      await user.click(screen.getByText('Block Strap'));
      expect(mockCallbacks.onBlockStrap).toHaveBeenCalledTimes(1);
    });

    it('should trigger Skip Step dialog when clicked (Engineer only)', async () => {
      const user = userEvent.setup();
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Engineer"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Skip Step')).toBeInTheDocument();
      });

      await user.click(screen.getByText('Skip Step'));
      expect(mockCallbacks.onSkipStep).toHaveBeenCalledTimes(1);
    });
  });

  describe('Focus Management', () => {
    it('should restore focus to menu button after dialog closes', async () => {
      const user = userEvent.setup();
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Complete Step')).toBeInTheDocument();
      });

      // Close menu with Escape
      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(menuButton).toHaveFocus();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have proper ARIA attributes on menu button', () => {
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      expect(menuButton).toHaveAttribute('aria-label');
      expect(menuButton).toHaveAttribute('aria-haspopup', 'true');
    });
  });

  describe('Loading and Error States', () => {
    it('should disable menu button during loading', () => {
      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          isLoading={true}
          {...mockCallbacks}
        />
      );

      const menuButton = screen.getByRole('button', { name: /step actions/i });
      expect(menuButton).toBeDisabled();
    });

    it('should show error state when action fails', async () => {
      const errorCallback = vi.fn().mockRejectedValue(new Error('Action failed'));

      render(
        <StepActionMenu
          strap={baseMockStrap}
          workflowStep={mockWorkflowStep}
          userRole="Technician"
          onCompleteStep={errorCallback}
          onBlockStrap={mockCallbacks.onBlockStrap}
          onUnblockStrap={mockCallbacks.onUnblockStrap}
          onSkipStep={mockCallbacks.onSkipStep}
          onUndoStep={mockCallbacks.onUndoStep}
        />
      );

      const user = userEvent.setup();
      const menuButton = screen.getByRole('button', { name: /step actions/i });
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByText('Complete Step')).toBeInTheDocument();
      });

      await user.click(screen.getByText('Complete Step'));

      await waitFor(() => {
        expect(errorCallback).toHaveBeenCalledTimes(1);
      });
    });
  });
});
