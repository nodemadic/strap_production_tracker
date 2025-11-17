/**
 * Unit Tests for ScrapStrapDialog Component
 * Story 4.6: Scrap and Salvage Operations - Task 10
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScrapStrapDialog } from '../../../../src/components/strap/ScrapStrapDialog';
import { ScrapReason, ComponentCategory } from '@strap-tracker/shared/types';

describe('ScrapStrapDialog', () => {
  const mockOnClose = vi.fn();
  const mockOnSubmit = vi.fn();

  const mockComponents = [
    {
      component: {
        id: 'comp-1',
        sku: 'ENC-001',
        name: 'Blue Housing',
        category: 'Enclosure' as ComponentCategory,
        unitOfMeasure: 'piece',
        currentStock: 10,
        reorderThreshold: 5,
        isActive: true,
        metadata: { isSalvageable: true },
      },
      quantity: 1,
    },
    {
      component: {
        id: 'comp-2',
        sku: 'FIB-001',
        name: 'Fiber Cable 10m',
        category: 'Fiber' as ComponentCategory,
        unitOfMeasure: 'meter',
        currentStock: 50,
        reorderThreshold: 10,
        isActive: true,
        metadata: { isSalvageable: true },
      },
      quantity: 1,
    },
    {
      component: {
        id: 'comp-3',
        sku: 'MAT-001',
        name: 'Adhesive',
        category: 'Material' as ComponentCategory,
        unitOfMeasure: 'ml',
        currentStock: 100,
        reorderThreshold: 20,
        isActive: true,
        metadata: { isSalvageable: false },
      },
      quantity: 5,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Form Step - Rendering', () => {
    it('should render dialog with strap UID in title', () => {
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      expect(screen.getByText(/scrap strap/i)).toBeInTheDocument();
      expect(screen.getByText(/STR-2024-001/i)).toBeInTheDocument();
    });

    it('should display scrap reason dropdown', () => {
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      expect(screen.getByLabelText(/scrap reason/i)).toBeInTheDocument();
    });

    it('should show PCB salvage checkbox when PCB is present', () => {
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          pcbSerialNumber="PCB-000123"
          components={[]}
        />
      );

      expect(screen.getByLabelText(/salvage pcb/i)).toBeInTheDocument();
      expect(screen.getByText(/PCB-000123/i)).toBeInTheDocument();
    });

    it('should not show PCB salvage checkbox when no PCB', () => {
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      expect(screen.queryByLabelText(/salvage pcb/i)).not.toBeInTheDocument();
    });

    it('should display salvageable components as checkboxes', () => {
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={mockComponents}
        />
      );

      // Should show salvageable components
      expect(screen.getByLabelText(/blue housing/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/fiber cable/i)).toBeInTheDocument();

      // Should NOT show non-salvageable components
      expect(screen.queryByLabelText(/adhesive/i)).not.toBeInTheDocument();
    });

    it('should display notes text field', () => {
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      expect(screen.getByLabelText(/additional notes/i)).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should require scrap reason selection', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      const continueButton = screen.getByRole('button', { name: /continue/i });
      await user.click(continueButton);

      await waitFor(() => {
        expect(screen.getByText(/required|select.*reason/i)).toBeInTheDocument();
      });
    });

    it('should validate notes maximum length (500 chars)', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      const notesField = screen.getByLabelText(/additional notes/i);
      const longText = 'a'.repeat(501);
      await user.type(notesField, longText);

      await waitFor(() => {
        expect(screen.getByText(/maximum.*500/i)).toBeInTheDocument();
      });
    });

    it('should accept valid form and proceed to confirmation', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      // Select reason
      const reasonSelect = screen.getByLabelText(/scrap reason/i);
      await user.click(reasonSelect);

      const assemblyErrorOption = await screen.findByText('Assembly Error');
      await user.click(assemblyErrorOption);

      // Continue to confirmation
      const continueButton = screen.getByRole('button', { name: /continue/i });
      await user.click(continueButton);

      // Should show confirmation step
      await waitFor(() => {
        expect(screen.getByText(/confirm scrap/i)).toBeInTheDocument();
      });
    });
  });

  describe('Component Salvage Selection', () => {
    it('should allow selecting salvageable components', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={mockComponents}
        />
      );

      const housingCheckbox = screen.getByLabelText(/blue housing/i);
      await user.click(housingCheckbox);

      expect(housingCheckbox).toBeChecked();
    });

    it('should default PCB salvage checkbox to checked', () => {
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          pcbSerialNumber="PCB-000123"
          components={[]}
        />
      );

      const pcbCheckbox = screen.getByLabelText(/salvage pcb/i);
      expect(pcbCheckbox).toBeChecked();
    });

    it('should allow unchecking PCB salvage', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          pcbSerialNumber="PCB-000123"
          components={[]}
        />
      );

      const pcbCheckbox = screen.getByLabelText(/salvage pcb/i);
      await user.click(pcbCheckbox);

      expect(pcbCheckbox).not.toBeChecked();
    });
  });

  describe('Confirmation Step', () => {
    const setupConfirmationStep = async () => {
      const user = userEvent.setup();
      const utils = render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          pcbSerialNumber="PCB-000123"
          components={mockComponents}
        />
      );

      // Fill form
      const reasonSelect = screen.getByLabelText(/scrap reason/i);
      await user.click(reasonSelect);
      const qualityFailureOption = await screen.findByText('Quality Failure');
      await user.click(qualityFailureOption);

      // Select a component
      const housingCheckbox = screen.getByLabelText(/blue housing/i);
      await user.click(housingCheckbox);

      // Add notes
      const notesField = screen.getByLabelText(/additional notes/i);
      await user.type(notesField, 'Test scrap notes');

      // Continue to confirmation
      const continueButton = screen.getByRole('button', { name: /continue/i });
      await user.click(continueButton);

      await waitFor(() => {
        expect(screen.getByText(/confirm scrap/i)).toBeInTheDocument();
      });

      return { user, ...utils };
    };

    it('should display summary of scrap operation', async () => {
      await setupConfirmationStep();

      expect(screen.getByText(/STR-2024-001/i)).toBeInTheDocument();
      expect(screen.getByText(/quality failure/i)).toBeInTheDocument();
      expect(screen.getByText(/PCB-000123/i)).toBeInTheDocument();
      expect(screen.getByText(/blue housing/i)).toBeInTheDocument();
    });

    it('should display warning message', async () => {
      await setupConfirmationStep();

      expect(screen.getByText(/cannot be undone after 24/i)).toBeInTheDocument();
    });

    it('should have back button to return to form', async () => {
      const { user } = await setupConfirmationStep();

      const backButton = screen.getByRole('button', { name: /back/i });
      await user.click(backButton);

      // Should return to form step
      await waitFor(() => {
        expect(screen.getByLabelText(/scrap reason/i)).toBeInTheDocument();
      });
    });

    it('should submit scrap operation with correct data', async () => {
      const { user } = await setupConfirmationStep();

      const scrapButton = screen.getByRole('button', { name: /scrap strap/i });
      await user.click(scrapButton);

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith({
          reason: ScrapReason.QualityFailure,
          salvagePCB: true,
          salvageComponents: ['comp-1'],
          notes: 'Test scrap notes',
        });
      });
    });
  });

  describe('Dialog Actions', () => {
    it('should close dialog when cancel is clicked', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnClose).toHaveBeenCalled();
    });

    it('should reset form when dialog is closed and reopened', async () => {
      const { rerender } = render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      // Close dialog
      rerender(
        <ScrapStrapDialog
          open={false}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      // Reopen dialog
      rerender(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          pcbSerialNumber="PCB-000456"
          components={[]}
        />
      );

      // PCB checkbox should be checked (default state)
      const pcbCheckbox = screen.getByLabelText(/salvage pcb/i);
      expect(pcbCheckbox).toBeChecked();
    });
  });

  describe('Scrap Reason Options', () => {
    it('should display all scrap reason options', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      const reasonSelect = screen.getByLabelText(/scrap reason/i);
      await user.click(reasonSelect);

      await waitFor(() => {
        expect(screen.getByText('Defective Component')).toBeInTheDocument();
        expect(screen.getByText('Assembly Error')).toBeInTheDocument();
        expect(screen.getByText('Quality Failure')).toBeInTheDocument();
        expect(screen.getByText('Damaged')).toBeInTheDocument();
        expect(screen.getByText('Incorrect Parts')).toBeInTheDocument();
        expect(screen.getByText('Fiber Issue')).toBeInTheDocument();
        expect(screen.getByText('PCB Failure')).toBeInTheDocument();
        expect(screen.getByText('Other')).toBeInTheDocument();
      });
    });

    it('should update form when different reason is selected', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      // Select first reason
      const reasonSelect = screen.getByLabelText(/scrap reason/i);
      await user.click(reasonSelect);
      await user.click(await screen.findByText('Assembly Error'));

      // Select different reason
      await user.click(reasonSelect);
      await user.click(await screen.findByText('Damaged'));

      // Continue to confirmation
      const continueButton = screen.getByRole('button', { name: /continue/i });
      await user.click(continueButton);

      await waitFor(() => {
        expect(screen.getByText(/damaged/i)).toBeInTheDocument();
      });
    });
  });

  describe('Notes Field', () => {
    it('should display character counter', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      const notesField = screen.getByLabelText(/additional notes/i);
      await user.type(notesField, 'Test notes');

      expect(screen.getByText(/10.*\/ 500/i)).toBeInTheDocument();
    });

    it('should allow empty notes', async () => {
      const user = userEvent.setup();
      render(
        <ScrapStrapDialog
          open={true}
          onClose={mockOnClose}
          onSubmit={mockOnSubmit}
          strapUid="STR-2024-001"
          components={[]}
        />
      );

      // Select reason without notes
      const reasonSelect = screen.getByLabelText(/scrap reason/i);
      await user.click(reasonSelect);
      await user.click(await screen.findByText('Assembly Error'));

      const continueButton = screen.getByRole('button', { name: /continue/i });
      await user.click(continueButton);

      // Should proceed to confirmation
      await waitFor(() => {
        expect(screen.getByText(/confirm scrap/i)).toBeInTheDocument();
      });
    });
  });
});
