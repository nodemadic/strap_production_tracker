/**
 * Workflow Library Service
 * Story 3.5: Library search, filters, and management
 * AC #1, #3, #4 - Search, filter, tag-based discovery
 */

import { Workflow } from '@prisma/client';
import { WorkflowRepository } from '../../repositories/workflow.repository';
import { NotFoundError } from '../../utils/errors';
import { prisma } from '../../utils/prisma';
import type { WorkflowLibraryFilters, WorkflowStatus } from '@strap-tracker/shared/types/workflow';

export class WorkflowLibraryService {
  constructor(private workflowRepository: WorkflowRepository) {}

  /**
   * Get workflow library with filtering
   * Task 2.1: AC #1, #3, #4 - Get workflows with filters
   */
  async getLibrary(filters?: WorkflowLibraryFilters): Promise<Workflow[]> {
    const whereClause: any = {};

    // Filter by product line
    if (filters?.productLine) {
      whereClause.productLine = filters.productLine;
    }

    // Filter by status
    if (filters?.status) {
      whereClause.status = filters.status;
    }

    // Search by name or description
    if (filters?.searchQuery) {
      whereClause.OR = [
        { name: { contains: filters.searchQuery, mode: 'insensitive' } },
        { description: { contains: filters.searchQuery, mode: 'insensitive' } },
      ];
    }

    // Filter by tags (JSONB array contains)
    if (filters?.tags && filters.tags.length > 0) {
      // PostgreSQL JSONB contains operation
      whereClause.tags = {
        array_contains: filters.tags,
      };
    }

    return prisma.workflow.findMany({
      where: whereClause,
      orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
      include: {
        creator: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  /**
   * Archive workflow
   * Task 2.2: AC #3 - Soft delete by setting isActive=false and status='Archived'
   */
  async archive(id: string, userId: string, getByIdFn: (id: string) => Promise<Workflow>): Promise<Workflow> {
    // Verify workflow exists
    await getByIdFn(id);

    // Verify user is creator or has Admin role (authorization check done in controller)

    // Archive workflow
    return this.workflowRepository.update(id, {
      isActive: false,
      status: 'Archived' as any,
      updatedBy: userId,
    });
  }

  /**
   * Publish workflow
   * Task 2.3: AC #3 - Validate and mark workflow as published
   */
  async publish(
    id: string,
    userId: string,
    getByIdFn: (id: string) => Promise<Workflow>,
    validateStepsFn: (steps: any[]) => void
  ): Promise<Workflow> {
    // Verify workflow exists
    const workflow = await getByIdFn(id);

    // Validate workflow before publishing
    const steps = Array.isArray(workflow.steps) ? workflow.steps : [];
    validateStepsFn(steps);

    // Publish workflow
    return this.workflowRepository.update(id, {
      status: 'Published' as WorkflowStatus,
      isActive: true,
      updatedBy: userId,
    });
  }

  /**
   * Search workflows by component
   * Task 2.9: AC #4 - Find workflows using specific components
   */
  async searchByComponent(componentId: string): Promise<Workflow[]> {
    // Get all active workflows
    const workflows = await prisma.workflow.findMany({
      where: { isActive: true },
    });

    // Filter workflows that use this component
    const matchingWorkflows = workflows.filter(workflow => {
      const steps = Array.isArray(workflow.steps) ? workflow.steps : [];
      return steps.some((step: any) => {
        const requiredComponents = step.requiredComponents || [];
        return requiredComponents.some((rc: any) => rc.componentId === componentId);
      });
    });

    return matchingWorkflows;
  }
}
