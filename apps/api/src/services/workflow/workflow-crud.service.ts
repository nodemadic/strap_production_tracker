/**
 * Workflow CRUD Service
 * Story 3.1: Core CRUD operations for workflows
 * AC #1, #2, #3 - Create, read, update, versioning
 * Story 5.5: Enhanced versioning for published workflows
 */

import { Workflow } from '@prisma/client';
import { WorkflowRepository } from '../../repositories/workflow.repository';
import { NotFoundError, WorkflowArchivedError, ConflictError } from '../../utils/errors';
import type { CreateWorkflowInput } from '../../schemas/workflow.schema';
import type { WorkflowStatus } from '@strap-tracker/shared/types/workflow';

export class WorkflowCrudService {
  constructor(private workflowRepository: WorkflowRepository) {}

  /**
   * Create a new workflow (AC #1, #2, #3)
   */
  async create(
    data: CreateWorkflowInput,
    userId: string,
    validateStepsFn: (steps: any[]) => void
  ): Promise<Workflow> {
    // AC #1: Validate workflow steps structure
    validateStepsFn(data.steps);

    // AC #3: Determine next version number
    const latestVersion = await this.workflowRepository.getLatestVersion(
      data.name
    );
    const version = latestVersion ? latestVersion.version + 1 : 1;

    // Create workflow
    return this.workflowRepository.create({
      name: data.name,
      version,
      productLine: data.productLine,
      productLineId: data.productLineId, // FK to ProductLine entity - sizes inherited from here
      description: data.description,
      documentation: data.documentation,
      tags: data.tags,
      steps: data.steps,
      isActive: true,
      isDefault: data.isDefault || false,
      createdBy: userId,
      updatedBy: userId,
    });
  }

  /**
   * Update an existing workflow
   * Story 5.5: AC-1 - Version on Update for Published workflows
   * - Draft workflows: update in place
   * - Published workflows: create new version, archive original
   * - Archived workflows: throw error (read-only)
   */
  async update(
    id: string,
    data: {
      name?: string;
      description?: string;
      steps?: any[];
      isActive?: boolean;
      isDefault?: boolean;
      documentation?: string;
      tags?: string[];
      productLineId?: string;
      sizeConfiguration?: any;
    },
    userId: string,
    validateStepsFn: (steps: any[]) => void
  ): Promise<Workflow> {
    // Verify workflow exists
    const existing = await this.workflowRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Workflow', id);
    }

    // Check workflow status
    const status = existing.status as WorkflowStatus;

    // Archived workflows are read-only
    if (status === 'Archived') {
      throw new WorkflowArchivedError(id);
    }

    // Validate steps if provided
    if (data.steps) {
      validateStepsFn(data.steps);
    }

    // Published workflows: create new version
    if (status === 'Published') {
      return this.updatePublishedWorkflow(existing, data, userId);
    }

