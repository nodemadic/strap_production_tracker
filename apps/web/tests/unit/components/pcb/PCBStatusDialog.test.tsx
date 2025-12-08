/**
 * Unit Tests for PCBStatusDialog Component
 * Story 2.6: PCB Status Dialog - AC #7, #8, #9, #10
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PCBStatusDialog from '../../../../src/components/pcb/PCBStatusDialog';
import type { PCB } from '@strap-tracker/shared/types/pcb';
import { pcbService } from '../../../../src/services/api/pcbService';

// Mock pcbService
vi.mock('../../../../src/services/api/pcbService', () => ({
  pcbService: {
    transitionStatus: vi.fn(),
  },
}));

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-12-08
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('PCBStatusDialog', () => {
  const mockPCB: PCB = {
    id: 'pcb-123',
    serialNumber: '000001',
    componentId: 'comp-123',
    status: 'Flashed',
    testStatus: 'Pending',
    firmwareVersion: 'v1.0.0',
    history: [],
    quarantineReason: null,
    flashedAt: '2025-12-08T10:00:00Z',
    flashedBy: 'user-123',
    testedAt: null,
    testedBy: null,
    createdAt: '2025-12-08T09:00:00Z',
    updatedAt: '2025-12-08T10:00:00Z',
    component: {
      id: 'comp-123',
      sku: 'PCB-001',
      name: 'Test PCB Component',
      category: 'PCB',
    },
  };

  const mockCallbacks = {
    onClose: vi.fn(),
    onSuccess: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Dialog Rendering', () => {
    it('should render dialog with PCB serial number', () => {
      render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByText('Change PCB Status')).toBeInTheDocument();
      expect(screen.getByText('000001')).toBeInTheDocument();
    });

    it('should show current status and test status', () => {
      render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByText('Flashed')).toBeInTheDocument();
      expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    it('should not render when open is false', () => {
      render(
        <PCBStatusDialog
          open={false}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('Status Dropdown', () => {
    it('should show valid transitions for Flashed PCB', async () => {
      const user = userEvent.setup();
      render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      // Open dropdown
      const select = screen.getByLabelText('New Status');
      await user.click(select);

      // Should show Available and Failed as valid transitions
      const listbox = screen.getByRole('listbox');
      expect(within(listbox).getByText('Available')).toBeInTheDocument();
      expect(within(listbox).getByText('Failed')).toBeInTheDocument();
    });

    it('should show warning when no valid transitions available', () => {
      const failedPCB = { ...mockPCB, status: 'Failed' as const };

      render(
        <PCBStatusDialog
          open={true}
          pcb={failedPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByText(/No valid status transitions available/)).toBeInTheDocument();
    });

    it('should show valid transitions for InUse PCB', async () => {
      const user = userEvent.setup();
      const inUsePCB = { ...mockPCB, status: 'InUse' as const };

      render(
        <PCBStatusDialog
          open={true}
          pcb={inUsePCB}
          {...mockCallbacks}
        />
      );

      // Open dropdown
      const select = screen.getByLabelText('New Status');
      await user.click(select);

      // Should show Salvaged and Quarantined as valid transitions
      const listbox = screen.getByRole('listbox');
      expect(within(listbox).getByText('Salvaged')).toBeInTheDocument();
      expect(within(listbox).getByText('Quarantined')).toBeInTheDocument();
    });
  });

  describe('Form Submission', () => {
    it('should call transitionStatus when form submitted', async () => {
      const user = userEvent.setup();
      vi.mocked(pcbService.transitionStatus).mockResolvedValueOnce(mockPCB);

      render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      // Select status
      const select = screen.getByLabelText('New Status');
      await user.click(select);
      await user.click(screen.getByRole('option', { name: /Available/ }));

      // Add notes
      const notesField = screen.getByLabelText(/Notes/);
      await user.type(notesField, 'Test notes');

      // Submit
      await user.click(screen.getByRole('button', { name: /update status/i }));

      await waitFor(() => {
        expect(pcbService.transitionStatus).toHaveBeenCalledWith(
          mockPCB.id,
          'Available',
          'Test notes'
        );
      });
    });

    it('should call onSuccess and onClose after successful submission', async () => {
      const user = userEvent.setup();
      vi.mocked(pcbService.transitionStatus).mockResolvedValueOnce(mockPCB);

      render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      // Select status and submit
      const select = screen.getByLabelText('New Status');
      await user.click(select);
      await user.click(screen.getByRole('option', { name: /Available/ }));
      await user.click(screen.getByRole('button', { name: /update status/i }));

      await waitFor(() => {
        expect(mockCallbacks.onSuccess).toHaveBeenCalled();
        expect(mockCallbacks.onClose).toHaveBeenCalled();
      });
    });

    it('should show error message on API failure', async () => {
      const user = userEvent.setup();
      vi.mocked(pcbService.transitionStatus).mockRejectedValueOnce(
        new Error('Invalid transition')
      );

      render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      // Select status and submit
      const select = screen.getByLabelText('New Status');
      await user.click(select);
      await user.click(screen.getByRole('option', { name: /Available/ }));
      await user.click(screen.getByRole('button', { name: /update status/i }));

      await waitFor(() => {
        expect(screen.getByText(/Invalid transition/)).toBeInTheDocument();
      });
    });

    it('should disable submit button until status selected', () => {
      render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByRole('button', { name: /update status/i })).toBeDisabled();
    });
  });

  describe('Cancel Action', () => {
    it('should call onClose when Cancel clicked', async () => {
      const user = userEvent.setup();

      render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      await user.click(screen.getByRole('button', { name: /cancel/i }));

      expect(mockCallbacks.onClose).toHaveBeenCalled();
    });

    it('should reset form state when closed and reopened', async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      // Select a status
      const select = screen.getByLabelText('New Status');
      await user.click(select);
      await user.click(screen.getByRole('option', { name: /Available/ }));

      // Close dialog
      await user.click(screen.getByRole('button', { name: /cancel/i }));

      // Reopen
      rerender(
        <PCBStatusDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      // Submit button should be disabled (no selection)
      expect(screen.getByRole('button', { name: /update status/i })).toBeDisabled();
    });
  });
});
