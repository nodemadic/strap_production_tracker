import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { DndContext, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { KanbanColumn } from '../../../src/components/kanban/KanbanColumn';
import { StrapCard } from '../../../src/components/kanban/StrapCard';
import type { WorkflowStep, Strap } from '@shared/types';

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('Drag and Drop Integration', () => {
  const mockWorkflowStep: WorkflowStep = {
    id: 'step-1',
    order: 0,
    name: 'Assembly',
    type: 'Action',
    requiredComponents: [],
    estimatedDuration: 30,
  };

  const mockStrap: Strap = {
    uid: 'STRAP-001',
    workflowId: 'workflow-1',
    workflowVersion: 1,
    currentStepIndex: 0,
    status: 'InProgress',
    priority: 'Normal',
    components: [
      { componentId: 'comp-1', quantity: 2, consumedAt: null },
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

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('DndContext Integration', () => {
    it('should render draggable StrapCard within DndContext', () => {
      const TestComponent = () => {
        const sensors = useSensors(useSensor(PointerSensor));
        return (
          <DndContext sensors={sensors}>
            <StrapCard
              strap={mockStrap}
              workflowStep={mockWorkflowStep}
              productLine="Respiration"
            />
          </DndContext>
        );
      };

      render(<TestComponent />);
      expect(screen.getByText('STRAP-001')).toBeInTheDocument();
    });

    it('should render droppable KanbanColumn within DndContext', () => {
      const TestComponent = () => {
        const sensors = useSensors(useSensor(PointerSensor));
        return (
          <DndContext sensors={sensors}>
            <KanbanColumn
              step={mockWorkflowStep}
              stepIndex={0}
              straps={[mockStrap]}
              width={320}
              onWidthChange={vi.fn()}
              productLine="Respiration"
            />
          </DndContext>
        );
      };

      render(<TestComponent />);
      expect(screen.getByText('Assembly')).toBeInTheDocument();
      expect(screen.getByText('STRAP-001')).toBeInTheDocument();
    });

    it('should handle drag end event', () => {
      const handleDragEnd = vi.fn((event: DragEndEvent) => {
        expect(event.active).toBeDefined();
      });

      const TestComponent = () => {
        const sensors = useSensors(useSensor(PointerSensor));
        return (
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <KanbanColumn
              step={mockWorkflowStep}
              stepIndex={0}
              straps={[mockStrap]}
              width={320}
              onWidthChange={vi.fn()}
              productLine="Respiration"
            />
          </DndContext>
        );
      };

      render(<TestComponent />);
      expect(screen.getByText('STRAP-001')).toBeInTheDocument();
    });
  });

  describe('Multiple Columns Drag and Drop', () => {
    it('should render multiple droppable columns', () => {
      const step1: WorkflowStep = { ...mockWorkflowStep, id: 'step-1', name: 'Assembly' };
      const step2: WorkflowStep = { ...mockWorkflowStep, id: 'step-2', name: 'Testing', order: 1 };

      const TestComponent = () => {
        const sensors = useSensors(useSensor(PointerSensor));
        return (
          <DndContext sensors={sensors}>
            <div style={{ display: 'flex', gap: '16px' }}>
              <KanbanColumn
                step={step1}
                stepIndex={0}
                straps={[mockStrap]}
                width={320}
                onWidthChange={vi.fn()}
                productLine="Respiration"
              />
              <KanbanColumn
                step={step2}
                stepIndex={1}
                straps={[]}
                width={320}
                onWidthChange={vi.fn()}
                productLine="Respiration"
              />
            </div>
          </DndContext>
        );
      };

      render(<TestComponent />);
      expect(screen.getByText('Assembly')).toBeInTheDocument();
      expect(screen.getByText('Testing')).toBeInTheDocument();
      expect(screen.getByText('STRAP-001')).toBeInTheDocument();
    });
  });

  describe('Drag Overlay', () => {
    it('should render StrapCard in overlay mode', () => {
      render(
        <StrapCard
          strap={mockStrap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
          isDragOverlay={true}
        />
      );
      expect(screen.getByText('STRAP-001')).toBeInTheDocument();
    });
  });

  describe('Visual Feedback', () => {
    it('should render column with droppable area', () => {
      const TestComponent = () => {
        const sensors = useSensors(useSensor(PointerSensor));
        return (
          <DndContext sensors={sensors}>
            <KanbanColumn
              step={mockWorkflowStep}
              stepIndex={0}
              straps={[]}
              width={320}
              onWidthChange={vi.fn()}
              productLine="Respiration"
            />
          </DndContext>
        );
      };

      const { container } = render(<TestComponent />);
      // Column should render with empty state
      expect(screen.getByText('No straps in this step')).toBeInTheDocument();
    });

    it('should render draggable card with proper cursor', () => {
      const TestComponent = () => {
        const sensors = useSensors(useSensor(PointerSensor));
        return (
          <DndContext sensors={sensors}>
            <StrapCard
              strap={mockStrap}
              workflowStep={mockWorkflowStep}
              productLine="Respiration"
            />
          </DndContext>
        );
      };

      const { container } = render(<TestComponent />);
      const card = container.querySelector('.MuiCard-root');
      expect(card).toBeInTheDocument();
    });
  });
});
