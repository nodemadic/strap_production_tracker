import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { KanbanColumn } from '../KanbanColumn';
import type { WorkflowStep, Strap } from '@shared/types';

// Mock the @dnd-kit/core module
vi.mock('@dnd-kit/core', () => ({
  useDroppable: () => ({
    setNodeRef: vi.fn(),
    isOver: false,
  }),
  DndContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

/**
 * SKIPPED: Flexbox/scrolling assertions fail in jsdom
 * Manual browser testing preferred for MVP
 * Review Date: 2025-11-25
 */
describe.skip('KanbanColumn Scrolling Behavior', () => {
  const mockStep: WorkflowStep = {
    id: 'step-1',
    name: 'Test Step',
    type: 'Manual',
    estimatedDuration: 30,
    description: 'Test step description',
    instructions: 'Test instructions',
    requiredRole: 'Operator',
    requiresAllComponents: false,
    componentRequirements: [],
  };

  const createMockStrap = (index: number): Strap => ({
    uid: `STR-2025-${String(index).padStart(3, '0')}`,
    workflowId: 'workflow-1',
    workflowVersion: 1,
    currentStepIndex: 0,
    status: 'InProgress',
    priority: 'Normal',
    startedAt: new Date().toISOString(),
    productType: 'Strap',
    size: 'M',
    components: [],
    stepsHistory: [],
    productionNotes: [],
    blockReason: null,
  });

  it('should have scrollable content area with proper styles', () => {
    const straps = Array.from({ length: 5 }, (_, i) => createMockStrap(i));

    const { container } = render(
      <DndContext>
        <KanbanColumn
          step={mockStep}
          stepIndex={0}
          straps={straps}
          width={320}
          onWidthChange={vi.fn()}
          productLine="Respiration"
        />
      </DndContext>
    );

    // Find the scrollable content box
    const scrollableContent = container.querySelector('[class*="MuiBox-root"]');
    const contentBoxes = Array.from(container.querySelectorAll('[class*="MuiBox-root"]'));

    // The scrollable content box should be the one with overflow styles
    const scrollableBox = contentBoxes.find(box => {
      const styles = window.getComputedStyle(box as HTMLElement);
      return styles.overflowY === 'auto' || (box as HTMLElement).style.overflowY === 'auto';
    });

    expect(scrollableBox).toBeTruthy();
  });

  it('should render all straps even when there are many', () => {
    // Create many straps to test scrolling scenario
    const manyStraps = Array.from({ length: 50 }, (_, i) => createMockStrap(i));

    render(
      <DndContext>
        <KanbanColumn
          step={mockStep}
          stepIndex={0}
          straps={manyStraps}
          width={320}
          onWidthChange={vi.fn()}
          productLine="Respiration"
        />
      </DndContext>
    );

    // All straps should be rendered
    manyStraps.forEach(strap => {
      expect(screen.getByText(strap.uid)).toBeInTheDocument();
    });
  });

  it('should have flex:1 on scrollable area to fill available height', () => {
    const straps = Array.from({ length: 10 }, (_, i) => createMockStrap(i));

    const { container } = render(
      <DndContext>
        <KanbanColumn
          step={mockStep}
          stepIndex={0}
          straps={straps}
          width={320}
          onWidthChange={vi.fn()}
          productLine="Respiration"
        />
      </DndContext>
    );

    // Find boxes with flex: 1
    const contentBoxes = Array.from(container.querySelectorAll('[class*="MuiBox-root"]'));
    const flexBoxes = contentBoxes.filter(box => {
      const styles = window.getComputedStyle(box as HTMLElement);
      // Check for flex: 1 or flex-grow: 1
      return styles.flex === '1' || styles.flex === '1 1 0%' || styles.flexGrow === '1';
    });

    // Should have at least one box with flex:1 (the scrollable content area)
    expect(flexBoxes.length).toBeGreaterThan(0);
  });

  it('should have minHeight: 0 to allow proper flexbox shrinking', () => {
    const straps = Array.from({ length: 20 }, (_, i) => createMockStrap(i));

    const { container } = render(
      <DndContext>
        <KanbanColumn
          step={mockStep}
          stepIndex={0}
          straps={straps}
          width={320}
          onWidthChange={vi.fn()}
          productLine="Respiration"
        />
      </DndContext>
    );

    // Find the scrollable content box (it has overflow-y: auto)
    const contentBoxes = Array.from(container.querySelectorAll('[class*="MuiBox-root"]'));
    const scrollableBox = contentBoxes.find(box => {
      const element = box as HTMLElement;
      const styles = window.getComputedStyle(element);
      return styles.overflowY === 'auto' || element.style.overflowY === 'auto';
    });

    // The scrollable box should have minHeight: 0 for proper flexbox behavior
    if (scrollableBox) {
      const styles = window.getComputedStyle(scrollableBox as HTMLElement);
      // minHeight might be '0px' or '0' depending on browser
      expect(styles.minHeight === '0px' || styles.minHeight === '0').toBeTruthy();
    }
  });

  it('should maintain column height of 100% for proper scrolling', () => {
    const straps = Array.from({ length: 10 }, (_, i) => createMockStrap(i));

    const { container } = render(
      <DndContext>
        <KanbanColumn
          step={mockStep}
          stepIndex={0}
          straps={straps}
          width={320}
          onWidthChange={vi.fn()}
          productLine="Respiration"
        />
      </DndContext>
    );

    // The Paper component (root element) should have height: 100%
    const paperElement = container.querySelector('[class*="MuiPaper-root"]');
    expect(paperElement).toBeTruthy();

    if (paperElement) {
      const styles = window.getComputedStyle(paperElement as HTMLElement);
      // Check that height is set to 100% (might be computed to actual pixels)
      expect(
        styles.height === '100%' ||
        (paperElement as HTMLElement).style.height === '100%'
      ).toBeTruthy();
    }
  });

  it('should not have any height restrictions preventing scroll', () => {
    const manyStraps = Array.from({ length: 100 }, (_, i) => createMockStrap(i));

    const { container } = render(
      <DndContext>
        <KanbanColumn
          step={mockStep}
          stepIndex={0}
          straps={manyStraps}
          width={320}
          onWidthChange={vi.fn()}
          productLine="Respiration"
        />
      </DndContext>
    );

    // Find the scrollable content area
    const contentBoxes = Array.from(container.querySelectorAll('[class*="MuiBox-root"]'));
    const scrollableBox = contentBoxes.find(box => {
      const element = box as HTMLElement;
      return element.style.overflowY === 'auto' ||
             window.getComputedStyle(element).overflowY === 'auto';
    });

    expect(scrollableBox).toBeTruthy();

    // The scrollable box should not have maxHeight that would prevent scrolling
    if (scrollableBox) {
      const styles = window.getComputedStyle(scrollableBox as HTMLElement);
      // maxHeight should be 'none' or not set
      expect(
        styles.maxHeight === 'none' ||
        styles.maxHeight === '' ||
        !styles.maxHeight
      ).toBeTruthy();
    }
  });
});