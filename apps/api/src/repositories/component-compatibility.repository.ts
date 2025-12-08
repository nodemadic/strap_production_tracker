import { PrismaClient, ComponentCompatibility, Component, ComponentCategory, Prisma } from '@prisma/client';
import { BaseRepository } from './base.repository';

export interface CreateCompatibilityRuleData {
  componentAId: string;
  componentBId: string;
  isCompatible: boolean;
  notes?: string;
  effectiveDate?: Date;
  expiryDate?: Date;
  createdBy?: string;
}

export interface MatrixQueryOptions {
  category?: ComponentCategory;
  includeInactive?: boolean;
}

/**
 * Repository for ComponentCompatibility data access
 * Story 2.4: Component Compatibility Matrix
 */
export class ComponentCompatibilityRepository extends BaseRepository<ComponentCompatibility> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'componentCompatibility' as any);
  }

  /**
   * Find compatibility rule between two specific components
   * Checks both directions (A→B and B→A) since compatibility is bidirectional
   */
  async findByComponents(
    componentAId: string,
    componentBId: string,
    tx?: Prisma.TransactionClient
  ): Promise<ComponentCompatibility | null> {
    const client = (tx || this.prisma) as PrismaClient;

    // Check both directions since compatibility is bidirectional
    const rule = await client.componentCompatibility.findFirst({
      where: {
        OR: [
          { componentAId, componentBId },
          { componentAId: componentBId, componentBId: componentAId },
        ],
      },
      include: {
        componentA: true,
        componentB: true,
        // Note: creator relation removed - createdBy now stores username string
      },
    });

    return rule;
  }

  /**
   * Find all compatibility rules for a specific component
   * Returns rules where the component is either componentA or componentB
   */
  async findByComponent(
    componentId: string,
    tx?: Prisma.TransactionClient
  ): Promise<ComponentCompatibility[]> {
    const client = (tx || this.prisma) as PrismaClient;

    return client.componentCompatibility.findMany({
      where: {
        OR: [
          { componentAId: componentId },
          { componentBId: componentId },
        ],
      },
      include: {
        componentA: true,
        componentB: true,
        // Note: creator relation removed - createdBy now stores username string
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Find all compatibility rules with optional filtering
   */
  async findAll(
    filters?: {
      componentId?: string;
      category?: ComponentCategory;
      isCompatible?: boolean;
      includeExpired?: boolean;
    },
    tx?: Prisma.TransactionClient
  ): Promise<ComponentCompatibility[]> {
    const client = (tx || this.prisma) as PrismaClient;

    const where: Prisma.ComponentCompatibilityWhereInput = {};
    const andConditions: Prisma.ComponentCompatibilityWhereInput[] = [];

    // Filter by component
    if (filters?.componentId) {
      andConditions.push({
        OR: [
          { componentAId: filters.componentId },
          { componentBId: filters.componentId },
        ],
      });
    }

    // Filter by compatibility status
    if (filters?.isCompatible !== undefined) {
      where.isCompatible = filters.isCompatible;
    }

    // Filter out expired rules unless specifically included
    if (!filters?.includeExpired) {
      andConditions.push({
        OR: [
          { expiryDate: null },
          { expiryDate: { gt: new Date() } },
        ],
      });
    }

    // Add category filter to where clause if specified
    if (filters?.category) {
      andConditions.push({
        OR: [
          { componentA: { category: filters.category } },
          { componentB: { category: filters.category } },
        ],
      });
    }

    // Combine all conditions
    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    return client.componentCompatibility.findMany({
      where,
      include: {
        componentA: true,
        componentB: true,
        // Note: creator relation removed - createdBy now stores username string
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Bulk create multiple compatibility rules
   * Used for category-based bulk creation (AC #3)
   */
  async bulkCreate(
    rules: CreateCompatibilityRuleData[],
    tx?: Prisma.TransactionClient
  ): Promise<ComponentCompatibility[]> {
    const client = (tx || this.prisma) as PrismaClient;

    // Create all rules in a single transaction
    const createdRules = await Promise.all(
      rules.map((rule) =>
        client.componentCompatibility.create({
          data: rule,
          include: {
            componentA: true,
            componentB: true,
            // Note: creator relation removed - createdBy now stores username string
          },
        })
      )
    );

    return createdRules;
  }

  /**
   * Check if two components are compatible (AC #4, #6)
   * Respects effective dates and expiry dates
   * @param checkDate - Date to check compatibility at (defaults to now)
   */
  async areCompatible(
    componentAId: string,
    componentBId: string,
    checkDate: Date = new Date(),
    tx?: Prisma.TransactionClient
  ): Promise<boolean> {
    const client = (tx || this.prisma) as PrismaClient;

    // Find rule in either direction
    const rule = await client.componentCompatibility.findFirst({
      where: {
        OR: [
          { componentAId, componentBId },
          { componentAId: componentBId, componentBId: componentAId },
        ],
      },
    });

    // If no rule exists, default to incompatible (AC #2: fail-safe)
    if (!rule) {
      return false;
    }

    // Check if rule is currently effective
    const isEffective = !rule.effectiveDate || rule.effectiveDate <= checkDate;
    const isNotExpired = !rule.expiryDate || rule.expiryDate > checkDate;

    // Rule must be effective, not expired, AND marked as compatible
    return isEffective && isNotExpired && rule.isCompatible;
  }

  /**
   * Get matrix data for UI rendering (AC #5)
   * Returns all components and relevant compatibility rules
   * Optimized for frontend matrix grid display
   */
  async getMatrix(
    options: MatrixQueryOptions = {},
    tx?: Prisma.TransactionClient
  ): Promise<{ components: Component[]; rules: ComponentCompatibility[] }> {
    const client = (tx || this.prisma) as PrismaClient;

    // Build component filter
    const componentWhere: Prisma.ComponentWhereInput = {};

    if (!options.includeInactive) {
      componentWhere.isActive = true;
    }

    if (options.category) {
      componentWhere.category = options.category;
    }

    // Fetch components and rules in parallel
    const [components, rules] = await Promise.all([
      client.component.findMany({
        where: componentWhere,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
      client.componentCompatibility.findMany({
        where: {
          // Only include rules where both components match the filter
          componentA: componentWhere,
          componentB: componentWhere,
        },
        include: {
          componentA: true,
          componentB: true,
        },
      }),
    ]);

    return { components, rules };
  }

  /**
   * Check compatibility for multiple component pairs
   * Used for bulk compatibility checking
   */
  async checkMultiplePairs(
    pairs: Array<{ componentAId: string; componentBId: string }>,
    checkDate: Date = new Date(),
    tx?: Prisma.TransactionClient
  ): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();

    // Check each pair
    for (const pair of pairs) {
      const isCompatible = await this.areCompatible(
        pair.componentAId,
        pair.componentBId,
        checkDate,
        tx
      );

      // Create unique key for the pair (normalized to avoid duplicate keys)
      const key = [pair.componentAId, pair.componentBId].sort().join('|');
      results.set(key, isCompatible);
    }

    return results;
  }

  /**
   * Delete compatibility rule (hard delete)
   */
  async deleteRule(
    id: string,
    tx?: Prisma.TransactionClient
  ): Promise<ComponentCompatibility> {
    const client = (tx || this.prisma) as PrismaClient;

    return client.componentCompatibility.delete({
      where: { id },
    });
  }

  /**
   * Update compatibility rule
   */
  async updateRule(
    id: string,
    data: Partial<CreateCompatibilityRuleData>,
    tx?: Prisma.TransactionClient
  ): Promise<ComponentCompatibility> {
    const client = (tx || this.prisma) as PrismaClient;

    return client.componentCompatibility.update({
      where: { id },
      data,
      include: {
        componentA: true,
        componentB: true,
        // Note: creator relation removed - createdBy now stores username string
      },
    });
  }
}
