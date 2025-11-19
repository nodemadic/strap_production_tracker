/**
 * Workflow Version Service
 * Story 3.5: Version management, history, and rollback
 * AC #2 - Workflow versioning and rollback
 */

import { Workflow } from '@prisma/client';
import { WorkflowRepository } from '../../repositories/workflow.repository';
import { NotFoundError } from '../../utils/errors';
import { prisma } from '../../utils/prisma';
import type { WorkflowVersion, WorkflowStatus } from '@strap-tracker/shared/types/workflow';

export class WorkflowVersionService {
  constructor(private workflowRepository: WorkflowRepository) {}

  /**
   * Create a new version of an existing workflow (AC #3)
   */
  async createNewVersion(
    name: string,
    updates: Partial<Workflow>,
    validateStepsFn: (steps: any[]) => void
  ): Promise<Workflow> {
    // Get latest version
    const latest = await this.workflowRepository.getLatestVersion(name);

    if (!latest) {
      throw new NotFoundError('Workflow', name);
    }

    // Validate steps if provided
    if (updates.steps) {
      validateStepsFn(updates.steps as any);
    }

    // Create new version
    return this.workflowRepository.create({
      ...latest,
      ...updates,
      version: latest.version + 1,
      id: undefined, // Will generate new UUID
      createdAt: undefined,
      updatedAt: undefined,
    });
  }

  /**
   * Get workflow version history
   * Task 2.4: AC #2 - Retrieve all versions of a workflow by name
   */
  async getVersionHistory(name: string): Promise<WorkflowVersion[]> {
    const workflows = await prisma.workflow.findMany({
      where: { name },
      orderBy: { version: 'desc' },
      include: {
        creator: {
          select: { id: true, name: true },
        },
      },
    });

    return workflows.map(w => ({
      id: w.id,
      name: w.name,
      version: w.version,
      status: w.status as WorkflowStatus,
      createdAt: w.createdAt,
      createdBy: w.createdBy || '',
      createdByName: w.creator?.name,
      description: w.description || undefined,
      isActive: w.isActive,
    }));
  }

  /**
   * Rollback workflow to previous version
   * Task 2.5: AC #2 - Create new version from previous version
   */
  async rollback(
    id: string,
    targetVersion: number,
    userId: string,
    getByIdFn: (id: string) => Promise<Workflow>
  ): Promise<Workflow> {
    // Get current workflow
    const current = await getByIdFn(id);

    // Get target version
    const target = await prisma.workflow.findFirst({
      where: {
        name: current.name,
        version: targetVersion,
      },
    });

    if (!target) {
      throw new NotFoundError('Workflow version', `${current.name} v${targetVersion}`);
    }

    // Create new version based on target
    const nextVersion = current.version + 1;

    return this.workflowRepository.create({
      name: current.name,
      version: nextVersion,
      productLine: target.productLine,
      description: target.description || `Rolled back from v${current.version} to v${targetVersion}`,
      steps: target.steps,
      status: 'Draft' as WorkflowStatus,
      documentation: target.documentation,
      tags: target.tags,
      isActive: true,
      isDefault: false,
      createdBy: userId,
      updatedBy: userId,
    });
  }
}
