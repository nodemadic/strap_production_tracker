import { PrismaClient, Component, ComponentCategory, Prisma } from '@prisma/client';
import { BaseRepository } from './base.repository';

export interface FindAllOptions {
  page?: number;
  limit?: number;
  category?: ComponentCategory;
  subCategory?: string;
  search?: string;
  sortBy?: 'name' | 'sku' | 'category' | 'currentStock';
  sortOrder?: 'asc' | 'desc';
  includeInactive?: boolean;
}

/**
 * Repository for Component data access
 */
export class ComponentRepository extends BaseRepository<Component> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'component' as any);
  }

  /**
   * Find all components with pagination, filtering, and sorting
   */
  async findAll(
    options: FindAllOptions = {},
    tx?: Prisma.TransactionClient
  ): Promise<{ components: Component[]; total: number }> {
    const {
      page = 1,
      limit = 50,
      category,
      subCategory,
      search,
      sortBy = 'name',
      sortOrder = 'asc',
      includeInactive = false,
    } = options;

    const client = (tx || this.prisma) as PrismaClient;

    // Build where clause
    const where: Prisma.ComponentWhereInput = {};

    // Filter by active status
    if (!includeInactive) {
      where.isActive = true;
    }

    // Filter by category
    if (category) {
      where.category = category;
    }

    // Filter by subCategory
    if (subCategory) {
      where.subCategory = subCategory;
    }

    // Search by name or SKU
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Execute query with pagination
    const [components, total] = await Promise.all([
      client.component.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      client.component.count({ where }),
    ]);

    return { components, total };
  }

  /**
   * Find components by category
   */
  async findByCategory(
    category: ComponentCategory,
    tx?: Prisma.TransactionClient
  ): Promise<Component[]> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.component.findMany({
      where: {
        category,
        isActive: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Find components with low stock (at or below reorder threshold)
   * Uses raw query since Prisma doesn't support field-to-field comparison
   */
  async findLowStock(tx?: Prisma.TransactionClient): Promise<Component[]> {
    const client = (tx || this.prisma) as PrismaClient;

    // Use raw query to compare current_stock with reorder_threshold
    return client.$queryRaw<Component[]>`
      SELECT * FROM components
      WHERE is_active = true
        AND current_stock <= reorder_threshold
      ORDER BY current_stock ASC, name ASC
    `;
  }

  /**
   * Find component by SKU (for uniqueness validation)
   */
  async findBySku(sku: string, tx?: Prisma.TransactionClient): Promise<Component | null> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.component.findUnique({
      where: { sku },
    });
  }

  /**
   * Soft delete component (set isActive = false)
   */
  async softDelete(id: string, tx?: Prisma.TransactionClient): Promise<Component> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.component.update({
      where: { id },
      data: { isActive: false },
    });
  }

  /**
   * Generate the next available SKU for a given category
   * Format: [CATEGORY_PREFIX]-[NEXT_NUMBER] (e.g., ENC-001, PCB-042)
   */
  async generateNextSku(
    category: ComponentCategory,
    tx?: Prisma.TransactionClient
  ): Promise<string> {
    const client = (tx || this.prisma) as PrismaClient;
    const prefix = category.substring(0, 3).toUpperCase();

    // Find the highest numbered SKU for this category prefix
    const existingSkus = await client.component.findMany({
      where: {
        sku: {
          startsWith: `${prefix}-`,
        },
      },
      select: { sku: true },
      orderBy: { sku: 'desc' },
    });

    let nextNumber = 1;

    if (existingSkus.length > 0) {
      // Extract numbers from existing SKUs and find the max
      const numbers = existingSkus
        .map((c) => {
          const match = c.sku.match(new RegExp(`^${prefix}-(\\d+)$`));
          return match ? parseInt(match[1], 10) : 0;
        })
        .filter((n) => !isNaN(n));

      if (numbers.length > 0) {
        nextNumber = Math.max(...numbers) + 1;
      }
    }

    // Format with leading zeros (3 digits minimum)
    const formattedNumber = nextNumber.toString().padStart(3, '0');
    return `${prefix}-${formattedNumber}`;
  }

  /**
   * Check if a SKU already exists
   */
  async skuExists(sku: string, tx?: Prisma.TransactionClient): Promise<boolean> {
    const existing = await this.findBySku(sku, tx);
    return existing !== null;
  }
}
