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
   */
  async searchStraps(
    componentFilters: string[],
    statusFilters: StrapStatus[],
    limit: number,
    offset: number
  ): Promise<StrapSearchResponse> {
    // Build where clause for component filtering
    const whereClause: any = {};

    // Status filter
    if (statusFilters && statusFilters.length > 0) {
      whereClause.status = {
        in: statusFilters,
      };
    }

    // Component filter - straps must contain ALL specified components
    // Using JSONB @> operator via Prisma's array_contains for each component
    if (componentFilters && componentFilters.length > 0) {
      // Validate that component IDs exist
      const componentCount = await this.prisma.component.count({
        where: {
          id: { in: componentFilters },
        },
      });

      if (componentCount !== componentFilters.length) {
        throw new AppError('One or more component IDs are invalid', 400);
      }

      // For JSONB array filtering, we need to check if the components array
      // contains objects with matching componentId values
      // We'll use raw SQL for efficient JSONB querying
      whereClause.AND = componentFilters.map((componentId) => ({
        components: {
          path: '$',
          array_contains: [{ componentId }],
        },
      }));
    }

    // Execute count and search in parallel for performance
    const [total, straps] = await Promise.all([
      this.prisma.strap.count({ where: whereClause }),
      this.prisma.strap.findMany({
        where: whereClause,
        skip: offset,
        take: limit,
        orderBy: [
          { createdAt: 'desc' },
        ],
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
      }),
    ]);

    // Fetch component details for the found straps
    const componentIds = new Set<string>();
    for (const strap of straps) {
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
    const data: StrapSearchResult[] = straps.map((strap) => {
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
   * Search straps using raw SQL for better JSONB performance
   * This is an alternative implementation for complex component queries
   */
  async searchStrapsOptimized(
    componentFilters: string[],
    statusFilters: string[],
    limit: number,
    offset: number
  ): Promise<StrapSearchResponse> {
    // Build the raw SQL query for efficient JSONB searching
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    // Status filter
    if (statusFilters && statusFilters.length > 0) {
      const statusPlaceholders = statusFilters.map(() => `$${paramIndex++}`).join(', ');
      conditions.push(`s.status::text IN (${statusPlaceholders})`);
      params.push(...statusFilters);
    }

    // Component filter - straps must contain ALL specified components
    if (componentFilters && componentFilters.length > 0) {
      // Validate component IDs exist
      const componentCount = await this.prisma.component.count({
        where: { id: { in: componentFilters } },
      });

      if (componentCount !== componentFilters.length) {
        throw new AppError('One or more component IDs are invalid', 400);
      }

      // Use JSONB containment operator for each component
      for (const componentId of componentFilters) {
        conditions.push(`s.components @> $${paramIndex}::jsonb`);
        params.push(JSON.stringify([{ componentId }]));
        paramIndex++;
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Count query
    const countQuery = `
      SELECT COUNT(*) as total
      FROM straps s
      ${whereClause}
    `;

    // Data query with pagination
    const dataQuery = `
      SELECT
        s.uid,
        s.status,
        s.current_step_index,
        s.components,
        s.size,
        s.created_at,
        s.completed_at,
        s.workflow_snapshot,
        s.pcb_id,
        w.name as workflow_name,
        w.product_line,
        p.serial_number as pcb_serial_number
      FROM straps s
      LEFT JOIN workflows w ON s.workflow_id = w.id
      LEFT JOIN pcbs p ON s.pcb_id = p.id
      ${whereClause}
      ORDER BY s.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex}
    `;

    params.push(limit, offset);

    // Execute queries
    const [countResult, strapsResult] = await Promise.all([
      this.prisma.$queryRawUnsafe<[{ total: bigint }]>(countQuery, ...params.slice(0, -2)),
      this.prisma.$queryRawUnsafe<any[]>(dataQuery, ...params),
    ]);

    const total = Number(countResult[0]?.total || 0);

    // Get component details
    const componentIds = new Set<string>();
    for (const strap of strapsResult) {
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

    // Map results
    const data: StrapSearchResult[] = strapsResult.map((strap) => {
      const workflowSnapshot = strap.workflow_snapshot as any;
      const strapComponents = strap.components as any[];
      const steps = workflowSnapshot?.steps || [];

      return {
        uid: strap.uid,
        status: strap.status as SearchStrapStatus,
        workflowName: strap.workflow_name || workflowSnapshot?.name || 'Unknown',
        productLine: strap.product_line || workflowSnapshot?.productLine || 'Unknown',
        currentStepIndex: strap.current_step_index,
        totalSteps: steps.length,
        components: strapComponents.map((comp: any) => ({
          componentId: comp.componentId,
          componentName: componentMap.get(comp.componentId)?.name || 'Unknown',
          componentSku: componentMap.get(comp.componentId)?.sku || 'Unknown',
          quantity: comp.quantity,
        })),
        pcbSerialNumber: strap.pcb_serial_number || null,
        size: strap.size,
        createdAt: strap.created_at,
        completedAt: strap.completed_at,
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
