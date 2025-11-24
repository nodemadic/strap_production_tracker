/**
 * Workflow Validation Service (Refactored)
 * Story 3.2, 3.3, 3.4: Workflow validation orchestrator
 *
 * This service composes modular validation services:
 * - validation-rules.service: Structural validation
 * - formula-evaluation.service: Formula and conditional evaluation
 * - consumption-preview.service: Resource consumption preview
 * - dry-run-execution.service: Dry-run simulation
 * - performance-analysis.service: Performance analysis
 */

import type {
  WorkflowStep,
  WorkflowValidationResult,
  PreviewConsumptionResponse,
  ValidateResourcesResponse,
  DryRunRequest,
  DryRunResult,
} from '@strap-tracker/shared/types/workflow';
import { ComponentRepository } from '../repositories/component.repository';
import { ComponentCompatibilityRepository } from '../repositories/component-compatibility.repository';
import { prisma } from '../utils/prisma';

// Import modular services
import { ValidationRulesService } from './workflow-validation/validation-rules.service';
import { FormulaEvaluationService } from './workflow-validation/formula-evaluation.service';
import { ConsumptionPreviewService } from './workflow-validation/consumption-preview.service';
import { DryRunExecutionService } from './workflow-validation/dry-run-execution.service';

export class WorkflowValidationService {
  private componentRepository: ComponentRepository;
  private compatibilityRepository: ComponentCompatibilityRepository;
  private validationRulesService: ValidationRulesService;
  private formulaEvaluationService: FormulaEvaluationService;
  private consumptionPreviewService: ConsumptionPreviewService;
  private dryRunExecutionService: DryRunExecutionService;

  constructor() {
    this.componentRepository = new ComponentRepository(prisma);
    this.compatibilityRepository = new ComponentCompatibilityRepository(prisma);
    this.validationRulesService = new ValidationRulesService(
      this.componentRepository,
      this.compatibilityRepository
    );
    this.formulaEvaluationService = new FormulaEvaluationService();
    this.consumptionPreviewService = new ConsumptionPreviewService();
    this.dryRunExecutionService = new DryRunExecutionService();
  }

  // ============================================================
  // Workflow Validation (delegated to ValidationRulesService)
  // ============================================================

  /**
   * Validate workflow structure comprehensively (AC #4)
   * Returns structured validation results with errors and warnings
   */
  async validateWorkflow(steps: WorkflowStep[]): Promise<WorkflowValidationResult> {
    return this.validationRulesService.validateWorkflow(steps);
  }

  // ============================================================
  // Formula Evaluation (delegated to FormulaEvaluationService)
  // ============================================================

  /**
   * Story 3.3: Formula evaluation
   * AC #5: Formula support for dynamic consumption calculations
   */
  evaluateFormula(formula: string, context: Record<string, any>): number {
    return this.formulaEvaluationService.evaluateFormula(formula, context);
  }

  /**
   * Story 3.3: Conditional evaluation
   * AC #2: Conditional consumption based on workflow parameters or previous steps
   */
  shouldConsumeComponent(
    condition: string,
    context: Record<string, any>
  ): boolean {
    return this.formulaEvaluationService.shouldConsumeComponent(condition, context);
  }

  // ============================================================
  // Consumption Preview (delegated to ConsumptionPreviewService)
  // ============================================================

  /**
   * Story 3.3: Preview consumption for a workflow
   * AC #3: Consumption preview shows total resources needed before execution
   */
  async previewConsumption(
    workflowId: string,
    parameters?: Record<string, any>
  ): Promise<PreviewConsumptionResponse> {
    return this.consumptionPreviewService.previewConsumption(workflowId, parameters);
  }

  /**
   * Story 3.3: Validate resources for bulk production
   * AC #4: Bulk resource allocation check before workflow start
   */
  async validateResources(
    workflowId: string,
    batchSize: number = 1
  ): Promise<ValidateResourcesResponse> {
    return this.consumptionPreviewService.validateResources(workflowId, batchSize);
  }

  // ============================================================
  // Dry-Run Execution (delegated to DryRunExecutionService)
  // ============================================================

  /**
   * Story 3.4: Dry-run execution engine
   * AC #2, #4: Execute workflow without database commits and capture state snapshots
   */
  async executeDryRun(
    workflowId: string,
    request: DryRunRequest = {}
  ): Promise<DryRunResult> {
    return this.dryRunExecutionService.executeDryRun(workflowId, request);
  }

  // Alias for backward compatibility
  async dryRun(
    workflowId: string,
    request: DryRunRequest = {}
  ): Promise<DryRunResult> {
    return this.executeDryRun(workflowId, request);
  }

  // ============================================================
  // Validation History
  // ============================================================

  /**
   * Get validation history for a workflow (Story 3.4 - AC #3)
   * Returns paginated validation history with filtering support
   */
  async getValidationHistory(
    workflowId: string,
    filters?: {
      limit?: number;
      offset?: number;
      status?: 'passed' | 'failed' | 'warning';
      validationType?: string;
    }
  ): Promise<{
    data: any[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const limit = filters?.limit || 20;
    const offset = filters?.offset || 0;

    // Build where clause
    const where: any = {
      workflowId,
    };

    if (filters?.status) {
      where.result = filters.status;
    }

    if (filters?.validationType) {
      where.validationType = filters.validationType;
    }

    // Execute query with pagination
    const [data, total] = await Promise.all([
      prisma.workflowValidation.findMany({
        where,
        orderBy: {
          performedAt: 'desc',
        },
        take: limit,
        skip: offset,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      prisma.workflowValidation.count({ where }),
    ]);

    return {
      data,
      total,
      limit,
      offset,
    };
  }
}
