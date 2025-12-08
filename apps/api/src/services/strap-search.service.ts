/**
 * Strap Search Service
 * Story 5.3: Advanced Component Search
 *
 * Business logic for searching straps by component combinations
 */

import { PrismaClient, StrapStatus } from '@prisma/client';
import { StrapSearchResult, StrapSearchResponse, SearchStrapStatus, StrapCSVRow } from '@shared/types';
import { AppError } from '../utils/errors';

export class StrapSearchService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Search straps by component combinations
   * AC #7: Performance target <1 second for 10,000 records
   * Story 6.6.5: Updated for SQLite compatibility - uses application-level filtering
   */
  async searchStraps(
    componentFilters: string[],
    statusFilters: StrapStatus[],
    limit: number,
    offset: number
  ): Promise<StrapSearchResponse> {
    // Build where clause for status filtering
    const whereClause: any = {};

    // Status filter
    if (statusFilters && statusFilters.length > 0) {
      whereClause.status = {
        in: statusFilters,
      };
    }

    // Validate component filters if provided
    if (componentFilters && componentFilters.length > 0) {
      const componentCount = await this.prisma.component.count({
        where: {
          id: { in: componentFilters },
        },
      });

      if (componentCount !== componentFilters.length) {
        throw new AppError('One or more component IDs are invalid', 400);
      }
    }

    // For SQLite, we need to filter JSON in application layer
    // Fetch straps matching status, then filter by components in JS
    const allStraps = await this.prisma.strap.findMany({
      where: whereClause,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        workflow: {
          select: {
            name: true,
            productLine: true,
          },
        },
        currentPCB: {
          select: {
            serialNumber: true,
          },
        },
      },
    });

    // Filter by components in application layer (SQLite-compatible)
    let filteredStraps = allStraps;
    if (componentFilters && componentFilters.length > 0) {
      filteredStraps = allStraps.filter((strap) => {
        const strapComponents = strap.components as any[];
        if (!Array.isArray(strapComponents)) return false;

        // Check if ALL filter components exist in strap
        return componentFilters.every((filterId) =>
          strapComponents.some((comp) => comp.componentId === filterId)
        );
      });
    }

    // Apply pagination after filtering
    const total = filteredStraps.length;
    const paginatedStraps = filteredStraps.slice(offset, offset + limit);

    // Fetch component details for the found straps
    const componentIds = new Set<string>();
    for (const strap of paginatedStraps) {
      const components = strap.components as any[];
      for (const comp of components) {
        componentIds.add(comp.componentId);
      }
    }

    const componentMap = new Map<string, { name: string; sku: string }>();
    if (componentIds.size > 0) {
      const components = await this.prisma.component.findMany({
        where: { id: { in: Array.from(componentIds) } },
        select: { id: true, name: true, sku: true },
      });
      for (const comp of components) {
        componentMap.set(comp.id, { name: comp.name, sku: comp.sku });
      }
    }

    // Map results to response format
    const data: StrapSearchResult[] = paginatedStraps.map((strap) => {
      const workflowSnapshot = strap.workflowSnapshot as any;
      const strapComponents = strap.components as any[];
      const steps = workflowSnapshot?.steps || [];

      return {
        uid: strap.uid,
        status: strap.status as SearchStrapStatus,
        workflowName: strap.workflow?.name || workflowSnapshot?.name || 'Unknown',
        productLine: strap.workflow?.productLine || workflowSnapshot?.productLine || 'Unknown',
        currentStepIndex: strap.currentStepIndex,
        totalSteps: steps.length,
        components: strapComponents.map((comp: any) => ({
          componentId: comp.componentId,
          componentName: componentMap.get(comp.componentId)?.name || 'Unknown',
          componentSku: componentMap.get(comp.componentId)?.sku || 'Unknown',
          quantity: comp.quantity,
        })),
        pcbSerialNumber: strap.currentPCB?.serialNumber || null,
        size: strap.size,
        createdAt: strap.createdAt,
        completedAt: strap.completedAt,
      };
    });

    return {
      data,
      total,
      limit,
      offset,
    };
  }

  /**
   * Search straps using SQLite-compatible queries
   * Story 6.6.5: Replaced PostgreSQL JSONB with SQLite-compatible approach
   * Uses Prisma queries with application-level JSON filtering
   */
  async searchStrapsOptimized(
    componentFilters: string[],
    statusFilters: string[],
    limit: number,
    offset: number
  ): Promise<StrapSearchResponse> {
    // Validate component filters if provided
    if (componentFilters && componentFilters.length > 0) {
      const componentCount = await this.prisma.component.count({
        where: { id: { in: componentFilters } },
      });

      if (componentCount !== componentFilters.length) {
        throw new AppError('One or more component IDs are invalid', 400);
      }
    }

    // Build where clause for status filtering only
    const whereClause: any = {};
    if (statusFilters && statusFilters.length > 0) {
      whereClause.status = { in: statusFilters };
    }

    // Fetch straps with status filter
    const allStraps = await this.prisma.strap.findMany({
      where: whereClause,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        workflow: {
          select: {
            name: true,
            productLine: true,
          },
        },
        currentPCB: {
          select: {
            serialNumber: true,
          },
        },
      },
    });

    // Filter by components in application layer (SQLite-compatible)
    let filteredStraps = allStraps;
    if (componentFilters && componentFilters.length > 0) {
      filteredStraps = allStraps.filter((strap) => {
        const strapComponents = strap.components as any[];
        if (!Array.isArray(strapComponents)) return false;

        // Check if ALL filter components exist in strap
        return componentFilters.every((filterId) =>
          strapComponents.some((comp) => comp.componentId === filterId)
        );
      });
    }

    // Apply pagination after filtering
    const total = filteredStraps.length;
    const paginatedStraps = filteredStraps.slice(offset, offset + limit);

    // Get component details
    const componentIds = new Set<string>();
    for (const strap of paginatedStraps) {
      const components = strap.components as any[];
      if (Array.isArray(components)) {
        for (const comp of components) {
          componentIds.add(comp.componentId);
        }
      }
    }

    const componentMap = new Map<string, { name: string; sku: string }>();
    if (componentIds.size > 0) {
      const components = await this.prisma.component.findMany({
        where: { id: { in: Array.from(componentIds) } },
        select: { id: true, name: true, sku: true },
      });
      for (const comp of components) {
        componentMap.set(comp.id, { name: comp.name, sku: comp.sku });
      }
    }

    // Map results
    const data: StrapSearchResult[] = paginatedStraps.map((strap) => {
      const workflowSnapshot = strap.workflowSnapshot as any;
      const strapComponents = (strap.components as any[]) || [];
      const steps = workflowSnapshot?.steps || [];

      return {
        uid: strap.uid,
        status: strap.status as SearchStrapStatus,
        workflowName: strap.workflow?.name || workflowSnapshot?.name || 'Unknown',
        productLine: strap.workflow?.productLine || workflowSnapshot?.productLine || 'Unknown',
        currentStepIndex: strap.currentStepIndex,
        totalSteps: steps.length,
        components: strapComponents.map((comp: any) => ({
          componentId: comp.componentId,
          componentName: componentMap.get(comp.componentId)?.name || 'Unknown',
          componentSku: componentMap.get(comp.componentId)?.sku || 'Unknown',
          quantity: comp.quantity,
        })),
        pcbSerialNumber: strap.currentPCB?.serialNumber || null,
        size: strap.size,
        createdAt: strap.createdAt,
        completedAt: strap.completedAt,
      };
    });

    return {
      data,
      total,
      limit,
      offset,
    };
  }

  /**
   * Export search results to CSV format
   * AC #4: CSV export functionality
   */
  async exportToCSV(
    componentFilters: string[],
    statusFilters: string[]
  ): Promise<string> {
    // Get all matching straps (no pagination for export)
    const result = await this.searchStrapsOptimized(
      componentFilters,
      statusFilters,
      10000, // Max export limit
      0
    );

    // Build CSV header
    const headers = [
      'UID',
      'Status',
      'Workflow Name',
      'Product Line',
      'Current Step',
      'Total Steps',
      'Components',
      'PCB Serial Number',
      'Size',
      'Created At',
      'Completed At',
    ];

    // Build CSV rows
    const rows: StrapCSVRow[] = result.data.map((strap) => ({
      uid: strap.uid,
      status: strap.status,
      workflowName: strap.workflowName,
      productLine: strap.productLine,
      currentStep: `${strap.currentStepIndex + 1}/${strap.totalSteps}`,
      components: strap.components
        .map((c) => `${c.componentName} (${c.quantity})`)
        .join('; '),
      pcbSerialNumber: strap.pcbSerialNumber || '',
      size: strap.size || '',
      createdAt: strap.createdAt.toISOString(),
      completedAt: strap.completedAt?.toISOString() || '',
    }));

    // Convert to CSV string
    const csvLines = [
      headers.join(','),
      ...rows.map((row) =>
        [
          this.escapeCSV(row.uid),
          this.escapeCSV(row.status),
          this.escapeCSV(row.workflowName),
          this.escapeCSV(row.productLine),
          this.escapeCSV(row.currentStep),
          this.escapeCSV(row.components),
          this.escapeCSV(row.pcbSerialNumber),
          this.escapeCSV(row.size),
          this.escapeCSV(row.createdAt),
          this.escapeCSV(row.completedAt),
        ].join(',')
      ),
    ];

    return csvLines.join('\n');
  }

  /**
   * Escape value for CSV format
   */
  private escapeCSV(value: string): string {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }
}
