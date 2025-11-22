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
 */
export async function checkInventoryAvailabilityWithTx(
  components: { componentId: string; quantity: number }[],
  tx: Prisma.TransactionClient
): Promise<{ available: boolean; missing?: { componentId: string; shortfall: number }[] }> {
  const missing: { componentId: string; shortfall: number }[] = [];

  for (const { componentId, quantity } of components) {
    // Use SELECT ... FOR UPDATE to lock the row for this transaction
    // Story 4.5.3 ISSUE 3: Include allocated_quantity in SELECT
    const result = await tx.$queryRaw<{ id: string; current_stock: bigint; allocated_quantity: bigint }[]>`
      SELECT id, current_stock, allocated_quantity
      FROM components
      WHERE id = ${componentId}
      FOR UPDATE
    `;

    const component = result[0];
    if (!component) {
      missing.push({ componentId, shortfall: quantity });
      continue;
    }

    // Calculate available quantity: currentStock - allocatedQuantity
    const currentStock = Number(component.current_stock);
    const allocated = Number(component.allocated_quantity);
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
 */
export async function allocateComponents(
  components: { componentId: string; quantity: number }[],
  tx: Prisma.TransactionClient
): Promise<void> {
  for (const { componentId, quantity } of components) {
    await tx.$executeRaw`
      UPDATE components
      SET allocated_quantity = allocated_quantity + ${quantity}
      WHERE id = ${componentId}
    `;
  }
}

/**
 * Deallocate components (decrement allocatedQuantity)
 * Story 4.5.3 ISSUE 3: Deallocate on component consumption or strap cancellation
 */
export async function deallocateComponents(
  components: { componentId: string; quantity: number }[],
  tx: Prisma.TransactionClient
): Promise<void> {
  for (const { componentId, quantity } of components) {
    await tx.$executeRaw`
      UPDATE components
      SET allocated_quantity = GREATEST(0, allocated_quantity - ${quantity})
      WHERE id = ${componentId}
    `;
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
