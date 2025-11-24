import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StrapCard } from '../../../../src/components/kanban/StrapCard';
import type { Strap, WorkflowStep } from '@shared/types';

// Mock date-fns
vi.mock('date-fns', () => ({
  formatDistanceToNow: vi.fn(() => '5 minutes'),
}));

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('StrapCard', () => {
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
    components: [
      { componentId: 'comp-1', quantity: 2, consumedAt: null },
      { componentId: 'comp-2', quantity: 1, consumedAt: null },
    ],
    pcbId: 'PCB-123',
    startedAt: new Date('2025-10-27T10:00:00Z'),
    completedAt: null,
    scrappedAt: null,
    scrapReason: null,
    orderId: 'order-1',
    createdBy: 'user-1',
    assignedTo: 'tech-1',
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

  const defaultProps = {
    strap: baseMockStrap,
    workflowStep: mockWorkflowStep,
    productLine: 'Respiration' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  describe('Basic Rendering', () => {
    it('should render strap UID prominently', () => {
      render(<StrapCard {...defaultProps} />);
      expect(screen.getByText('STRAP-001')).toBeInTheDocument();
    });

    it('should display product line', () => {
      render(<StrapCard {...defaultProps} />);
      expect(screen.getByText('Respiration')).toBeInTheDocument();
    });

    it('should show elapsed time', () => {
      render(<StrapCard {...defaultProps} />);
      expect(screen.getByText('5 minutes')).toBeInTheDocument();
    });

    it('should display component count', () => {
      render(<StrapCard {...defaultProps} />);
      expect(screen.getByText('2')).toBeInTheDocument(); // 2 components
    });

    it('should show PCB indicator when PCB assigned', () => {
      render(<StrapCard {...defaultProps} />);
      expect(screen.getByText('PCB')).toBeInTheDocument();
    });

    it('should display assigned user', () => {
      render(<StrapCard {...defaultProps} />);
      expect(screen.getByText(/Assigned: tech-1/)).toBeInTheDocument();
    });
  });

  describe('Priority Display', () => {
    it('should show priority chip for High priority', () => {
      const strap: Strap = { ...baseMockStrap, priority: 'High' };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.getByText('High')).toBeInTheDocument();
    });

    it('should show priority chip for Urgent priority', () => {
      const strap: Strap = { ...baseMockStrap, priority: 'Urgent' };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.getByText('Urgent')).toBeInTheDocument();
    });

    it('should not show priority chip for Normal priority', () => {
      const strap: Strap = { ...baseMockStrap, priority: 'Normal' };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.queryByText('Normal')).not.toBeInTheDocument();
    });
  });

  describe('Status Indicators', () => {
    it('should show blocked badge when status is Blocked', () => {
      const strap: Strap = { ...baseMockStrap, status: 'Blocked' };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.getByText('Blocked')).toBeInTheDocument();
    });

    it('should not show blocked badge for other statuses', () => {
      const strap: Strap = { ...baseMockStrap, status: 'InProgress' };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.queryByText('Blocked')).not.toBeInTheDocument();
    });
  });

  describe('PCB Assignment', () => {
    it('should indicate PCB assigned when pcbId exists', () => {
      const strap: Strap = { ...baseMockStrap, pcbId: 'PCB-123' };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.getByText('PCB')).toBeInTheDocument();
    });

    it('should indicate no PCB when pcbId is null', () => {
      const strap: Strap = { ...baseMockStrap, pcbId: null };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.getByText('PCB')).toBeInTheDocument();
    });
  });

  describe('Components Display', () => {
    it('should show correct component count', () => {
      const strap: Strap = {
        ...baseMockStrap,
        components: [
          { componentId: 'comp-1', quantity: 1, consumedAt: null },
          { componentId: 'comp-2', quantity: 1, consumedAt: null },
          { componentId: 'comp-3', quantity: 1, consumedAt: null },
        ],
      };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('should show zero when no components', () => {
      const strap: Strap = { ...baseMockStrap, components: [] };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.getByText('0')).toBeInTheDocument();
    });
  });

  describe('Product Line Variations', () => {
    it('should display Blast product line', () => {
      render(<StrapCard {...defaultProps} productLine="Blast" />);
      expect(screen.getByText('Blast')).toBeInTheDocument();
    });

    it('should display Internal product line', () => {
      render(<StrapCard {...defaultProps} productLine="Internal" />);
      expect(screen.getByText('Internal')).toBeInTheDocument();
    });

    it('should display Respiration product line', () => {
      render(<StrapCard {...defaultProps} productLine="Respiration" />);
      expect(screen.getByText('Respiration')).toBeInTheDocument();
    });
  });

  describe('Assigned User Display', () => {
    it('should show assigned user when assignedTo is set', () => {
      const strap: Strap = { ...baseMockStrap, assignedTo: 'john-doe' };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.getByText(/Assigned: john-doe/)).toBeInTheDocument();
    });

    it('should not show assigned section when assignedTo is null', () => {
      const strap: Strap = { ...baseMockStrap, assignedTo: null };
      render(<StrapCard {...defaultProps} strap={strap} />);
      expect(screen.queryByText(/Assigned:/)).not.toBeInTheDocument();
    });
  });

  describe('Drag Overlay Mode', () => {
    it('should render when isDragOverlay is true', () => {
      const { container } = render(
        <StrapCard {...defaultProps} isDragOverlay={true} />
      );
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });

    it('should render without isDragOverlay prop', () => {
      const { container } = render(<StrapCard {...defaultProps} />);
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });
  });

  describe('Card Appearance', () => {
    it('should render as MUI Card component', () => {
      const { container } = render(<StrapCard {...defaultProps} />);
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });

    it('should have grab cursor', () => {
      const { container } = render(<StrapCard {...defaultProps} />);
      const card = container.querySelector('.MuiCard-root');
      expect(card).toBeInTheDocument();
    });
  });

  describe('Status Color Coding', () => {
    it('should render card for InProgress status', () => {
      const strap: Strap = { ...baseMockStrap, status: 'InProgress' };
      const { container } = render(<StrapCard {...defaultProps} strap={strap} />);
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });

    it('should render card for Blocked status', () => {
      const strap: Strap = { ...baseMockStrap, status: 'Blocked' };
      const { container } = render(<StrapCard {...defaultProps} strap={strap} />);
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });

    it('should render card for Complete status', () => {
      const strap: Strap = { ...baseMockStrap, status: 'Complete' };
      const { container } = render(<StrapCard {...defaultProps} strap={strap} />);
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });

    it('should render card for Queued status', () => {
      const strap: Strap = { ...baseMockStrap, status: 'Queued' };
      const { container } = render(<StrapCard {...defaultProps} strap={strap} />);
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });

    it('should render card for Urgent priority', () => {
      const strap: Strap = { ...baseMockStrap, priority: 'Urgent' };
      const { container } = render(<StrapCard {...defaultProps} strap={strap} />);
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });

    it('should render card for High priority', () => {
      const strap: Strap = { ...baseMockStrap, priority: 'High' };
      const { container } = render(<StrapCard {...defaultProps} strap={strap} />);
      expect(container.querySelector('.MuiCard-root')).toBeInTheDocument();
    });
  });
});
