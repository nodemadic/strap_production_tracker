/**
 * Metrics Service
 * Story 4.5: Strap Completion and Inventory Entry - Task 5
 *
 * Handles calculation of completion metrics for finished straps (AC #6)
 */

import { Strap } from '@prisma/client';
import { CompletionMetrics, StepHistoryEntry } from '@strap-tracker/shared/types';
import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';

export class MetricsService {
  /**
   * Calculate comprehensive completion metrics for a strap (AC #6)
   * @param strap - The strap to calculate metrics for
   * @returns Completion metrics including durations, resources, and bottlenecks
   */
  async calculateCompletionMetrics(strap: Strap): Promise<CompletionMetrics> {
    try {
      // Parse JSON fields - Prisma returns JsonValue, cast via unknown
      const stepHistory = strap.stepHistory as unknown as StepHistoryEntry[];
      const workflowSnapshot = strap.workflowSnapshot as any;

      // Calculate total duration
      const totalDurationMs = strap.completedAt && strap.startedAt
        ? new Date(strap.completedAt).getTime() - new Date(strap.startedAt).getTime()
        : 0;

      // Calculate per-step durations
      // Handle both stepIndex (0-based) and stepNumber (1-based) for backward compatibility with seed data
      const stepDurations = stepHistory
        .filter(entry => entry.completedAt)
        .map(entry => {
          const durationMs = entry.duration || 0;
          // Support both stepIndex (0-based) and stepNumber (1-based) - seed data uses stepNumber
          // Cast to any to access potentially non-typed stepNumber field from seed data
          const entryAny = entry as any;
          const stepIndex = entry.stepIndex !== undefined
            ? entry.stepIndex
            : (entryAny.stepNumber !== undefined ? entryAny.stepNumber - 1 : 0);
          const stepName = workflowSnapshot.steps?.[stepIndex]?.name || `Step ${stepIndex}`;

          return {
            stepIndex,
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
      // Filter out undefined values to ensure valid JSON (Prisma rejects undefined in arrays)
      const sortedByDuration = [...stepDurations].sort((a, b) => b.durationMs - a.durationMs);
      const bottleneckSteps = sortedByDuration
        .slice(0, 3)
        .map(step => step.stepIndex)
        .filter((idx): idx is number => idx !== undefined);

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
      const metrics = fs.completionMetrics as unknown as CompletionMetrics;
      return metrics.totalDurationMs;
    });
    const avgTotalDurationMs = totalDurations.reduce((sum, val) => sum + val, 0) / totalDurations.length;

    // Calculate average per-step durations
    const stepDurationMap = new Map<number, number[]>();
    finishedStraps.forEach(fs => {
      const metrics = fs.completionMetrics as unknown as CompletionMetrics;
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

  /**
   * Story 4.6: Get scrap metrics by reason, date, and product line (AC #5)
   * @param filters - Filters for scrap data aggregation
   * @returns Aggregated scrap metrics
   */
  async getScrapMetrics(filters?: {
    startDate?: Date;
    endDate?: Date;
    productLine?: string;
    workflowId?: string;
  }): Promise<{
    totalScrapped: number;
    scrapByReason: Array<{ reason: string; count: number; percentage: number }>;
    scrapRate: number; // Percentage of straps scrapped vs total created
    scrapByDate: Array<{ date: string; count: number }>;
  }> {
    try {
      // Build where clause for scrapped straps
      const whereClause: any = {
        status: 'Scrapped',
        scrappedAt: {
          not: null,
        },
      };

      if (filters?.startDate || filters?.endDate) {
        whereClause.scrappedAt = {};
        if (filters.startDate) whereClause.scrappedAt.gte = filters.startDate;
        if (filters.endDate) whereClause.scrappedAt.lte = filters.endDate;
      }

      if (filters?.workflowId) {
        whereClause.workflowId = filters.workflowId;
      }

      if (filters?.productLine) {
        whereClause.workflow = {
          productLine: filters.productLine,
        };
      }

      // Fetch scrapped straps
      const scrappedStraps = await prisma.strap.findMany({
        where: whereClause,
        select: {
          uid: true,
          scrapReason: true,
          scrappedAt: true,
        },
      });

      const totalScrapped = scrappedStraps.length;

      // Aggregate by reason
      const reasonCounts = new Map<string, number>();
      scrappedStraps.forEach(strap => {
        const reason = strap.scrapReason || 'Unknown';
        reasonCounts.set(reason, (reasonCounts.get(reason) || 0) + 1);
      });

      const scrapByReason = Array.from(reasonCounts.entries())
        .map(([reason, count]) => ({
          reason,
          count,
          percentage: totalScrapped > 0 ? (count / totalScrapped) * 100 : 0,
        }))
        .sort((a, b) => b.count - a.count);

      // Aggregate by date
      const dateCounts = new Map<string, number>();
      scrappedStraps.forEach(strap => {
        if (strap.scrappedAt) {
          const date = new Date(strap.scrappedAt).toISOString().split('T')[0];
          dateCounts.set(date, (dateCounts.get(date) || 0) + 1);
        }
      });

      const scrapByDate = Array.from(dateCounts.entries())
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => a.date.localeCompare(b.date));

      // Calculate scrap rate (scrapped vs total created in same period)
      const totalStrapsWhere: any = {};
      if (filters?.startDate || filters?.endDate) {
        totalStrapsWhere.createdAt = {};
        if (filters.startDate) totalStrapsWhere.createdAt.gte = filters.startDate;
        if (filters.endDate) totalStrapsWhere.createdAt.lte = filters.endDate;
      }
      if (filters?.workflowId) {
        totalStrapsWhere.workflowId = filters.workflowId;
      }
      if (filters?.productLine) {
        totalStrapsWhere.workflow = {
          productLine: filters.productLine,
        };
      }

      const totalStraps = await prisma.strap.count({
        where: totalStrapsWhere,
      });

      const scrapRate = totalStraps > 0 ? (totalScrapped / totalStraps) * 100 : 0;

      logger.info('Scrap metrics calculated', {
        totalScrapped,
        scrapRate,
        filters,
      });

      return {
        totalScrapped,
        scrapByReason,
        scrapRate,
        scrapByDate,
      };
    } catch (error) {
      logger.error('Failed to calculate scrap metrics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        filters,
      });
      throw new Error(`Failed to calculate scrap metrics: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Story 4.6: Get scrap history for analytics (AC #5)
   * @param filters - Filters for scrap history
   * @returns Paginated scrap history
   */
  async getScrapHistory(filters?: {
    startDate?: Date;
    endDate?: Date;
    productLine?: string;
    workflowId?: string;
    reason?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    items: Array<{
      uid: string;
      scrapReason: string;
      scrappedAt: Date;
      workflowName: string;
      productLine: string;
      salvagePCB: boolean;
      salvageComponents: string[];
    }>;
    total: number;
    page: number;
    limit: number;
  }> {
    try {
      const page = filters?.page || 1;
      const limit = filters?.limit || 50;
      const skip = (page - 1) * limit;

      // Build where clause
      const whereClause: any = {
        status: 'Scrapped',
        scrappedAt: {
          not: null,
        },
      };

      if (filters?.startDate || filters?.endDate) {
        whereClause.scrappedAt = {};
        if (filters.startDate) whereClause.scrappedAt.gte = filters.startDate;
        if (filters.endDate) whereClause.scrappedAt.lte = filters.endDate;
      }

      if (filters?.workflowId) {
        whereClause.workflowId = filters.workflowId;
      }

      if (filters?.productLine) {
        whereClause.workflow = {
          productLine: filters.productLine,
        };
      }

      if (filters?.reason) {
        whereClause.scrapReason = {
          contains: filters.reason,
        };
      }

      // Fetch scrapped straps with pagination
      const [items, total] = await Promise.all([
        prisma.strap.findMany({
          where: whereClause,
          include: {
            workflow: {
              select: {
                name: true,
                productLine: true,
              },
            },
            pcb: {
              select: {
                status: true,
              },
            },
          },
          orderBy: {
            scrappedAt: 'desc',
          },
          skip,
          take: limit,
        }),
        prisma.strap.count({ where: whereClause }),
      ]);

      const formattedItems = items.map(item => ({
        uid: item.uid,
        scrapReason: item.scrapReason || 'Unknown',
        scrappedAt: item.scrappedAt!,
        workflowName: item.workflow.name,
        productLine: item.workflow.productLine,
        salvagePCB: item.pcb?.status === 'Salvaged',
        salvageComponents: [], // TODO: Track salvaged components in future if needed
      }));

      logger.info('Scrap history retrieved', {
        total,
        page,
        limit,
        filters,
      });

      return {
        items: formattedItems,
        total,
        page,
        limit,
      };
    } catch (error) {
      logger.error('Failed to retrieve scrap history', {
        error: error instanceof Error ? error.message : 'Unknown error',
        filters,
      });
      throw new Error(`Failed to retrieve scrap history: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

// Singleton export
export const metricsService = new MetricsService();
