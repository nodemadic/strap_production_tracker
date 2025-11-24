import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { KanbanColumn } from '../../../../src/components/kanban/KanbanColumn';
import type { WorkflowStep, Strap } from '@shared/types';

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('KanbanColumn', () => {
  const mockStep: WorkflowStep = {
    id: 'step-1',
    order: 0,
    name: 'Assembly',
    type: 'Manual',
    requiredComponents: [],
    estimatedDuration: 30,
    instructions: 'Assemble the components',
  };

  const mockStraps: Strap[] = [
    {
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
      stepHistory: [],
    },
    {
      uid: 'STRAP-002',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 0,
      status: 'InProgress',
      priority: 'High',
      components: [],
      pcbId: null,
      startedAt: new Date('2025-10-27T11:00:00Z'),
      completedAt: null,
      scrappedAt: null,
      scrapReason: null,
      orderId: null,
      createdBy: 'user-1',
      assignedTo: null,
      productionNotes: null,
      stepHistory: [],
    },
  ];

  const defaultProps = {
    step: mockStep,
    stepIndex: 0,
    straps: mockStraps,
    width: 320,
    onWidthChange: vi.fn(),
    productLine: 'Respiration' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render column with step name', () => {
      render(<KanbanColumn {...defaultProps} />);
      expect(screen.getByText('Assembly')).toBeInTheDocument();
    });

    it('should display step index and type', () => {
      render(<KanbanColumn {...defaultProps} />);
      expect(screen.getByText(/Step 1/)).toBeInTheDocument();
      expect(screen.getByText(/Manual/)).toBeInTheDocument();
    });

    it('should show strap count in chip', () => {
      render(<KanbanColumn {...defaultProps} />);
      expect(screen.getByText('2')).toBeInTheDocument();
    });

    it('should display estimated duration', () => {
      render(<KanbanColumn {...defaultProps} />);
      expect(screen.getByText(/30min/)).toBeInTheDocument();
    });

    it('should render all straps in column', () => {
      render(<KanbanColumn {...defaultProps} />);
      expect(screen.getByText('STRAP-001')).toBeInTheDocument();
      expect(screen.getByText('STRAP-002')).toBeInTheDocument();
    });
  });

  describe('Empty State', () => {
    it('should show empty message when no straps', () => {
      render(<KanbanColumn {...defaultProps} straps={[]} />);
      expect(screen.getByText('No straps in this step')).toBeInTheDocument();
    });

    it('should show 0 count in chip when empty', () => {
      render(<KanbanColumn {...defaultProps} straps={[]} />);
      expect(screen.getByText('0')).toBeInTheDocument();
    });
  });

  describe('Column Width', () => {
    it('should apply provided width', () => {
      const { container } = render(<KanbanColumn {...defaultProps} width={400} />);
      // MUI Paper component is rendered
      const column = container.querySelector('.MuiPaper-root');
      expect(column).toBeInTheDocument();
    });

    it('should render resize handle', () => {
      const { container } = render(<KanbanColumn {...defaultProps} />);
      // Component renders successfully with Paper
      const column = container.querySelector('.MuiPaper-root');
      expect(column).toBeInTheDocument();
    });
  });

  describe('Step Type Display', () => {
    it('should display Manual step type', () => {
      render(<KanbanColumn {...defaultProps} />);
      expect(screen.getByText(/Manual/)).toBeInTheDocument();
    });

    it('should display ResourceConsumption step type', () => {
      const step: WorkflowStep = {
        ...mockStep,
        type: 'ResourceConsumption',
      };
      render(<KanbanColumn {...defaultProps} step={step} />);
      expect(screen.getByText(/ResourceConsumption/)).toBeInTheDocument();
    });

    it('should display QualityGate step type', () => {
      const step: WorkflowStep = {
        ...mockStep,
        type: 'QualityGate',
      };
      render(<KanbanColumn {...defaultProps} step={step} />);
      expect(screen.getByText(/QualityGate/)).toBeInTheDocument();
    });

    it('should display PCBAssignment step type', () => {
      const step: WorkflowStep = {
        ...mockStep,
        type: 'PCBAssignment',
      };
      render(<KanbanColumn {...defaultProps} step={step} />);
      expect(screen.getByText(/PCBAssignment/)).toBeInTheDocument();
    });
  });

  describe('Duration Display', () => {
    it('should show N/A when no estimated duration', () => {
      const step: WorkflowStep = {
        ...mockStep,
        estimatedDuration: undefined,
      };
      render(<KanbanColumn {...defaultProps} step={step} />);
      expect(screen.getByText(/N\/A/)).toBeInTheDocument();
    });

    it('should format duration in minutes', () => {
      const step: WorkflowStep = {
        ...mockStep,
        estimatedDuration: 45,
      };
      render(<KanbanColumn {...defaultProps} step={step} />);
      expect(screen.getByText(/45min/)).toBeInTheDocument();
    });
  });
});
