/**
 * Metrics Service
 * Story 4.5: Strap Completion and Inventory Entry - Task 5
 *
 * Handles calculation of completion metrics for finished straps (AC #6)
 */

import { Strap } from '@prisma/client';
import { CompletionMetrics, StepHistoryEntry, StrapComponent } from '@strap-tracker/shared/types';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';

export class MetricsService {
  /**
   * Calculate comprehensive completion metrics for a strap (AC #6)
   * @param strap - The strap to calculate metrics for
   * @returns Completion metrics including durations, resources, and bottlenecks
   */
  async calculateCompletionMetrics(strap: Strap): Promise<CompletionMetrics> {
    try {
      // Parse JSON fields
      const stepHistory = strap.stepHistory as StepHistoryEntry[];
      const components = strap.components as StrapComponent[];
      const workflowSnapshot = strap.workflowSnapshot as any;

      // Calculate total duration
      const totalDurationMs = strap.completedAt && strap.startedAt
        ? new Date(strap.completedAt).getTime() - new Date(strap.startedAt).getTime()
        : 0;

      // Calculate per-step durations
      const stepDurations = stepHistory
        .filter(entry => entry.completedAt)
        .map(entry => {
          const durationMs = entry.duration || 0;
          const stepName = workflowSnapshot.steps?.[entry.stepIndex]?.name || `Step ${entry.stepIndex}`;

          return {
            stepIndex: entry.stepIndex,
            stepName,
            durationMs,
          };
        });

      // Calculate resource consumption from inventory adjustments
      const inventoryAdjustments = await prisma.inventoryAdjustment.findMany({
        where: {
          relatedStrapId: strap.uid,
          adjustmentType: 'Consumption',
        },
        include: {
          component: true,
        },
      });

      const resourcesConsumed = inventoryAdjustments.map(adj => ({
        componentId: adj.componentId,
        componentName: adj.component.name,
        quantity: Math.abs(Number(adj.quantityChange)),
      }));

      // Identify bottleneck steps (top 3 longest durations)
      const sortedByDuration = [...stepDurations].sort((a, b) => b.durationMs - a.durationMs);
      const bottleneckSteps = sortedByDuration.slice(0, 3).map(step => step.stepIndex);

      const metrics: CompletionMetrics = {
        totalDurationMs,
        stepDurations,
        resourcesConsumed,
        bottleneckSteps,
      };

      logger.info('Completion metrics calculated', {
        strapUid: strap.uid,
        totalDurationMs,
        stepCount: stepDurations.length,
        resourceCount: resourcesConsumed.length,
      });

      return metrics;
    } catch (error) {
      logger.error('Failed to calculate completion metrics', {
        strapUid: strap.uid,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw new Error(`Failed to calculate completion metrics: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Calculate metrics for multiple straps (batch operation)
   * @param straps - Array of straps to calculate metrics for
   * @returns Array of completion metrics
   */
  async calculateBatchMetrics(straps: Strap[]): Promise<CompletionMetrics[]> {
    const metricsPromises = straps.map(strap => this.calculateCompletionMetrics(strap));
    return Promise.all(metricsPromises);
  }

  /**
   * Get average metrics for a workflow
   * @param workflowId - Workflow ID to calculate averages for
   * @returns Average metrics across all completed straps in the workflow
   */
  async getWorkflowAverageMetrics(workflowId: string): Promise<{
    avgTotalDurationMs: number;
    avgStepDurations: Array<{ stepIndex: number; avgDurationMs: number }>;
    totalStrapsCompleted: number;
  }> {
    const finishedStraps = await prisma.finishedStrap.findMany({
      where: {
        strap: {
          workflowId,
        },
      },
      include: {
        strap: true,
      },
    });

    if (finishedStraps.length === 0) {
      return {
        avgTotalDurationMs: 0,
        avgStepDurations: [],
        totalStrapsCompleted: 0,
      };
    }

    // Calculate average total duration
    const totalDurations = finishedStraps.map(fs => {
      const metrics = fs.completionMetrics as CompletionMetrics;
      return metrics.totalDurationMs;
    });
    const avgTotalDurationMs = totalDurations.reduce((sum, val) => sum + val, 0) / totalDurations.length;

    // Calculate average per-step durations
    const stepDurationMap = new Map<number, number[]>();
    finishedStraps.forEach(fs => {
      const metrics = fs.completionMetrics as CompletionMetrics;
      metrics.stepDurations.forEach(sd => {
        if (!stepDurationMap.has(sd.stepIndex)) {
          stepDurationMap.set(sd.stepIndex, []);
        }
        stepDurationMap.get(sd.stepIndex)!.push(sd.durationMs);
      });
    });

    const avgStepDurations = Array.from(stepDurationMap.entries()).map(([stepIndex, durations]) => ({
      stepIndex,
      avgDurationMs: durations.reduce((sum, val) => sum + val, 0) / durations.length,
    }));

    return {
      avgTotalDurationMs,
      avgStepDurations,
      totalStrapsCompleted: finishedStraps.length,
    };
  }
}

// Singleton export
export const metricsService = new MetricsService();
