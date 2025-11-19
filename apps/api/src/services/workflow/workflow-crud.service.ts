/**
 * Workflow CRUD Service
 * Story 3.1: Core CRUD operations for workflows
 * AC #1, #2, #3 - Create, read, update, versioning
 */

import { Workflow } from '@prisma/client';
import { WorkflowRepository } from '../../repositories/workflow.repository';
import { NotFoundError, ValidationError } from '../../utils/errors';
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
   */
  async update(
    id: string,
    data: {
      name?: string;
      description?: string;
      steps?: any[];
      isActive?: boolean;
      isDefault?: boolean;
    },
    userId: string,
    validateStepsFn: (steps: any[]) => void
  ): Promise<Workflow> {
    // Verify workflow exists
    const existing = await this.workflowRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Workflow', id);
    }

    // Validate steps if provided
    if (data.steps) {
      validateStepsFn(data.steps);
    }

    // Cannot change version through update
    return this.workflowRepository.update(id, {
      ...data,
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
