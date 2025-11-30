/**
 * Product Line Service
 * Story 5.4: Product Line Management
 *
 * Business logic for managing product lines including CRUD,
 * workflow assignment, UID generation, and delete protection.
 */

import { PrismaClient, StrapStatus, WorkflowStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';
import {
  ProductLineResponse,
  ProductLineListResponse,
  ProductLineDetailResponse,
  ProductLineDeleteCheck,
  CreateProductLineRequest,
  UpdateProductLineRequest,
  ProductLineListQuery,
  ProductLineSizeOption,
} from '@shared/types';

// Local type alias for clarity
type SizeOption = ProductLineSizeOption;
import { AppError } from '../utils/errors';

export class ProductLineService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Get all product lines with optional filtering and sorting
   */
  async getAllProductLines(query: ProductLineListQuery): Promise<ProductLineListResponse> {
    const { isActive, search, sortBy = 'name', sortOrder = 'asc' } = query;

    const where: any = {};

    // Filter by active status - default to only active if not specified
    // Pass isActive=false to get inactive, isActive=all for all, or pass nothing/isActive=true for active only
    if (isActive === 'all') {
      // No filter - return all
    } else if (isActive === false) {
      where.isActive = false;
    } else {
      // Default to only active
      where.isActive = true;
    }

    // Search by name (case-insensitive)
    if (search) {
      where.name = {
        contains: search,
        mode: 'insensitive',
      };
    }

    const [productLines, total] = await Promise.all([
      this.prisma.productLine.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.productLine.count({ where }),
    ]);

    return {
      data: productLines.map(this.mapToResponse),
      total,
    };
  }

  /**
   * Get a product line by ID
   */
  async getProductLineById(id: string): Promise<ProductLineResponse | null> {
    const productLine = await this.prisma.productLine.findUnique({
      where: { id },
    });

    return productLine ? this.mapToResponse(productLine) : null;
  }

  /**
   * Get a product line with its workflows
   */
  async getProductLineWithWorkflows(id: string): Promise<ProductLineDetailResponse | null> {
    const productLine = await this.prisma.productLine.findUnique({
      where: { id },
      include: {
        workflows: {
          select: {
            id: true,
            name: true,
            version: true,
            status: true,
            isDefault: true,
          },
          orderBy: [{ name: 'asc' }, { version: 'desc' }],
        },
      },
    });

    if (!productLine) {
      return null;
    }

    return {
      ...this.mapToResponse(productLine),
      workflows: productLine.workflows.map((w) => ({
        id: w.id,
        name: w.name,
        version: w.version,
        status: w.status,
        isDefault: w.isDefault,
      })),
    };
  }

  /**
   * Create a new product line
   */
  async createProductLine(
    data: CreateProductLineRequest,
    userId?: string
  ): Promise<ProductLineResponse> {
    // Validate unique name
    const existingByName = await this.prisma.productLine.findUnique({
      where: { name: data.name },
    });

    if (existingByName) {
      throw new AppError('A product line with this name already exists', 400, 'PRODUCT_LINE_NAME_EXISTS');
    }

    // Validate unique code
    const normalizedCode = data.code.toUpperCase();
    const existingByCode = await this.prisma.productLine.findUnique({
      where: { code: normalizedCode },
    });

    if (existingByCode) {
      throw new AppError('A product line with this code already exists', 400, 'PRODUCT_LINE_CODE_EXISTS');
    }

    // Validate availableSizes for STANDARD option
    if (data.sizeOption === 'STANDARD' && (!data.availableSizes || data.availableSizes.length === 0)) {
      throw new AppError('Available sizes are required when size option is STANDARD', 400, 'SIZES_REQUIRED_FOR_STANDARD');
    }

    const productLine = await this.prisma.productLine.create({
      data: {
        name: data.name,
        code: normalizedCode,
        sizeOption: data.sizeOption,
        availableSizes: data.sizeOption === 'STANDARD' ? data.availableSizes : Prisma.DbNull,
        description: data.description ?? null,
        metadata: data.metadata ? (data.metadata as Prisma.InputJsonValue) : Prisma.DbNull,
        createdBy: userId ?? null,
      },
    });

    return this.mapToResponse(productLine);
  }

  /**
   * Update an existing product line
   */
  async updateProductLine(
    id: string,
    data: UpdateProductLineRequest
  ): Promise<ProductLineResponse> {
    // Check that the product line exists
    const existing = await this.prisma.productLine.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new AppError('Product line not found', 404, 'PRODUCT_LINE_NOT_FOUND');
    }

    // Validate unique name if changing
    if (data.name && data.name !== existing.name) {
      const existingByName = await this.prisma.productLine.findUnique({
        where: { name: data.name },
      });

      if (existingByName) {
        throw new AppError('A product line with this name already exists', 400, 'PRODUCT_LINE_NAME_EXISTS');
      }
    }

    // Validate unique code if changing
    if (data.code) {
      const normalizedCode = data.code.toUpperCase();
      if (normalizedCode !== existing.code) {
        const existingByCode = await this.prisma.productLine.findUnique({
          where: { code: normalizedCode },
        });

        if (existingByCode) {
          throw new AppError('A product line with this code already exists', 400, 'PRODUCT_LINE_CODE_EXISTS');
        }
      }
    }

    // Determine effective sizeOption
    const effectiveSizeOption = data.sizeOption || existing.sizeOption;

    // Validate availableSizes for STANDARD option
    if (effectiveSizeOption === 'STANDARD') {
      const effectiveSizes = data.availableSizes !== undefined ? data.availableSizes : existing.availableSizes;
      if (!effectiveSizes || (Array.isArray(effectiveSizes) && effectiveSizes.length === 0)) {
        throw new AppError('Available sizes are required when size option is STANDARD', 400, 'SIZES_REQUIRED_FOR_STANDARD');
      }
    }

    const updateData: any = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.code !== undefined) updateData.code = data.code.toUpperCase();
    if (data.sizeOption !== undefined) updateData.sizeOption = data.sizeOption;
    if (data.availableSizes !== undefined) {
      updateData.availableSizes = effectiveSizeOption === 'STANDARD'
        ? data.availableSizes
        : Prisma.DbNull;
    }
    if (data.description !== undefined) {
      updateData.description = data.description === null ? Prisma.DbNull : data.description;
    }
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.metadata !== undefined) {
      updateData.metadata = data.metadata === null ? Prisma.DbNull : data.metadata;
    }

    const productLine = await this.prisma.productLine.update({
      where: { id },
      data: updateData,
    });

    return this.mapToResponse(productLine);
  }

  /**
   * Check if a product line can be archived/deleted
   */
  async checkDeleteProtection(id: string): Promise<ProductLineDeleteCheck> {
    const productLine = await this.prisma.productLine.findUnique({
      where: { id },
    });

    if (!productLine) {
      throw new AppError('Product line not found', 404, 'PRODUCT_LINE_NOT_FOUND');
    }

    // Check for active workflows
    const activeWorkflowCount = await this.prisma.workflow.count({
      where: {
        productLineId: id,
        status: { not: WorkflowStatus.Archived },
      },
    });

    // Check for active straps via workflows
    const activeStrapCount = await this.prisma.strap.count({
      where: {
        workflow: { productLineId: id },
        status: {
          notIn: [StrapStatus.Complete, StrapStatus.Scrapped, StrapStatus.Shipped],
        },
      },
    });

    const canDelete = activeWorkflowCount === 0 && activeStrapCount === 0;

    let message: string | undefined;
    if (!canDelete) {
      const reasons: string[] = [];
      if (activeWorkflowCount > 0) {
        reasons.push(`${activeWorkflowCount} active workflow(s)`);
      }
      if (activeStrapCount > 0) {
        reasons.push(`${activeStrapCount} active strap(s)`);
      }
      message = `Cannot archive product line with ${reasons.join(' and ')}`;
    }

    return {
      canDelete,
      activeWorkflowCount,
      activeStrapCount,
      message,
    };
  }

  /**
   * Archive (soft delete) a product line
   */
  async archiveProductLine(id: string): Promise<ProductLineResponse> {
    const deleteCheck = await this.checkDeleteProtection(id);

    if (!deleteCheck.canDelete) {
      throw new AppError(
        deleteCheck.message || 'Cannot archive product line with active dependencies',
        400,
        deleteCheck.activeWorkflowCount > 0
          ? 'PRODUCT_LINE_HAS_ACTIVE_WORKFLOWS'
          : 'PRODUCT_LINE_HAS_ACTIVE_STRAPS'
      );
    }

    const productLine = await this.prisma.productLine.update({
      where: { id },
      data: { isActive: false },
    });

    return this.mapToResponse(productLine);
  }

  /**
   * Get workflows for a product line
   */
  async getProductLineWorkflows(id: string) {
    const productLine = await this.prisma.productLine.findUnique({
      where: { id },
    });

    if (!productLine) {
      throw new AppError('Product line not found', 404, 'PRODUCT_LINE_NOT_FOUND');
    }

    const workflows = await this.prisma.workflow.findMany({
      where: { productLineId: id },
      select: {
        id: true,
        name: true,
        version: true,
        status: true,
        isDefault: true,
        description: true,
        createdAt: true,
      },
      orderBy: [{ name: 'asc' }, { version: 'desc' }],
    });

    return workflows;
  }

  /**
   * Generate a strap UID for a product line
   * Pattern: {CODE}-{YEAR}-{SEQUENCE}
   */
  async generateStrapUID(productLineId: string): Promise<string> {
    const productLine = await this.prisma.productLine.findUnique({
      where: { id: productLineId },
    });

    if (!productLine) {
      throw new AppError('Product line not found', 404, 'PRODUCT_LINE_NOT_FOUND');
    }

    const currentYear = new Date().getFullYear();
    const prefix = `${productLine.code}-${currentYear}-`;

    // Find the highest sequence number for this product line and year
    const latestStrap = await this.prisma.strap.findFirst({
      where: {
        uid: { startsWith: prefix },
      },
      orderBy: { uid: 'desc' },
    });

    let sequence = 1;
    if (latestStrap) {
      const match = latestStrap.uid.match(/-(\d{4})$/);
      if (match) {
        sequence = parseInt(match[1], 10) + 1;
      }
    }

    return `${prefix}${String(sequence).padStart(4, '0')}`;
  }

  /**
   * Get product line by code
   */
  async getProductLineByCode(code: string): Promise<ProductLineResponse | null> {
    const productLine = await this.prisma.productLine.findUnique({
      where: { code: code.toUpperCase() },
    });

    return productLine ? this.mapToResponse(productLine) : null;
  }

  /**
   * Map Prisma model to response type
   */
  private mapToResponse(prismaProductLine: any): ProductLineResponse {
    return {
      id: prismaProductLine.id,
      name: prismaProductLine.name,
      code: prismaProductLine.code,
      sizeOption: prismaProductLine.sizeOption as SizeOption,
      availableSizes: prismaProductLine.availableSizes as string[] | null,
      description: prismaProductLine.description,
      isActive: prismaProductLine.isActive,
      metadata: prismaProductLine.metadata as Record<string, unknown> | null,
      createdAt: prismaProductLine.createdAt,
      updatedAt: prismaProductLine.updatedAt,
    };
  }
}
