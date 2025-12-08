/**
 * Workflow Service (Refactored)
 * Story 3.1, 3.2, 3.3, 3.5: Workflow business logic orchestrator
 *
 * This service composes modular workflow services:
 * - workflow-crud.service: Create, read, update, delete operations
 * - workflow-version.service: Version management and history
 * - workflow-library.service: Library search and filters
 * - workflow-import-export.service: JSON import/export
 * - workflow-analytics.service: Usage analytics
 * - workflow-consumption.service: Consumption reporting
 * - workflow-testing.service: Dry-run testing
 * - workflow-validation.helper: Step validation
 */

import { Workflow } from '@prisma/client';
import { WorkflowRepository } from '../repositories/workflow.repository';
import { prisma } from '../utils/prisma';
import type { CreateWorkflowInput } from '../schemas/workflow.schema';
import type {
  ConsumptionReportResponse,
  WorkflowLibraryFilters,
  WorkflowAnalytics,
  WorkflowVersion,
  WorkflowExport,
  WorkflowComparison,
} from '@strap-tracker/shared/types/workflow';

// Import modular services
import { WorkflowCrudService } from './workflow/workflow-crud.service';
import { WorkflowVersionService } from './workflow/workflow-version.service';
import { WorkflowLibraryService } from './workflow/workflow-library.service';
import { WorkflowImportExportService } from './workflow/workflow-import-export.service';
import { WorkflowAnalyticsService } from './workflow/workflow-analytics.service';
import { WorkflowConsumptionService } from './workflow/workflow-consumption.service';
import { WorkflowTestingService } from './workflow/workflow-testing.service';
import { validateWorkflowSteps } from './workflow/workflow-validation.helper';

export class WorkflowService {
  private workflowRepository: WorkflowRepository;
  private crudService: WorkflowCrudService;
  private versionService: WorkflowVersionService;
  private libraryService: WorkflowLibraryService;
  private importExportService: WorkflowImportExportService;
  private analyticsService: WorkflowAnalyticsService;
  private consumptionService: WorkflowConsumptionService;
  private testingService: WorkflowTestingService;

  constructor() {
    this.workflowRepository = new WorkflowRepository(prisma);
    this.crudService = new WorkflowCrudService(this.workflowRepository);
    this.versionService = new WorkflowVersionService(this.workflowRepository);
    this.libraryService = new WorkflowLibraryService(this.workflowRepository);
    this.importExportService = new WorkflowImportExportService(this.workflowRepository);
    this.analyticsService = new WorkflowAnalyticsService();
    this.consumptionService = new WorkflowConsumptionService();
    this.testingService = new WorkflowTestingService();
  }

  // ============================================================
  // CRUD Operations (delegated to WorkflowCrudService)
  // ============================================================

  async create(data: CreateWorkflowInput, userId: string): Promise<Workflow> {
    return this.crudService.create(data, userId, this.validateWorkflowSteps.bind(this));
  }

  async update(
    id: string,
    data: {
      name?: string;
      description?: string;
      steps?: any[];
      isActive?: boolean;
      isDefault?: boolean;
      productLineId?: string;
    },
    userId: string
  ): Promise<Workflow> {
    return this.crudService.update(id, data, userId, this.validateWorkflowSteps.bind(this));
  }

  async getById(id: string): Promise<Workflow> {
    return this.crudService.getById(id);
  }

  async getAll(filters: { productLine?: string; isActive?: boolean }): Promise<Workflow[]> {
    return this.crudService.getAll(filters);
  }

  async setDefault(id: string, productLine: string): Promise<Workflow> {
    return this.crudService.setDefault(id, productLine);
  }

  async softDelete(id: string): Promise<void> {
    return this.crudService.softDelete(id);
  }

  async duplicate(id: string, userId: string): Promise<Workflow> {
    return this.crudService.duplicate(id, userId);
  }

  /**
   * Copy workflow with user-provided name (Story 5.5 - AC #4, #5)
   */
  async copyWorkflow(
    id: string,
    name: string,
    userId: string,
    productLineId?: string
  ): Promise<Workflow> {
    return this.crudService.copyWorkflow(id, name, userId, productLineId);
  }

  async autosave(
    id: string,
    updates: { name?: string; description?: string; steps?: any[] },
    userId: string
  ): Promise<Workflow> {
    return this.crudService.autosave(id, updates, userId);
  }

  // ============================================================
  // Version Management (delegated to WorkflowVersionService)
  // ============================================================

  async createNewVersion(name: string, updates: Partial<Workflow>): Promise<Workflow> {
    return this.versionService.createNewVersion(name, updates, this.validateWorkflowSteps.bind(this));
  }

  async getWorkflowVersionHistory(name: string): Promise<WorkflowVersion[]> {
    return this.versionService.getVersionHistory(name);
  }

  async rollbackWorkflow(id: string, targetVersion: number, userId: string): Promise<Workflow> {
    return this.versionService.rollback(id, targetVersion, userId, this.getById.bind(this));
  }

  /**
   * Compare two workflow versions (Story 5.5 - AC #7)
   */
  async compareWorkflowVersions(id1: string, id2: string): Promise<WorkflowComparison> {
    return this.versionService.compareWorkflowVersions(id1, id2);
  }

  // ============================================================
  // Library & Search (delegated to WorkflowLibraryService)
  // ============================================================

  async getWorkflowLibrary(filters?: WorkflowLibraryFilters): Promise<Workflow[]> {
    return this.libraryService.getLibrary(filters);
  }

  async archiveWorkflow(id: string, userId: string): Promise<Workflow> {
    return this.libraryService.archive(id, userId, this.getById.bind(this));
  }

  async publishWorkflow(id: string, userId: string): Promise<Workflow> {
    return this.libraryService.publish(id, userId, this.getById.bind(this), this.validateWorkflowSteps.bind(this));
  }

  async searchWorkflowsByComponent(componentId: string): Promise<Workflow[]> {
    return this.libraryService.searchByComponent(componentId);
  }

  // ============================================================
  // Import/Export (delegated to WorkflowImportExportService)
  // ============================================================

  async exportWorkflow(id: string, userId: string): Promise<WorkflowExport> {
    return this.importExportService.export(id, userId, this.getById.bind(this));
  }

  async importWorkflow(data: WorkflowExport, userId: string): Promise<Workflow> {
    return this.importExportService.import(data, userId, this.validateWorkflowSteps.bind(this));
  }

  // ============================================================
  // Analytics (delegated to WorkflowAnalyticsService)
  // ============================================================

  async getWorkflowAnalytics(
    id: string,
    timeRange?: { from?: Date; to?: Date }
  ): Promise<WorkflowAnalytics> {
    const workflow = await this.getById(id);
    return this.analyticsService.getAnalytics(id, workflow, timeRange);
  }

  // ============================================================
  // Consumption Reports (delegated to WorkflowConsumptionService)
  // ============================================================

  async getConsumptionReport(
    workflowId: string,
    filters?: {
      dateFrom?: Date;
      dateTo?: Date;
      componentId?: string;
      strapUid?: string;
    }
  ): Promise<ConsumptionReportResponse> {
    const workflow = await this.getById(workflowId);
    return this.consumptionService.getConsumptionReport(workflow, filters);
  }

  // ============================================================
  // Testing (delegated to WorkflowTestingService)
  // ============================================================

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
    return this.testingService.testExecution(workflow, testParams);
  }

  // ============================================================
  // Validation (public helper method)
  // ============================================================

  validateWorkflowSteps(steps: any[]): void {
    validateWorkflowSteps(steps);
  }
}
