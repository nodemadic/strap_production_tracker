/**
 * Workflow Import/Export Service
 * Story 3.5: Import and export workflows as JSON
 * AC #6 - JSON serialization/deserialization with security
 */

import { Workflow } from '@prisma/client';
import { WorkflowRepository } from '../../repositories/workflow.repository';
import { ValidationError } from '../../utils/errors';
import { prisma } from '../../utils/prisma';
import type { WorkflowExport, WorkflowStatus } from '@strap-tracker/shared/types/workflow';

export class WorkflowImportExportService {
  constructor(private workflowRepository: WorkflowRepository) {}

  /**
   * Export workflow
   * Task 2.6: AC #6 - Serialize workflow to WorkflowExport JSON format
   *
   * Note: username is used as the user identifier (not UUID)
   */
  async export(id: string, username: string, getByIdFn: (id: string) => Promise<Workflow>): Promise<WorkflowExport> {
    const workflow = await getByIdFn(id);

    // Look up display name (falls back to username if not found)
    const user = await prisma.user.findUnique({
      where: { username },
      select: { name: true },
    });

    return {
      workflow: {
        ...workflow,
        status: (workflow.status || 'Draft') as any,
        documentation: workflow.documentation || undefined,
        tags: (workflow.tags as any) || [],
      } as any,
      exportedAt: new Date(),
      exportedBy: username,
      exportedByName: user?.name || username,
      version: '1.0',
    };
  }

  /**
   * Import workflow
   * Task 2.7: AC #6 - Deserialize and validate workflow JSON with security checks
   */
  async import(
    data: WorkflowExport,
    userId: string,
    validateStepsFn: (steps: any[]) => void
  ): Promise<Workflow> {
    // Validate export format version
    if (data.version !== '1.0') {
      throw new ValidationError(`Unsupported export format version: ${data.version}`);
    }

    // Validate workflow structure
    validateStepsFn(data.workflow.steps as any[]);

    // Security check: validate tags are strings
    if (data.workflow.tags) {
      if (!Array.isArray(data.workflow.tags)) {
        throw new ValidationError('Tags must be an array');
      }
      for (const tag of data.workflow.tags) {
        if (typeof tag !== 'string') {
          throw new ValidationError('All tags must be strings');
        }
      }
    }

    // Check if workflow with same name exists
    const existing = await this.workflowRepository.getLatestVersion(data.workflow.name);
    const version = existing ? existing.version + 1 : 1;

    // Create workflow from import
    return this.workflowRepository.create({
      name: data.workflow.name,
      version,
      productLine: data.workflow.productLine,
      description: data.workflow.description,
      steps: data.workflow.steps,
      status: 'Draft' as WorkflowStatus, // Always import as Draft for safety
      documentation: data.workflow.documentation,
      tags: data.workflow.tags || [],
      isActive: true,
      isDefault: false,
      createdBy: userId,
      updatedBy: userId,
    });
  }
}