    // Draft workflows: update in place (existing behavior)
    return this.workflowRepository.update(id, {
      ...data,
      updatedBy: userId,
    });
  }

  /**
   * Update a published workflow by creating a new version
   * Story 5.5: AC-1 - Version on Update
   * - Archives the original version
   * - Creates a new version with incremented version number
   * - New version starts as Draft
   */
  private async updatePublishedWorkflow(
    original: Workflow,
    updates: {
      name?: string;
      description?: string;
      steps?: any[];
      isActive?: boolean;
      isDefault?: boolean;
      documentation?: string;
      tags?: string[];
      productLineId?: string;
      sizeConfiguration?: any;
    },
    userId: string
  ): Promise<Workflow> {
    // Archive the original workflow
    await this.workflowRepository.update(original.id, {
      status: 'Archived' as WorkflowStatus,
      isDefault: false, // Archived workflows cannot be default
      updatedBy: userId,
    });

    // Create new version with updates
    const newVersion = original.version + 1;

    return this.workflowRepository.create({
      name: original.name,
      version: newVersion,
      productLine: original.productLine,
      productLineId: updates.productLineId ?? original.productLineId,
      description: updates.description ?? original.description,
      documentation: updates.documentation ?? original.documentation,
      tags: updates.tags ?? original.tags,
      steps: updates.steps ?? original.steps,
      sizeConfiguration: updates.sizeConfiguration ?? original.sizeConfiguration,
      status: 'Draft' as WorkflowStatus, // New versions always start as Draft
      isActive: updates.isActive ?? true,
      isDefault: false, // New versions must be explicitly set as default
      createdBy: userId,
      updatedBy: userId,
    });
  }

  /**
   * Get workflow by ID
   */
  async getById(id: string): Promise<Workflow> {
    const workflow = await this.workflowRepository.findById(id);
    if (!workflow) {
      throw new NotFoundError('Workflow', id);
    }
    return workflow;
  }

  /**
   * Get all workflows with filters
   */
  async getAll(filters: {
    productLine?: string;
    isActive?: boolean;
  }): Promise<Workflow[]> {
    if (filters.productLine) {
      return this.workflowRepository.findByProductLine(
        filters.productLine,
        filters.isActive !== undefined ? filters.isActive : true
      );
    }

    return this.workflowRepository.findMany(
      filters.isActive !== undefined ? { isActive: filters.isActive } : undefined
    );
  }

  /**
   * Set a workflow as the default for its product line
   */
  async setDefault(id: string, productLine: string): Promise<Workflow> {
    // Verify workflow exists
    await this.getById(id);

    // Unset any existing default for this product line
    const existingDefaults = await this.workflowRepository.findMany({
      productLine,
      isDefault: true,
    });

    for (const existing of existingDefaults) {
      await this.workflowRepository.update(existing.id, { isDefault: false });
    }

    // Set this workflow as default
    return this.workflowRepository.update(id, { isDefault: true });
  }

  /**
   * Soft delete a workflow (Story 3.2 - AC #1)
   */
  async softDelete(id: string): Promise<void> {
    // Verify workflow exists
    await this.getById(id);

    // Set isActive to false
    await this.workflowRepository.update(id, { isActive: false });
  }

  /**
   * Duplicate an existing workflow (Story 3.2 - AC #6)
   */
  async duplicate(id: string, userId: string): Promise<Workflow> {
    const original = await this.getById(id);

    // Create duplicate with incremented version or "(Copy)" suffix
    const duplicateName = `${original.name} (Copy)`;

    // Create new workflow with duplicated data
    return this.workflowRepository.create({
      name: duplicateName,
      version: 1, // Start at version 1 for the copy
      productLine: original.productLine,
      description: original.description,
      steps: original.steps,
      isActive: true,
      isDefault: false, // Copies are never default by default
      createdBy: userId,
      updatedBy: userId,
    });
  }

  /**
   * Copy workflow with user-provided name
   * Story 5.5: AC #4, #5 - Copy Workflow and Complete Copy
   * - Accepts user-provided name (required)
   * - Optionally accepts a different productLineId
   * - Deep copies ALL fields: steps, resource consumption, sizeConfiguration, documentation, tags
   * - Sets description to note the source workflow
   * - Returns new workflow with version=1, status=Draft
   */
  async copyWorkflow(
    id: string,
    name: string,
    userId: string,
    productLineId?: string
  ): Promise<Workflow> {
    const original = await this.getById(id);

    // Check if workflow with same name already exists (at version 1)
    const existingWorkflow = await this.workflowRepository.getLatestVersion(name);
    if (existingWorkflow) {
      throw new ConflictError(
        `Workflow with name '${name}' already exists`,
        'WORKFLOW_NAME_EXISTS'
      );
    }

    // Build description noting the source
    const copyDescription = `Copied from ${original.name} v${original.version}`;

    // Deep copy all workflow fields
    return this.workflowRepository.create({
      name,
      version: 1, // Always start at version 1
      productLine: productLineId ? original.productLine : original.productLine, // Keep original if no productLineId
      productLineId: productLineId ?? original.productLineId,
      description: copyDescription,
      documentation: original.documentation,
      tags: original.tags,
      steps: JSON.parse(JSON.stringify(original.steps)), // Deep copy steps
      sizeConfiguration: original.sizeConfiguration
        ? JSON.parse(JSON.stringify(original.sizeConfiguration))
        : null, // Deep copy size config
      status: 'Draft' as WorkflowStatus,
      isActive: true,
      isDefault: false, // Copies are never default
      createdBy: userId,
      updatedBy: userId,
    });
  }

  /**
   * Auto-save workflow draft (Story 3.2 - AC #7)
   * Saves partial updates without validation
   */
  async autosave(
    id: string,
    updates: {
      name?: string;
      description?: string;
      steps?: any[];
    },
    userId: string
  ): Promise<Workflow> {
    // Verify workflow exists
    await this.getById(id);

    // Update without validation (draft mode)
    return this.workflowRepository.update(id, {
      ...updates,
      updatedBy: userId,
    });
  }
}
