/**
 * StrapCard Tests
 * Story 4.5.3: Prototype Size System & Manual Kanban Entry - AC #4
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StrapCard } from '../StrapCard';
import type { Strap, WorkflowStep } from '@shared/types';

// Mock @dnd-kit/core
vi.mock('@dnd-kit/core', () => ({
  useDraggable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    transform: null,
    isDragging: false,
  }),
}));

// Mock StepActionMenu component
vi.mock('../StepActionMenu', () => ({
  StepActionMenu: () => <div data-testid="step-action-menu">Action Menu</div>,
}));

const mockWorkflowStep: WorkflowStep = {
  index: 0,
  name: 'Assembly',
  type: 'Standard',
  description: 'Assembly step',
  requiredComponents: [],
  estimatedDuration: 30,
  qualityChecks: [],
};

const createMockStrap = (overrides: Partial<Strap> = {}): Strap => ({
  uid: 'STR-2025-001',
  workflowId: 'workflow-1',
  workflowVersion: 1,
  productLine: 'Respiration',
  priority: 'Normal',
  status: 'InProgress',
  currentStepIndex: 0,
  stepHistory: [
    {
      stepIndex: 0,
      startedAt: new Date('2025-01-01T10:00:00Z'),
      completedAt: null,
      performedBy: null,
      skipped: false,
    },
  ],
  components: [],
  pcbId: null,
  orderId: null,
  notes: null,
  assignedTo: null,
  startedAt: new Date('2025-01-01T10:00:00Z'),
  completedAt: null,
  createdAt: new Date('2025-01-01T10:00:00Z'),
  updatedAt: new Date('2025-01-01T10:00:00Z'),
  size: null,
  workflowSnapshot: {
    id: 'workflow-1',
    name: 'Test Workflow',
    version: 1,
    productLine: 'Respiration',
    description: 'Test workflow',
    isActive: true,
    createdBy: 'user-1',
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    steps: [mockWorkflowStep],
  },
  ...overrides,
});

describe('StrapCard - Story 4.5.3 Size Display (AC #4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Size Display', () => {
    it('should display size S correctly', () => {
      const strap = createMockStrap({ size: 'S' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText(/Size: S/i)).toBeInTheDocument();
    });

    it('should display size M correctly', () => {
      const strap = createMockStrap({ size: 'M' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText(/Size: M/i)).toBeInTheDocument();
    });

    it('should display size L correctly', () => {
      const strap = createMockStrap({ size: 'L' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText(/Size: L/i)).toBeInTheDocument();
    });

    it('should display size N/A correctly', () => {
      const strap = createMockStrap({ size: 'N/A' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText(/Size: N\/A/i)).toBeInTheDocument();
    });

    it('should display "Size: N/A" for straps without size (backward compatibility - AC #4)', () => {
      const strap = createMockStrap({ size: null });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      // Should display "Size: N/A" text for legacy straps without size
      expect(screen.getByText(/Size: N\/A/i)).toBeInTheDocument();
    });

    it('should display "Size: N/A" for straps with undefined size', () => {
      const strap = createMockStrap({ size: undefined });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText(/Size: N\/A/i)).toBeInTheDocument();
    });
  });

  describe('Card Basic Rendering', () => {
    it('should render strap UID', () => {
      const strap = createMockStrap({ uid: 'STR-2025-042' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText('STR-2025-042')).toBeInTheDocument();
    });

    it('should render product line', () => {
      const strap = createMockStrap();
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Blast"
        />
      );

      expect(screen.getByText('Blast')).toBeInTheDocument();
    });

    it('should render with size and product line together', () => {
      const strap = createMockStrap({ size: 'M' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Internal"
        />
      );

      expect(screen.getByText('Internal')).toBeInTheDocument();
      expect(screen.getByText(/Size: M/i)).toBeInTheDocument();
    });
  });

  describe('Priority Display', () => {
    it('should display Urgent priority chip', () => {
      const strap = createMockStrap({ priority: 'Urgent', size: 'S' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText('Urgent')).toBeInTheDocument();
      expect(screen.getByText(/Size: S/i)).toBeInTheDocument();
    });

    it('should display High priority chip', () => {
      const strap = createMockStrap({ priority: 'High', size: 'L' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText('High')).toBeInTheDocument();
      expect(screen.getByText(/Size: L/i)).toBeInTheDocument();
    });

    it('should not display chip for Normal priority', () => {
      const strap = createMockStrap({ priority: 'Normal', size: 'M' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.queryByText('Normal')).not.toBeInTheDocument();
      expect(screen.getByText(/Size: M/i)).toBeInTheDocument();
    });
  });

  describe('Component and PCB Status', () => {
    it('should display component count', () => {
      const strap = createMockStrap({
        size: 'S',
        components: ['comp-1', 'comp-2', 'comp-3'],
      });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText('3')).toBeInTheDocument();
      expect(screen.getByText(/Size: S/i)).toBeInTheDocument();
    });

    it('should display PCB status with size', () => {
      const strap = createMockStrap({ size: 'M', pcbId: 'pcb-123' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
        />
      );

      expect(screen.getByText(/PCB/i)).toBeInTheDocument();
      expect(screen.getByText(/Size: M/i)).toBeInTheDocument();
    });
  });

  describe('Drag Overlay Mode', () => {
    it('should not render action menu in drag overlay mode', () => {
      const strap = createMockStrap({ size: 'L' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
          isDragOverlay={true}
        />
      );

      expect(screen.queryByTestId('step-action-menu')).not.toBeInTheDocument();
      expect(screen.getByText(/Size: L/i)).toBeInTheDocument();
    });

    it('should render action menu when not in drag overlay mode', () => {
      const strap = createMockStrap({ size: 'S' });
      render(
        <StrapCard
          strap={strap}
          workflowStep={mockWorkflowStep}
          productLine="Respiration"
          isDragOverlay={false}
        />
      );

      expect(screen.getByTestId('step-action-menu')).toBeInTheDocument();
      expect(screen.getByText(/Size: S/i)).toBeInTheDocument();
    });
  });
});
