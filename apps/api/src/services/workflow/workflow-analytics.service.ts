/**
 * Workflow Analytics Service
 * Story 3.5: Usage analytics and performance metrics
 * AC #5 - Usage frequency, success rate, completion time
 */

import { Workflow } from '@prisma/client';
import { prisma } from '../../utils/prisma';
import type { WorkflowAnalytics } from '@strap-tracker/shared/types/workflow';

export class WorkflowAnalyticsService {
  /**
   * Get workflow analytics
   * Task 2.8: AC #5 - Compute usage frequency and success rate from straps data
   */
  async getAnalytics(
    id: string,
    workflow: Workflow,
    timeRange?: { from?: Date; to?: Date }
  ): Promise<WorkflowAnalytics> {
    // Build date filter
    const dateFilter: any = { workflowId: id };
    if (timeRange?.from || timeRange?.to) {
      dateFilter.createdAt = {};
      if (timeRange.from) dateFilter.createdAt.gte = timeRange.from;
      if (timeRange.to) dateFilter.createdAt.lte = timeRange.to;
    }

    // Get strap statistics
    const straps = await prisma.strap.findMany({
      where: dateFilter,
      select: {
        status: true,
        startedAt: true,
        completedAt: true,
        createdAt: true,
      },
    });

    const totalStraps = straps.length;
    const completedStraps = straps.filter(s => s.status === 'Complete').length;
    const inProgressStraps = straps.filter(s =>
      s.status === 'InProgress' || s.status === 'Queued' || s.status === 'Blocked'
    ).length;

    // Calculate success rate
    const successRate = totalStraps > 0 ? (completedStraps / totalStraps) * 100 : 0;

    // Calculate average completion time (in minutes)
    const completedWithTimes = straps.filter(s => s.startedAt && s.completedAt);
    let averageCompletionTime: number | undefined;

    if (completedWithTimes.length > 0) {
      const totalTime = completedWithTimes.reduce((sum, s) => {
        const diff = s.completedAt!.getTime() - s.startedAt!.getTime();
        return sum + diff;
      }, 0);
      averageCompletionTime = totalTime / completedWithTimes.length / 60000; // Convert to minutes
    }

    // Get last used date
    const lastUsed = straps.length > 0
      ? straps.reduce((latest, s) => s.createdAt > latest ? s.createdAt : latest, straps[0].createdAt)
      : undefined;

    return {
      workflowId: workflow.id,
      workflowName: workflow.name,
      workflowVersion: workflow.version,
      totalStraps,
      completedStraps,
      inProgressStraps,
      successRate,
      averageCompletionTime,
      lastUsed,
    };
  }
}
