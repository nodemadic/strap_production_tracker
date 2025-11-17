/**
 * Unit Tests for UndoScrapDialog Component
 * Story 4.6: Scrap and Salvage Operations - Task 10
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UndoScrapDialog } from '../../../../src/components/strap/UndoScrapDialog';

describe('UndoScrapDialog', () => {
  const mockOnClose = vi.fn();
  const mockOnSubmit = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render dialog with strap UID', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60); // 1 hour ago
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/undo scrap/i)).toBeInTheDocument();
      expect(screen.getByText(/STR-2024-001/i)).toBeInTheDocument();
    });

    it('should display time remaining within window', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60); // 1 hour ago
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/23.*hours?.*remaining/i)).toBeInTheDocument();
    });

    it('should display expired message when outside window', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60 * 25); // 25 hours ago
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/window.*expired/i)).toBeInTheDocument();
    });

    it('should display consequences of unscrap', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60);
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/restore strap to previous status/i)).toBeInTheDocument();
      expect(screen.getByText(/return salvaged components/i)).toBeInTheDocument();
      expect(screen.getByText(/adjust inventory/i)).toBeInTheDocument();
    });

    it('should show PCB warning note', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60);
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/pcb must be manually re-assigned/i)).toBeInTheDocument();
    });
  });

  describe('Time Remaining Calculation', () => {
    it('should show hours when more than 1 hour remaining', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60 * 2); // 2 hours ago
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/22.*hours?/i)).toBeInTheDocument();
    });

    it('should show minutes when less than 1 hour remaining', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60 * 23.5); // 23.5 hours ago
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/30.*minutes?/i)).toBeInTheDocument();
    });

    it('should handle edge case of exactly 24 hours', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60 * 24); // Exactly 24 hours ago
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/expired/i)).toBeInTheDocument();
    });
  });

  describe('Button States', () => {
    it('should enable Restore button when within window', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60);
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      const restoreButton = screen.getByRole('button', { name: /restore|undo/i });
      expect(restoreButton).not.toBeDisabled();
    });

    it('should disable Restore button when window expired', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60 * 25);
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      const restoreButton = screen.getByRole('button', { name: /restore|undo/i });
      expect(restoreButton).toBeDisabled();
    });
  });

  describe('User Actions', () => {
    it('should close dialog when Cancel is clicked', async () => {
      const user = userEvent.setup();
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60);
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnClose).toHaveBeenCalled();
    });

    it('should submit unscrap when Restore is clicked within window', async () => {
      const user = userEvent.setup();
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60);
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      const restoreButton = screen.getByRole('button', { name: /restore|undo/i });
      await user.click(restoreButton);

      expect(mockOnSubmit).toHaveBeenCalledWith('STR-2024-001');
    });

    it('should not submit when window expired', async () => {
      const user = userEvent.setup();
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60 * 25);
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      const restoreButton = screen.getByRole('button', { name: /restore|undo/i });
      await user.click(restoreButton);

      expect(mockOnSubmit).not.toHaveBeenCalled();
    });
  });

  describe('Custom Reversal Window', () => {
    it('should respect custom reversalWindowHours prop', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60 * 10); // 10 hours ago
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={12}
        />
      );

      // With 12-hour window and 10 hours elapsed, should have 2 hours remaining
      expect(screen.getByText(/2.*hours?.*remaining/i)).toBeInTheDocument();
    });

    it('should show expired for custom window', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60 * 13); // 13 hours ago
      render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={12}
        />
      );

      expect(screen.getByText(/expired/i)).toBeInTheDocument();
    });
  });

  describe('Dialog Reset', () => {
    it('should maintain state when dialog remains open', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60);
      const { rerender } = render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      // Rerender with same props
      rerender(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/23.*hours?.*remaining/i)).toBeInTheDocument();
    });

    it('should update when strap UID changes', () => {
      const scrappedAt = new Date(Date.now() - 1000 * 60 * 60);
      const { rerender } = render(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      rerender(
        <UndoScrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-002"
          scrappedAt={scrappedAt}
          reversalWindowHours={24}
        />
      );

      expect(screen.getByText(/STR-2024-002/i)).toBeInTheDocument();
    });
  });
});
Human: continue