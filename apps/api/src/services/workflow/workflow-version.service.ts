/**
 * Workflow Version Service
 * Story 3.5: Version management, history, and rollback
 * AC #2 - Workflow versioning and rollback
 */

import { Workflow } from '@prisma/client';
import { WorkflowRepository } from '../../repositories/workflow.repository';
import { NotFoundError } from '../../utils/errors';
import { prisma } from '../../utils/prisma';
import type { WorkflowVersion, WorkflowStatus, WorkflowComparison, WorkflowDiff } from '@strap-tracker/shared/types/workflow';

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
   * Story 5.5: Enhanced to include updatedAt, updatedBy, and changeSummary (AC #6)
   */
  async getVersionHistory(name: string): Promise<WorkflowVersion[]> {
    const workflows = await prisma.workflow.findMany({
      where: { name },
      orderBy: { version: 'desc' },
      include: {
        creator: {
          select: { id: true, name: true },
        },
        updater: {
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
      updatedAt: w.updatedAt,
      updatedBy: w.updatedBy || undefined,
      updatedByName: w.updater?.name,
      description: w.description || undefined,
      changeSummary: this.generateChangeSummary(w),
      isActive: w.isActive,
    }));
  }

  /**
   * Generate a change summary for a workflow version
   * Story 5.5: AC #6 - Include change summary/description for each version
   */
  private generateChangeSummary(workflow: any): string | undefined {
    // If there's a description that notes it was copied, use that
    if (workflow.description?.startsWith('Copied from')) {
      return workflow.description;
    }

    // For archived workflows, note they were superseded
    if (workflow.status === 'Archived') {
      return `Archived (superseded by v${workflow.version + 1})`;
    }

    // For published workflows
    if (workflow.status === 'Published') {
      return 'Published version';
    }

    // For draft workflows
    if (workflow.status === 'Draft') {
      return 'Draft - pending publication';
    }

    return workflow.description || undefined;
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

  /**
   * Compare two workflow versions
   * Story 5.5: AC #7 - Version Comparison
   */
  async compareWorkflowVersions(id1: string, id2: string): Promise<WorkflowComparison> {
    // Get both workflows
    const [workflow1, workflow2] = await Promise.all([
      prisma.workflow.findUnique({ where: { id: id1 } }),
      prisma.workflow.findUnique({ where: { id: id2 } }),
    ]);

    if (!workflow1) {
      throw new NotFoundError('Workflow', id1);
    }
    if (!workflow2) {
      throw new NotFoundError('Workflow', id2);
    }

    const differences: WorkflowDiff[] = [];

    // Compare steps
    const steps1 = workflow1.steps as any[];
    const steps2 = workflow2.steps as any[];
    this.compareSteps(steps1, steps2, differences);

    // Compare tags
    const tags1 = workflow1.tags as string[];
    const tags2 = workflow2.tags as string[];
    this.compareTags(tags1, tags2, differences);

    // Compare sizeConfiguration
    this.compareSizeConfiguration(
      workflow1.sizeConfiguration as any,
      workflow2.sizeConfiguration as any,
      differences
    );

    // Compare documentation
    if (workflow1.documentation !== workflow2.documentation) {
      differences.push({
        field: 'documentation',
        changeType: workflow1.documentation && workflow2.documentation ? 'modified' :
                    workflow1.documentation ? 'removed' : 'added',
        workflow1Value: workflow1.documentation,
        workflow2Value: workflow2.documentation,
      });
    }

    // Compare description
    if (workflow1.description !== workflow2.description) {
      differences.push({
        field: 'description',
        changeType: workflow1.description && workflow2.description ? 'modified' :
                    workflow1.description ? 'removed' : 'added',
        workflow1Value: workflow1.description,
        workflow2Value: workflow2.description,
      });
    }

    // Calculate summary
    const summary = {
      totalChanges: differences.length,
      added: differences.filter(d => d.changeType === 'added').length,
      removed: differences.filter(d => d.changeType === 'removed').length,
      modified: differences.filter(d => d.changeType === 'modified').length,
    };

    return {
      workflow1: { id: workflow1.id, name: workflow1.name, version: workflow1.version },
      workflow2: { id: workflow2.id, name: workflow2.name, version: workflow2.version },
      differences,
      summary,
    };
  }

  /**
   * Compare workflow steps and record differences
   */
  private compareSteps(steps1: any[], steps2: any[], differences: WorkflowDiff[]): void {
    const maxLength = Math.max(steps1?.length || 0, steps2?.length || 0);

    for (let i = 0; i < maxLength; i++) {
      const step1 = steps1?.[i];
      const step2 = steps2?.[i];

      if (!step1 && step2) {
        // Step added
        differences.push({
          field: `steps[${i}]`,
          changeType: 'added',
          workflow1Value: null,
          workflow2Value: step2,
          stepIndex: i,
        });
      } else if (step1 && !step2) {
        // Step removed
        differences.push({
          field: `steps[${i}]`,
          changeType: 'removed',
          workflow1Value: step1,
          workflow2Value: null,
          stepIndex: i,
        });
      } else if (step1 && step2) {
        // Compare step properties
        this.compareStepProperties(step1, step2, i, differences);
      }
    }
  }

  /**
   * Compare individual step properties
   */
  private compareStepProperties(
    step1: any,
    step2: any,
    stepIndex: number,
    differences: WorkflowDiff[]
  ): void {
    const stepFields = ['name', 'type', 'estimatedDuration', 'instructions'];

    for (const field of stepFields) {
      if (step1[field] !== step2[field]) {
        differences.push({
          field: `steps[${stepIndex}].${field}`,
          changeType: 'modified',
          workflow1Value: step1[field],
          workflow2Value: step2[field],
          stepIndex,
        });
      }
    }

    // Compare required components
    this.compareRequiredComponents(
      step1.requiredComponents || [],
      step2.requiredComponents || [],
      stepIndex,
      differences
    );

    // Compare conditional components
    const cond1 = step1.conditionalComponents || [];
    const cond2 = step2.conditionalComponents || [];
    if (JSON.stringify(cond1) !== JSON.stringify(cond2)) {
      differences.push({
        field: `steps[${stepIndex}].conditionalComponents`,
        changeType: 'modified',
        workflow1Value: cond1,
        workflow2Value: cond2,
        stepIndex,
      });
    }
  }

  /**
   * Compare required components in a step
   */
  private compareRequiredComponents(
    comps1: any[],
    comps2: any[],
    stepIndex: number,
    differences: WorkflowDiff[]
  ): void {
    const maxLength = Math.max(comps1.length, comps2.length);

    for (let i = 0; i < maxLength; i++) {
      const comp1 = comps1[i];
      const comp2 = comps2[i];

      if (!comp1 && comp2) {
        differences.push({
          field: `steps[${stepIndex}].requiredComponents[${i}]`,
          changeType: 'added',
          workflow1Value: null,
          workflow2Value: comp2,
          stepIndex,
        });
      } else if (comp1 && !comp2) {
        differences.push({
          field: `steps[${stepIndex}].requiredComponents[${i}]`,
          changeType: 'removed',
          workflow1Value: comp1,
          workflow2Value: null,
          stepIndex,
        });
      } else if (comp1 && comp2 && JSON.stringify(comp1) !== JSON.stringify(comp2)) {
        differences.push({
          field: `steps[${stepIndex}].requiredComponents[${i}]`,
          changeType: 'modified',
          workflow1Value: comp1,
          workflow2Value: comp2,
          stepIndex,
        });
      }
    }
  }

  /**
   * Compare workflow tags
   */
  private compareTags(tags1: string[], tags2: string[], differences: WorkflowDiff[]): void {
    const set1 = new Set(tags1 || []);
    const set2 = new Set(tags2 || []);

    // Tags added
    for (const tag of set2) {
      if (!set1.has(tag)) {
        differences.push({
          field: 'tags',
          changeType: 'added',
          workflow1Value: null,
          workflow2Value: tag,
        });
      }
    }

    // Tags removed
    for (const tag of set1) {
      if (!set2.has(tag)) {
        differences.push({
          field: 'tags',
          changeType: 'removed',
          workflow1Value: tag,
          workflow2Value: null,
        });
      }
    }
  }

  /**
   * Compare size configuration
   */
  private compareSizeConfiguration(
    config1: any,
    config2: any,
    differences: WorkflowDiff[]
  ): void {
    const str1 = JSON.stringify(config1 || {});
    const str2 = JSON.stringify(config2 || {});

    if (str1 !== str2) {
      differences.push({
        field: 'sizeConfiguration',
        changeType: config1 && config2 ? 'modified' :
                    config1 ? 'removed' : 'added',
        workflow1Value: config1,
        workflow2Value: config2,
      });
    }
  }
}
