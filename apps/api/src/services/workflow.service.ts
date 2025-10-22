/**
 * Workflow Service
 * Story 3.1: Workflow Data Model and Engine
 * AC #1, #2, #3, #6 - Workflow business logic, validation, and versioning
 */

import { Workflow } from '@prisma/client';
import { WorkflowRepository } from '../repositories/workflow.repository';
import { NotFoundError, ValidationError } from '../utils/errors';
import { prisma } from '../utils/prisma';
import type { CreateWorkflowInput } from '../schemas/workflow.schema';

export class WorkflowService {
  private workflowRepository: WorkflowRepository;

  constructor() {
    this.workflowRepository = new WorkflowRepository(prisma);
  }

  /**
   * Create a new workflow (AC #1, #2, #3)
   */
  async create(
    data: CreateWorkflowInput,
    userId: string
  ): Promise<Workflow> {
    // AC #1: Validate workflow steps structure
    this.validateWorkflowSteps(data.steps);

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
    userId: string
  ): Promise<Workflow> {
    // Verify workflow exists
    const existing = await this.workflowRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Workflow', id);
    }

    // Validate steps if provided
    if (data.steps) {
      this.validateWorkflowSteps(data.steps);
    }

    // Cannot change version through update
    return this.workflowRepository.update(id, {
      ...data,
      updatedBy: userId,
    });
  }

  /**
   * Create a new version of an existing workflow (AC #3)
   */
  async createNewVersion(
    name: string,
    updates: Partial<Workflow>
  ): Promise<Workflow> {
    // Get latest version
    const latest = await this.workflowRepository.getLatestVersion(name);

    if (!latest) {
      throw new NotFoundError('Workflow', name);
    }

    // Validate steps if provided
    if (updates.steps) {
      this.validateWorkflowSteps(updates.steps as any);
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
   * Validate workflow steps structure (AC #1, #2, #5)
   * PUBLIC METHOD - Can be used by controller for validation endpoint
   */
  validateWorkflowSteps(steps: any[]): void {
    if (!Array.isArray(steps) || steps.length === 0) {
      throw new ValidationError('Workflow must have at least one step');
    }

    // Collect orders to validate sequential
    const orders: number[] = [];

    for (const step of steps) {
      // Validate step structure
      if (!step.id || !step.name || step.order === undefined || !step.type) {
        throw new ValidationError(
          'Each step must have id, name, order, and type'
        );
      }

      // AC #2: Validate step type
      const validTypes = [
        'Manual',
        'ResourceConsumption',
        'QualityGate',
        'PCBAssignment',
      ];
      if (!validTypes.includes(step.type)) {
        throw new ValidationError(
          `Invalid step type '${step.type}'. Must be one of: ${validTypes.join(', ')}`
        );
      }

      // Validate order is a number
      if (typeof step.order !== 'number' || step.order < 0) {
        throw new ValidationError(
          `Step order must be a non-negative number, got ${step.order}`
        );
      }

      orders.push(step.order);

      // Validate estimatedDuration
      if (
        step.estimatedDuration !== undefined &&
        (typeof step.estimatedDuration !== 'number' ||
          step.estimatedDuration < 0)
      ) {
        throw new ValidationError(
          `Step estimatedDuration must be >= 0, got ${step.estimatedDuration}`
        );
      }

      // AC #5: Validate requiredComponents structure
      if (step.requiredComponents) {
        if (!Array.isArray(step.requiredComponents)) {
          throw new ValidationError(
            'requiredComponents must be an array'
          );
        }

        for (const component of step.requiredComponents) {
          if (!component.componentId) {
            throw new ValidationError(
              'Each required component must have componentId'
            );
          }

          if (
            typeof component.quantity !== 'number' ||
            component.quantity <= 0
          ) {
            throw new ValidationError(
              'Component quantity must be > 0'
            );
          }

          if (typeof component.consumeOnComplete !== 'boolean') {
            throw new ValidationError(
              'Component consumeOnComplete must be boolean'
            );
          }
        }
      }
    }

    // AC #1: Validate sequential order
    orders.sort((a, b) => a - b);
    for (let i = 0; i < orders.length; i++) {
      if (orders[i] !== i) {
        throw new ValidationError(
          `Step order must be sequential starting from 0. Expected ${i}, got ${orders[i]}`
        );
      }
    }
  }
}
