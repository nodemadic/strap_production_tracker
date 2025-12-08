/**
 * Unit Tests for PCBTestingDialog Component
 * Story 2.6: PCB Testing Dialog - AC #1, #2, #3, #4, #5
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PCBTestingDialog from '../../../../src/components/pcb/PCBTestingDialog';
import type { PCB } from '@strap-tracker/shared/types/pcb';
import { pcbService } from '../../../../src/services/api/pcbService';

// Mock pcbService
vi.mock('../../../../src/services/api/pcbService', () => ({
  pcbService: {
    recordTestResult: vi.fn(),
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

describe.skip('PCBTestingDialog', () => {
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
    it('should render dialog with PCB details', () => {
      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByText('Record PCB Test Result')).toBeInTheDocument();
      expect(screen.getByText('000001')).toBeInTheDocument();
      expect(screen.getByText(/PCB-001 - Test PCB Component/)).toBeInTheDocument();
      expect(screen.getByText('v1.0.0')).toBeInTheDocument();
    });

    it('should show status chips for Flashed and Pending', () => {
      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByText('Flashed')).toBeInTheDocument();
      expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    it('should show Test Passed and Test Failed buttons', () => {
      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByRole('button', { name: /test passed/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /test failed/i })).toBeInTheDocument();
    });

    it('should not render when open is false', () => {
      render(
        <PCBTestingDialog
          open={false}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('Button State', () => {
    it('should enable buttons when PCB is Flashed + Pending', () => {
      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByRole('button', { name: /test passed/i })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: /test failed/i })).not.toBeDisabled();
    });

    it('should disable buttons when PCB is not Flashed', () => {
      const availablePCB = { ...mockPCB, status: 'Available' as const };

      render(
        <PCBTestingDialog
          open={true}
          pcb={availablePCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByRole('button', { name: /test passed/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /test failed/i })).toBeDisabled();
    });

    it('should disable buttons when testStatus is not Pending', () => {
      const testedPCB = { ...mockPCB, testStatus: 'Pass' as const };

      render(
        <PCBTestingDialog
          open={true}
          pcb={testedPCB}
          {...mockCallbacks}
        />
      );

      expect(screen.getByRole('button', { name: /test passed/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /test failed/i })).toBeDisabled();
    });
  });

  describe('User Interactions', () => {
    it('should call recordTestResult with Pass when Test Passed clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(pcbService.recordTestResult).mockResolvedValueOnce(mockPCB);

      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      await user.click(screen.getByRole('button', { name: /test passed/i }));

      await waitFor(() => {
        expect(pcbService.recordTestResult).toHaveBeenCalledWith(
          mockPCB.id,
          'Pass',
          undefined
        );
      });
    });

    it('should call recordTestResult with Fail when Test Failed clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(pcbService.recordTestResult).mockResolvedValueOnce(mockPCB);

      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      await user.click(screen.getByRole('button', { name: /test failed/i }));

      await waitFor(() => {
        expect(pcbService.recordTestResult).toHaveBeenCalledWith(
          mockPCB.id,
          'Fail',
          undefined
        );
      });
    });

    it('should call onSuccess and onClose after successful test result', async () => {
      const user = userEvent.setup();
      vi.mocked(pcbService.recordTestResult).mockResolvedValueOnce(mockPCB);

      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      await user.click(screen.getByRole('button', { name: /test passed/i }));

      await waitFor(() => {
        expect(mockCallbacks.onSuccess).toHaveBeenCalled();
        expect(mockCallbacks.onClose).toHaveBeenCalled();
      });
    });

    it('should show error message on API failure', async () => {
      const user = userEvent.setup();
      vi.mocked(pcbService.recordTestResult).mockRejectedValueOnce(
        new Error('API Error')
      );

      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      await user.click(screen.getByRole('button', { name: /test passed/i }));

      await waitFor(() => {
        expect(screen.getByText(/API Error/)).toBeInTheDocument();
      });
    });

    it('should call onClose when Cancel clicked', async () => {
      const user = userEvent.setup();

      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      await user.click(screen.getByRole('button', { name: /cancel/i }));

      expect(mockCallbacks.onClose).toHaveBeenCalled();
    });
  });

  describe('Loading State', () => {
    it('should show loading state during API call', async () => {
      const user = userEvent.setup();
      vi.mocked(pcbService.recordTestResult).mockImplementation(
        () => new Promise(() => {}) // Never resolves to keep loading state
      );

      render(
        <PCBTestingDialog
          open={true}
          pcb={mockPCB}
          {...mockCallbacks}
        />
      );

      await user.click(screen.getByRole('button', { name: /test passed/i }));

      // Buttons should be disabled during loading
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /test passed/i })).toBeDisabled();
        expect(screen.getByRole('button', { name: /test failed/i })).toBeDisabled();
      });
    });
  });
});
