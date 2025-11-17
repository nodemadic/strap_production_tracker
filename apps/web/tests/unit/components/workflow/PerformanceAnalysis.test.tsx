/**
 * Unit Tests for PerformanceAnalysis Component
 * Story 3.4: Task 16 - Frontend Unit Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PerformanceAnalysis } from '@/components/workflow/PerformanceAnalysis';
import type { DryRunResult, StepSnapshot } from '@shared/types/workflow';

describe('PerformanceAnalysis', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders with no performance data', () => {
    render(<PerformanceAnalysis dryRunResult={null} />);

    expect(screen.getByText(/Performance Analysis/i)).toBeInTheDocument();
    expect(screen.getByText(/No Performance Data/i)).toBeInTheDocument();
    expect(screen.getByText(/Execute a dry-run to view performance analysis/i)).toBeInTheDocument();
  });

  it('displays total execution time', () => {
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
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 1250,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 1300,
        bottlenecks: [],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText('1250ms')).toBeInTheDocument();
    expect(screen.getByText(/Estimated: 1300ms/i)).toBeInTheDocument();
  });

  it('displays average step execution time', () => {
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
          executionTime: 200,
          complexityScore: 2,
        },
      },
      {
        stepId: 'step-3',
        stepName: 'Step 3',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 2,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 300,
          complexityScore: 3,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 600,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 600,
        bottlenecks: [],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    // Average should be (100 + 200 + 300) / 3 = 200
    expect(screen.getByText('200.0ms')).toBeInTheDocument();
    expect(screen.getByText(/3 steps total/i)).toBeInTheDocument();
  });

  it('displays step execution times with progress bars', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Fast Step',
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
        stepName: 'Slow Step',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 1,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 600,
          complexityScore: 5,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 700,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 700,
        bottlenecks: [],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText('Fast Step')).toBeInTheDocument();
    expect(screen.getByText('Slow Step')).toBeInTheDocument();
    expect(screen.getByText('100ms')).toBeInTheDocument();
    expect(screen.getByText('600ms')).toBeInTheDocument();
  });

  it('identifies and displays bottlenecks', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Normal Step',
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
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 100,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 100,
        bottlenecks: [
          {
            stepIndex: 0,
            stepName: 'Normal Step',
            executionTime: 750,
            reason: 'Complex formula evaluation taking excessive time',
          },
          {
            stepIndex: 1,
            stepName: 'Database Query',
            executionTime: 1200,
            reason: 'Large inventory check without proper indexing',
          },
        ],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText(/Identified Bottlenecks/i)).toBeInTheDocument();
    expect(screen.getByText(/Complex formula evaluation taking excessive time/i)).toBeInTheDocument();
    expect(screen.getByText(/Large inventory check without proper indexing/i)).toBeInTheDocument();
    expect(screen.getByText('750ms')).toBeInTheDocument();
    expect(screen.getByText('1200ms')).toBeInTheDocument();
  });

  it('displays no bottlenecks message when none detected', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Fast Step',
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

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText(/No Bottlenecks Detected/i)).toBeInTheDocument();
    expect(screen.getByText(/All steps executed within acceptable time limits/i)).toBeInTheDocument();
  });

  it('displays bottleneck count', () => {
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
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 100,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 100,
        bottlenecks: [
          {
            stepIndex: 0,
            stepName: 'Bottleneck 1',
            executionTime: 600,
            reason: 'Slow',
          },
          {
            stepIndex: 1,
            stepName: 'Bottleneck 2',
            executionTime: 700,
            reason: 'Very slow',
          },
        ],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('provides performance recommendations for high execution time', () => {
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
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 6000, // > 5000ms threshold
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 6000,
        bottlenecks: [],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText(/Performance Recommendations/i)).toBeInTheDocument();
    expect(screen.getByText(/Total execution time exceeds 5 seconds/i)).toBeInTheDocument();
  });

  it('provides recommendations for high complexity steps', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Complex Step',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 200,
          complexityScore: 8, // > 5 threshold
        },
      },
      {
        stepId: 'step-2',
        stepName: 'Another Complex Step',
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
          complexityScore: 7, // > 5 threshold
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 350,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 350,
        bottlenecks: [],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText(/2 step\(s\) have high complexity/i)).toBeInTheDocument();
  });

  it('shows optimal message when no recommendations needed', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Fast Step',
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
      {
        stepId: 'step-2',
        stepName: 'Another Fast Step',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 1,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 75,
          complexityScore: 2,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 125,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 125,
        bottlenecks: [],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText(/Workflow performance is optimal/i)).toBeInTheDocument();
  });

  it('highlights slow steps in visualization', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Fast Step',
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
        stepName: 'Slow Step',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 1,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 800, // > 500ms threshold
          complexityScore: 6,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 900,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 900,
        bottlenecks: [],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText('Fast Step')).toBeInTheDocument();
    expect(screen.getByText('Slow Step')).toBeInTheDocument();
    expect(screen.getByText('800ms')).toBeInTheDocument();
  });

  it('calculates percentage of max execution time correctly', () => {
    const mockStepSnapshots: StepSnapshot[] = [
      {
        stepId: 'step-1',
        stepName: 'Medium Step',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 500, // 50% of max
          complexityScore: 3,
        },
      },
      {
        stepId: 'step-2',
        stepName: 'Slowest Step',
        timestamp: new Date(),
        inventoryState: {},
        strapState: {
          currentStepIndex: 1,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 1000, // 100% of max
          complexityScore: 5,
        },
      },
    ];

    const mockResult: DryRunResult = {
      success: true,
      executionTrace: mockStepSnapshots,
      totalExecutionTime: 1500,
      errors: [],
      performanceAnalysis: {
        estimatedTotalTime: 1500,
        bottlenecks: [],
      },
    };

    render(<PerformanceAnalysis dryRunResult={mockResult} />);

    expect(screen.getByText(/50\.0% of max/i)).toBeInTheDocument();
    expect(screen.getByText(/100\.0% of max/i)).toBeInTheDocument();
  });
});
