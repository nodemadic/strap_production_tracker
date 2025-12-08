/**
 * Strap Inventory Helper
 * Handles inventory availability checks for strap creation
 */

import { prisma } from '../../utils/prisma';
import { Prisma } from '@prisma/client';

/**
 * Check if components are available in inventory
 * Story 4.2 - AC #5
 * Updated Story 4.5.3 ISSUE 3: Account for allocated quantities
 */
export async function checkInventoryAvailability(
  components: { componentId: string; quantity: number }[]
): Promise<{ available: boolean; missing?: { componentId: string; shortfall: number }[] }> {
  const missing: { componentId: string; shortfall: number }[] = [];

  for (const { componentId, quantity } of components) {
    const component = await prisma.component.findUnique({
      where: { id: componentId },
      select: {
        currentStock: true,
        allocatedQuantity: true  // Story 4.5.3 ISSUE 3: Include allocated quantity
      },
    });

    if (!component) {
      missing.push({ componentId, shortfall: quantity });
      continue;
    }

    // Calculate available quantity: currentStock - allocatedQuantity
    const currentStock = Number(component.currentStock);
    const allocated = Number(component.allocatedQuantity);
    const available = currentStock - allocated;

    if (available < quantity) {
      missing.push({ componentId, shortfall: quantity - available });
    }
  }

  return {
    available: missing.length === 0,
    missing: missing.length > 0 ? missing : undefined,
  };
}

/**
 * Check inventory availability within a transaction with locking
 * Story 4.2 - AC #5 (RISK-002 fix)
 * Updated Story 4.5.3 ISSUE 3: Account for allocated quantities
 * Story 6.6.2: Updated for SQLite compatibility (no SELECT FOR UPDATE)
 */
export async function checkInventoryAvailabilityWithTx(
  components: { componentId: string; quantity: number }[],
  tx: Prisma.TransactionClient
): Promise<{ available: boolean; missing?: { componentId: string; shortfall: number }[] }> {
  const missing: { componentId: string; shortfall: number }[] = [];

  for (const { componentId, quantity } of components) {
    // SQLite uses database-level locking within transactions
    // Prisma transaction provides isolation guarantees
    const component = await (tx as any).component.findUnique({
      where: { id: componentId },
      select: { id: true, currentStock: true, allocatedQuantity: true },
    });

    if (!component) {
      missing.push({ componentId, shortfall: quantity });
      continue;
    }

    // Calculate available quantity: currentStock - allocatedQuantity
    const currentStock = Number(component.currentStock);
    const allocated = Number(component.allocatedQuantity);
    const available = currentStock - allocated;

    if (available < quantity) {
      missing.push({ componentId, shortfall: quantity - available });
    }
  }

  return {
    available: missing.length === 0,
    missing: missing.length > 0 ? missing : undefined,
  };
}

/**
 * Allocate components (increment allocatedQuantity)
 * Story 4.5.3 ISSUE 3: Pre-allocate on strap creation
 * Story 6.6.2: Updated for SQLite compatibility using Prisma query
 */
export async function allocateComponents(
  components: { componentId: string; quantity: number }[],
  tx: Prisma.TransactionClient
): Promise<void> {
  for (const { componentId, quantity } of components) {
    const component = await (tx as any).component.findUnique({
      where: { id: componentId },
      select: { allocatedQuantity: true },
    });

    if (component) {
      await (tx as any).component.update({
        where: { id: componentId },
        data: {
          allocatedQuantity: Number(component.allocatedQuantity) + quantity,
        },
      });
    }
  }
}

/**
 * Deallocate components (decrement allocatedQuantity)
 * Story 4.5.3 ISSUE 3: Deallocate on component consumption or strap cancellation
 * Story 6.6.2: Updated for SQLite compatibility using Prisma query
 */
export async function deallocateComponents(
  components: { componentId: string; quantity: number }[],
  tx: Prisma.TransactionClient
): Promise<void> {
  for (const { componentId, quantity } of components) {
    const component = await (tx as any).component.findUnique({
      where: { id: componentId },
      select: { allocatedQuantity: true },
    });

    if (component) {
      const newAllocated = Math.max(0, Number(component.allocatedQuantity) - quantity);
      await (tx as any).component.update({
        where: { id: componentId },
        data: {
          allocatedQuantity: newAllocated,
        },
      });
    }
  }
}

/**
 * Format missing component names for error messages
 */
export async function formatMissingComponents(
  missing: { componentId: string; shortfall: number }[],
  tx?: Prisma.TransactionClient
): Promise<string> {
  const client = tx || prisma;

  const componentNames = await Promise.all(
    missing.map(async (m: { componentId: string; shortfall: number }) => {
      const comp = await client.component.findUnique({
        where: { id: m.componentId },
        select: { name: true },
      });
      return comp?.name || m.componentId;
    })
  );

  return componentNames.join(', ');
}
