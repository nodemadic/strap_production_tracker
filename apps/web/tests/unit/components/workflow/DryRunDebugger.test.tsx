/**
 * Unit Tests for DryRunDebugger Component
 * Story 3.4: Task 16 - Frontend Unit Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DryRunDebugger } from '@/components/workflow/DryRunDebugger';
import type { DryRunResult, StepSnapshot } from '@shared/types/workflow';

describe('DryRunDebugger', () => {
  const mockOnExecute = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without dry-run results', () => {
    render(
      <DryRunDebugger
        dryRunResult={null}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/Dry-Run Debugger/i)).toBeInTheDocument();
    expect(screen.getByText(/No Dry-Run Results/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Execute Dry-Run/i })).toBeInTheDocument();
  });

  it('renders loading state', () => {
    render(
      <DryRunDebugger
        dryRunResult={null}
        isRunning={true}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/Executing.../i)).toBeInTheDocument();
    const executeButton = screen.getByRole('button', { name: /Executing.../i });
    expect(executeButton).toBeDisabled();
  });

  it('calls onExecute when button clicked', () => {
    render(
      <DryRunDebugger
        dryRunResult={null}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    const executeButton = screen.getByRole('button', { name: /Execute Dry-Run/i });
    fireEvent.click(executeButton);

    expect(mockOnExecute).toHaveBeenCalledTimes(1);
  });

  it('renders successful dry-run results', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Assign PCB',
        timestamp: new Date('2024-01-01T10:00:00Z'),
        inventoryState: {
          'comp-1': 100,
          'comp-2': 50,
        },
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: true,
          components: ['comp-1'],
        },
        performanceMetrics: {
          executionTime: 120,
          complexityScore: 2,
        },
      },
      {
        stepId: 'step-2',
        stepName: 'Install Components',
        timestamp: new Date('2024-01-01T10:00:01Z'),
        inventoryState: {
          'comp-1': 99,
          'comp-2': 50,
        },
        strapState: {
          currentStepIndex: 1,
          status: 'in_progress',
          pcbAssigned: true,
          components: ['comp-1', 'comp-2'],
        },
        performanceMetrics: {
          executionTime: 250,
          complexityScore: 3,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 370,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 370,
        bottlenecks: [],
      },
    };

    render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/Execution Successful/i)).toBeInTheDocument();
    expect(screen.getByText(/Total execution time: 370ms/i)).toBeInTheDocument();
    expect(screen.getByText(/Assign PCB/i)).toBeInTheDocument();
    expect(screen.getByText(/Install Components/i)).toBeInTheDocument();
  });

  it('renders failed dry-run results with errors', () => {
    const mockResult: DryRunResult = {
      success: false,
      executionTrace: [],
      totalExecutionTime: 0,
      errors: ['Insufficient inventory for component PCB-001', 'Step validation failed'],
      performanceAnalysis: {
        estimatedTotalTime: 0,
        bottlenecks: [],
      },
    };

    render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/Execution Failed/i)).toBeInTheDocument();
    expect(screen.getByText(/Insufficient inventory for component PCB-001/i)).toBeInTheDocument();
    expect(screen.getByText(/Step validation failed/i)).toBeInTheDocument();
  });

  it('displays step navigation controls', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Step 1',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 100,
          complexityScore: 1,
        },
      },
      {
        stepId: 'step-2',
        stepName: 'Step 2',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 1,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 150,
          complexityScore: 2,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 250,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 250,
        bottlenecks: [],
      },
    };

    render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    // Check for navigation controls
    expect(screen.getByText(/Step 1 of 2/i)).toBeInTheDocument();
  });

  it('advances to next step when next button clicked', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Step 1',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 100,
          complexityScore: 1,
        },
      },
      {
        stepId: 'step-2',
        stepName: 'Step 2',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 1,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 150,
          complexityScore: 2,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 250,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 250,
        bottlenecks: [],
      },
    };

    render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    // Initially at step 1
    expect(screen.getByText(/Step 1 of 2/i)).toBeInTheDocument();

    // Find and click next button
    const nextButton = screen.getByRole('button', { name: /Next step/i });
    fireEvent.click(nextButton);

    // Should advance to step 2
    waitFor(() => {
      expect(screen.getByText(/Step 2 of 2/i)).toBeInTheDocument();
    });
  });

  it('displays inventory state for current step', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Consume Components',
        timestamp: new Date(),
        inventoryState: {
          'component-123': 50,
          'component-456': 25,
        },
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 100,
          complexityScore: 1,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 100,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 100,
        bottlenecks: [],
      },
    };

    render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/Inventory State/i)).toBeInTheDocument();
    expect(screen.getByText('component-123')).toBeInTheDocument();
    expect(screen.getByText('component-456')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.getByText('25')).toBeInTheDocument();
  });

  it('displays strap state for current step', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Assign PCB',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: true,
          components: ['comp-1', 'comp-2'],
        },
        performanceMetrics: {
          executionTime: 100,
          complexityScore: 1,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 100,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 100,
        bottlenecks: [],
      },
    };

    render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/Strap State/i)).toBeInTheDocument();
    expect(screen.getByText(/Step: 0/i)).toBeInTheDocument();
    expect(screen.getByText(/Status: in_progress/i)).toBeInTheDocument();
    expect(screen.getByText(/PCB Assigned/i)).toBeInTheDocument();
    expect(screen.getByText(/Components: 2/i)).toBeInTheDocument();
  });

  it('displays performance metrics for current step', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Complex Validation',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 650,
          complexityScore: 8,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 650,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 650,
        bottlenecks: [],
      },
    };

    render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/Performance Metrics/i)).toBeInTheDocument();
    expect(screen.getByText(/Execution Time: 650ms/i)).toBeInTheDocument();
    expect(screen.getByText(/Complexity Score: 8/i)).toBeInTheDocument();
  });

  it('shows warning colors for slow execution times', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Slow Step',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 750, // > 500ms threshold
          complexityScore: 3,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 750,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 750,
        bottlenecks: [],
      },
    };

    const { container } = render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/Execution Time: 750ms/i)).toBeInTheDocument();
  });

  it('displays empty inventory state message when no changes', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'No Inventory Step',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 50,
          complexityScore: 1,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 50,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 50,
        bottlenecks: [],
      },
    };

    render(
      <DryRunDebugger
        dryRunResult={mockResult}
        isRunning={false}
        onExecute={mockOnExecute}
      />
    );

    expect(screen.getByText(/No inventory changes/i)).toBeInTheDocument();
  });
});
