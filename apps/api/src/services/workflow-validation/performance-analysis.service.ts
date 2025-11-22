/**
 * Performance Analysis Service
 * Story 3.4: AC #5 - Performance analysis and bottleneck identification
 * Analyzes workflow execution performance and identifies issues
 */

import type {
  WorkflowStep,
  StepSnapshot,
  DryRunResult,
} from '@strap-tracker/shared/types/workflow';

export class PerformanceAnalysisService {
  /**
   * Calculate complexity score for a step
   * AC #5: Performance analysis
   */
  calculateStepComplexity(step: WorkflowStep): number {
    let complexity = 1; // Base complexity

    // Add complexity for required components
    complexity += (step.requiredComponents?.length || 0) * 2;

    // Add complexity for conditional components
    complexity += (step.conditionalComponents?.length || 0) * 3;

    // Add complexity for formulas
    for (const rc of step.requiredComponents || []) {
      if (typeof rc.quantity === 'string') {
        complexity += rc.quantity.length / 10; // Formula complexity
      }
    }

    for (const cc of step.conditionalComponents || []) {
      if (typeof cc.quantity === 'string') {
        complexity += cc.quantity.length / 10;
      }
      complexity += cc.condition.length / 10; // Condition complexity
    }

    return Math.round(complexity);
  }

  /**
   * Analyze performance and identify bottlenecks
   * AC #5: Performance analysis identifies potential bottlenecks
   */
  analyzePerformance(
    executionTrace: StepSnapshot[],
    steps: WorkflowStep[]
  ): DryRunResult['performanceAnalysis'] {
    const bottlenecks: Array<{
      stepIndex: number;
      reason: string;
      executionTime: number;
    }> = [];

    // Calculate threshold for bottleneck (e.g., > 500ms or > 2x average)
    const avgExecutionTime =
      executionTrace.reduce(
        (sum, snapshot) => sum + snapshot.performanceMetrics.executionTime,
        0
      ) / executionTrace.length;
    const threshold = Math.max(500, avgExecutionTime * 2);

    // Identify bottlenecks
    for (const snapshot of executionTrace) {
      const step = steps[snapshot.stepIndex];
      const reasons: string[] = [];

      // Check execution time
      if (snapshot.performanceMetrics.executionTime > threshold) {
        reasons.push(
          `High execution time: ${snapshot.performanceMetrics.executionTime}ms`
        );
      }

      // Check complexity
      if (snapshot.performanceMetrics.complexityScore > 20) {
        reasons.push(
          `High complexity score: ${snapshot.performanceMetrics.complexityScore}`
        );
      }

      // Check for large component lists
      if ((step.requiredComponents?.length || 0) > 50) {
        reasons.push(`Large inventory check: ${step.requiredComponents?.length} components`);
      }

      // Check for complex formulas
      for (const rc of step.requiredComponents || []) {
        if (typeof rc.quantity === 'string' && rc.quantity.length > 100) {
          reasons.push('Complex formula detected');
          break;
        }
      }

      if (reasons.length > 0) {
        bottlenecks.push({
          stepIndex: snapshot.stepIndex,
          reason: reasons.join('; '),
          executionTime: snapshot.performanceMetrics.executionTime,
        });
      }
    }

    // Calculate estimated total time
    const estimatedTotalTime = steps.reduce(
      (sum, step) => sum + step.estimatedDuration,
      0
    );

    return {
      bottlenecks,
      estimatedTotalTime,
    };
  }
}
