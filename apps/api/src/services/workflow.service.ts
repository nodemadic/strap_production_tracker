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

  /**
   * Test workflow execution in dry-run mode (Story 3.2 - AC #5)
   * Simulates execution without committing changes to database
   */
  async testWorkflowExecution(
    id: string,
    testParams?: {
      mockComponents?: Record<string, number>;
      mockQuantities?: Record<string, number>;
    }
  ): Promise<{
    success: boolean;
    steps: Array<{
      stepId: string;
      stepName: string;
      order: number;
      status: 'success' | 'warning' | 'error';
      duration: number;
      resourcesConsumed: Array<{
        componentId: string;
        quantity: number;
      }>;
      messages: string[];
    }>;
    totalDuration: number;
    totalResourcesConsumed: Record<string, number>;
  }> {
    const workflow = await this.getById(id);

    const stepResults: any[] = [];
    const totalResources: Record<string, number> = {};
    let totalDuration = 0;

    // Type guard for steps
    const steps = Array.isArray(workflow.steps) ? workflow.steps : [];

    // Simulate each step execution
    for (const stepData of steps) {
      const step = stepData as any; // Type assertion for JSON data
      const stepStart = Date.now();
      const messages: string[] = [];
      let status: 'success' | 'warning' | 'error' = 'success';

      // Calculate resource consumption for this step
      const resourcesConsumed: Array<{ componentId: string; quantity: number }> = [];

      for (const component of step.requiredComponents || []) {
        const componentId = component.componentId;
        const quantity = component.quantity;

        // Use mock data if provided
        const availableQuantity = testParams?.mockComponents?.[componentId] ?? Infinity;

        if (availableQuantity < quantity) {
          status = 'error';
          messages.push(
            `Insufficient component ${componentId}: need ${quantity}, have ${availableQuantity}`
          );
        } else {
          resourcesConsumed.push({ componentId, quantity });

          // Accumulate total resources
          totalResources[componentId] = (totalResources[componentId] || 0) + quantity;

          if (component.consumeOnComplete) {
            messages.push(`Would consume ${quantity} of component ${componentId}`);
          }
        }
      }

      // Simulate step duration
      const stepDuration = step.estimatedDuration || 0;
      totalDuration += stepDuration;

      const stepEnd = Date.now();

      stepResults.push({
        stepId: step.id,
        stepName: step.name,
        order: step.order,
        status,
        duration: stepDuration,
        resourcesConsumed,
        messages,
        simulationTime: stepEnd - stepStart,
      });
    }

    return {
      success: stepResults.every(s => s.status !== 'error'),
      steps: stepResults,
      totalDuration,
      totalResourcesConsumed: totalResources,
    };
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
