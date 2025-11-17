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
import type {
  ConsumptionReportResponse,
  ConsumptionReportEntry,
  WorkflowStep,
  WorkflowLibraryFilters,
  WorkflowAnalytics,
  WorkflowVersion,
  WorkflowExport,
  WorkflowStatus,
} from '@strap-tracker/shared/types/workflow';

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

          // Story 3.3: Allow both numeric quantities and formula strings
          if (typeof component.quantity === 'number') {
            if (component.quantity <= 0) {
              throw new ValidationError(
                'Component quantity must be > 0'
              );
            }
          } else if (typeof component.quantity === 'string') {
            if (component.quantity.trim().length === 0) {
              throw new ValidationError(
                'Component quantity formula cannot be empty'
              );
            }
          } else {
            throw new ValidationError(
              'Component quantity must be a positive number or formula string'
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

  /**
   * Story 3.3: Get consumption report for a workflow
   * AC #7: Consumption reports show planned vs actual for analysis
   */
  async getConsumptionReport(
    workflowId: string,
    filters?: {
      dateFrom?: Date;
      dateTo?: Date;
      componentId?: string;
      strapUid?: string;
    }
  ): Promise<ConsumptionReportResponse> {
    // Get workflow
    const workflow = await this.getById(workflowId);
    const steps = workflow.steps as unknown as WorkflowStep[];

    // Calculate planned consumption from workflow definition
    const plannedConsumption = new Map<string, number>();

    for (const step of steps) {
      // Sum up required components (ignoring conditionals and formulas for baseline plan)
      for (const rc of step.requiredComponents || []) {
        if (rc.consumeOnComplete && typeof rc.quantity === 'number') {
          const current = plannedConsumption.get(rc.componentId) || 0;
          plannedConsumption.set(rc.componentId, current + rc.quantity);
        }
      }
    }

    // Query actual consumption from inventory adjustments
    const whereClause: any = {
      adjustmentType: 'Consumption',
      relatedStrapId: { not: null },
    };

    if (filters?.componentId) {
      whereClause.componentId = filters.componentId;
    }

    if (filters?.strapUid) {
      // Filter directly by UID (relatedStrapId stores the strap UID, not ID)
      whereClause.relatedStrapId = filters.strapUid;
    }

    if (filters?.dateFrom || filters?.dateTo) {
      whereClause.performedAt = {};
      if (filters.dateFrom) {
        whereClause.performedAt.gte = filters.dateFrom;
      }
      if (filters.dateTo) {
        whereClause.performedAt.lte = filters.dateTo;
      }
    }

    const adjustments = await prisma.inventoryAdjustment.findMany({
      where: whereClause,
      include: {
        component: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Aggregate actual consumption by component
    const actualConsumption = new Map<string, { quantity: number; strapCount: Set<string> }>();

    for (const adj of adjustments) {
      if (!adj.relatedStrapId) continue;

      const existing = actualConsumption.get(adj.componentId) || {
        quantity: 0,
        strapCount: new Set<string>(),
      };

      existing.quantity += Math.abs(Number(adj.quantityChange));
      existing.strapCount.add(adj.relatedStrapId);

      actualConsumption.set(adj.componentId, existing);
    }

    // Build report entries
    const allComponentIds = new Set([
      ...plannedConsumption.keys(),
      ...actualConsumption.keys(),
    ]);

    const byComponent: ConsumptionReportEntry[] = [];
    let totalPlanned = 0;
    let totalActual = 0;

    for (const componentId of allComponentIds) {
      const planned = plannedConsumption.get(componentId) || 0;
      const actual = actualConsumption.get(componentId);
      const actualQty = actual?.quantity || 0;
      const strapCount = actual?.strapCount.size || 0;

      // Get component name
      const component = await prisma.component.findUnique({
        where: { id: componentId },
        select: { name: true },
      });

      const variance = actualQty - (planned * strapCount);
      const variancePercent = planned * strapCount > 0
        ? (variance / (planned * strapCount)) * 100
        : 0;

      byComponent.push({
        componentId,
        componentName: component?.name || 'Unknown',
        plannedQuantity: planned * strapCount,
        actualQuantity: actualQty,
        variance,
        variancePercent,
        strapCount,
      });

      totalPlanned += planned * strapCount;
      totalActual += actualQty;
    }

    const overallVariance = totalActual - totalPlanned;
    const overallVariancePercent = totalPlanned > 0 ? (overallVariance / totalPlanned) * 100 : 0;

    return {
      summary: {
        totalPlanned,
        totalActual,
        overallVariancePercent,
      },
      byComponent,
    };
  }

  /**
   * Story 3.5: Get workflow library with filtering
   * Task 2.1: AC #1, #3, #4 - Get workflows with filters
   */
  async getWorkflowLibrary(filters?: WorkflowLibraryFilters): Promise<Workflow[]> {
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
   * Story 3.5: Archive workflow
   * Task 2.2: AC #3 - Soft delete by setting isActive=false and status='Archived'
   */
  async archiveWorkflow(id: string, userId: string): Promise<Workflow> {
    // Verify workflow exists
    await this.getById(id);

    // Verify user is creator or has Admin role (authorization check done in controller)

    // Archive workflow
    return this.workflowRepository.update(id, {
      isActive: false,
      status: 'Archived' as any,
      updatedBy: userId,
    });
  }

  /**
   * Story 3.5: Publish workflow
   * Task 2.3: AC #3 - Validate and mark workflow as published
   */
  async publishWorkflow(id: string, userId: string): Promise<Workflow> {
    // Verify workflow exists
    const workflow = await this.getById(id);

    // Validate workflow before publishing
    const steps = Array.isArray(workflow.steps) ? workflow.steps : [];
    this.validateWorkflowSteps(steps);

    // Publish workflow
    return this.workflowRepository.update(id, {
      status: 'Published' as WorkflowStatus,
      isActive: true,
      updatedBy: userId,
    });
  }

  /**
   * Story 3.5: Get workflow version history
   * Task 2.4: AC #2 - Retrieve all versions of a workflow by name
   */
  async getWorkflowVersionHistory(name: string): Promise<WorkflowVersion[]> {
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
   * Story 3.5: Rollback workflow to previous version
   * Task 2.5: AC #2 - Create new version from previous version
   */
  async rollbackWorkflow(
    id: string,
    targetVersion: number,
    userId: string
  ): Promise<Workflow> {
    // Get current workflow
    const current = await this.getById(id);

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
   * Story 3.5: Export workflow
   * Task 2.6: AC #6 - Serialize workflow to WorkflowExport JSON format
   */
  async exportWorkflow(id: string, userId: string): Promise<WorkflowExport> {
    const workflow = await this.getById(id);

    const user = await prisma.user.findUnique({
      where: { id: userId },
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
      exportedBy: userId,
      exportedByName: user?.name,
      version: '1.0',
    };
  }

  /**
   * Story 3.5: Import workflow
   * Task 2.7: AC #6 - Deserialize and validate workflow JSON with security checks
   */
  async importWorkflow(data: WorkflowExport, userId: string): Promise<Workflow> {
    // Validate export format version
    if (data.version !== '1.0') {
      throw new ValidationError(`Unsupported export format version: ${data.version}`);
    }

    // Validate workflow structure
    this.validateWorkflowSteps(data.workflow.steps as any[]);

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

  /**
   * Story 3.5: Get workflow analytics
   * Task 2.8: AC #5 - Compute usage frequency and success rate from straps data
   */
  async getWorkflowAnalytics(
    id: string,
    timeRange?: { from?: Date; to?: Date }
  ): Promise<WorkflowAnalytics> {
    const workflow = await this.getById(id);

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

  /**
   * Story 3.5: Search workflows by component
   * Task 2.9: AC #4 - Find workflows using specific components
   */
  async searchWorkflowsByComponent(componentId: string): Promise<Workflow[]> {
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
