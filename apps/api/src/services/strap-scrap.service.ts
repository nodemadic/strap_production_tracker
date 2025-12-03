/**
 * Strap Scrap Service
 * Story 4.6: Handles strap scrapping, bulk scrapping, and unscrap operations
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { Strap } from '@strap-tracker/shared/types';
import { formatStrapResponse } from './helpers/strap-formatting.helper';
import {
  broadcastStrapScrapped,
  broadcastBulkScrap,
  broadcastStrapUnscrapped,
} from './helpers/strap-websocket.helper';
import {
  validateStrapNotScrapped,
  validateStrapIsScrapped,
  validateScrapReversalWindow,
  validateBulkOperationLimit,
} from './helpers/strap-validation.helper';
import { determineRestoredStatus } from './helpers/strap-history.helper';
import type { WebSocketBroadcaster } from '../websocket/broadcaster.interface';

/**
 * Story 4.6: Scrap strap with salvage operations
 * AC #1, #2, #3, #4, #5, #7
 */
export async function scrapStrap(
  uid: string,
  reason: string,
  salvagePCB: boolean,
  userId: string,
  broadcaster: WebSocketBroadcaster | null,
  salvageComponentIds?: string[],
  notes?: string,
  tx?: any
): Promise<Strap> {
  try {
    const executeScrap = async (client: any) => {
      // Get strap with lock for update
      const strap = await client.strap.findUnique({
        where: { uid },
        include: {
          pcb: true,
          workflow: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap ${uid} not found`, 404);
      }

      // Validate strap is not already scrapped
      validateStrapNotScrapped(strap);

      const now = new Date();
      const salvageResults: string[] = [];

      // Salvage PCB if requested (AC #2, #3)
      if (salvagePCB && strap.pcbId) {
        const pcb = await client.pCB.findUnique({
          where: { id: strap.pcbId },
        });

        if (pcb && pcb.testStatus !== 'Fail') {
          // Build updated history array
          const currentHistory = (pcb.history as any[]) || [];
          const newHistoryEntry = {
            timestamp: now,
            action: 'Salvaged from scrapped strap',
            strapId: uid,
            userId,
            notes: `Strap scrapped due to: ${reason}`,
          };
          const updatedHistory = [...currentHistory, newHistoryEntry];

          // Update PCB status to Salvaged
          await client.pCB.update({
            where: { id: strap.pcbId },
            data: {
              status: 'Salvaged',
              currentStrapId: null,
              history: updatedHistory,
              updatedAt: now,
              updatedBy: userId,
            },
          });

          salvageResults.push(`PCB ${pcb.serialNumber}`);
          logger.info('PCB salvaged from scrapped strap', { pcbId: strap.pcbId, strapUid: uid });
        }
      }

      // Salvage components if requested (AC #4)
      if (salvageComponentIds && salvageComponentIds.length > 0) {
        const strapComponents = strap.components as any[];

        for (const componentId of salvageComponentIds) {
          const strapComponent = strapComponents.find((c: any) => c.componentId === componentId);

          if (!strapComponent) {
            logger.warn('Component not found in strap', { componentId, strapUid: uid });
            continue;
          }

          // Get component details
          const component = await client.component.findUnique({
            where: { id: componentId },
          });

          if (!component) {
            logger.warn('Component not found in database', { componentId });
            continue;
          }

          // Check if component is salvageable
          const metadata = component.metadata as any;
          const isSalvageable =
            metadata?.isSalvageable === true ||
            metadata?.isReusable === true ||
            ['Enclosure', 'Fiber'].includes(component.category as string);

          if (!isSalvageable) {
            logger.warn('Component is not salvageable', { componentId, category: component.category });
            continue;
          }

          // Increment inventory
          const previousStock = Number(component.currentStock);
          const newStock = previousStock + strapComponent.quantity;

          await client.component.update({
            where: { id: componentId },
            data: {
              currentStock: newStock,
              updatedAt: now,
            },
          });

          // Create inventory adjustment record
          await client.inventoryAdjustment.create({
            data: {
              componentId,
              adjustmentType: 'Increment',
              previousQuantity: previousStock,
              newQuantity: newStock,
              quantityChange: strapComponent.quantity,
              reason: `Salvaged from scrapped strap ${uid}`,
              relatedStrapId: uid,
              performedAt: now,
              performedBy: userId,
            },
          });

          salvageResults.push(`${component.name} (${strapComponent.quantity}x)`);
          logger.info('Component salvaged from scrapped strap', {
            componentId,
            quantity: strapComponent.quantity,
            strapUid: uid,
          });
        }
      }

      // Update strap status to Scrapped (AC #1)
      const updatedStrap = await client.strap.update({
        where: { uid },
        data: {
          status: 'Scrapped',
          scrapReason: reason,
          scrappedAt: now,
          productionNotes: notes
            ? `${strap.productionNotes || ''}\n[SCRAPPED] ${notes}`.trim()
            : strap.productionNotes,
          updatedAt: now,
        },
      });

      logger.info('Strap scrapped successfully', {
        uid,
        reason,
        salvagePCB,
        salvageComponentCount: salvageComponentIds?.length || 0,
        salvageResults,
        userId,
      });

      // Broadcast WebSocket event
      if (broadcaster) {
        broadcastStrapScrapped(
          broadcaster,
          strap.workflowId,
          uid,
          reason,
          now,
          salvagePCB,
          salvageComponentIds || [],
          salvageResults,
          userId
        );
      }

      return formatStrapResponse(updatedStrap);
    };

    // Execute within transaction if not already in one
    if (tx) {
      return await executeScrap(tx);
    } else {
      return await prisma.$transaction(async (txClient) => {
        return await executeScrap(txClient);
      });
    }
  } catch (error) {
    logger.error('Error scrapping strap', { error, uid });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to scrap strap', 500);
  }
}

/**
 * Story 4.6: Bulk scrap operation
 * AC #6
 */
export async function bulkScrapStraps(
  strapUids: string[],
  reason: string,
  salvagePCB: boolean,
  userId: string,
  broadcaster: WebSocketBroadcaster | null,
  notes?: string
): Promise<{
  successful: Array<{ uid: string; scrapReason: string; salvagePCB: boolean }>;
  failed: Array<{ uid: string; reason: string }>;
  totalCount: number;
  successCount: number;
  failureCount: number;
}> {
  try {
    // Validate bulk operation limit
    const maxBulkOps = parseInt(process.env.MAX_BULK_SCRAP_OPERATIONS || '50', 10);
    validateBulkOperationLimit(strapUids.length, maxBulkOps);

    const successful: Array<{ uid: string; scrapReason: string; salvagePCB: boolean }> = [];
    const failed: Array<{ uid: string; reason: string }> = [];

    // Process each strap in a transaction (all or nothing)
    await prisma.$transaction(async (tx) => {
      for (const uid of strapUids) {
        try {
          await scrapStrap(uid, reason, salvagePCB, userId, null, undefined, notes, tx);
          successful.push({ uid, scrapReason: reason, salvagePCB });
        } catch (error: any) {
          // If any strap fails, the transaction will rollback
          failed.push({ uid, reason: error.message || 'Unknown error' });
          throw error; // Rollback entire transaction
        }
      }
    });

    logger.info('Bulk scrap operation completed', {
      totalCount: strapUids.length,
      successCount: successful.length,
      failureCount: failed.length,
      userId,
    });

    // Broadcast WebSocket event for bulk scrap
    if (broadcaster && successful.length > 0) {
      // Get workflow ID from first successful strap
      const firstStrap = await prisma.strap.findUnique({
        where: { uid: successful[0].uid },
        select: { workflowId: true },
      });

      if (firstStrap) {
        broadcastBulkScrap(
          broadcaster,
          firstStrap.workflowId,
          successful,
          strapUids.length,
          successful.length,
          failed.length,
          userId
        );
      }
    }

    return {
      successful,
      failed,
      totalCount: strapUids.length,
      successCount: successful.length,
      failureCount: failed.length,
    };
  } catch (error) {
    logger.error('Error in bulk scrap operation', { error, strapUids });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to bulk scrap straps', 500);
  }
}

/**
 * Story 4.6: Scrap reversal (unscrap)
 * AC #7
 */
export async function unscrapStrap(
  uid: string,
  reason: string,
  userId: string,
  broadcaster: WebSocketBroadcaster | null
): Promise<Strap> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Get strap
      const strap = await tx.strap.findUnique({
        where: { uid },
        include: {
          pcb: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap ${uid} not found`, 404);
      }

      // Validate strap is scrapped
      validateStrapIsScrapped(strap);

      // Check reversal time window
      const reversalWindowHours = parseInt(process.env.SCRAP_REVERSAL_WINDOW_HOURS || '24', 10);
      validateScrapReversalWindow(strap.scrappedAt, reversalWindowHours);

      // Parse step history to determine previous status
      const stepHistory = (strap.stepHistory as any[]) || [];
      const restoredStatus = determineRestoredStatus(stepHistory);
      const now = new Date();

      // Revert strap to previous status
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          status: restoredStatus as any,
          scrapReason: null,
          scrappedAt: null,
          productionNotes: `${strap.productionNotes || ''}\n[UNSCRAP] ${reason}`.trim(),
          updatedAt: now,
        },
      });

      logger.info('Strap unscrapped successfully', {
        uid,
        previousStatus: strap.status,
        restoredStatus,
        reason,
        userId,
      });

      // Broadcast WebSocket event
      if (broadcaster) {
        broadcastStrapUnscrapped(
          broadcaster,
          strap.workflowId,
          uid,
          restoredStatus,
          updatedStrap.currentStepIndex,
          userId
        );
      }

      return formatStrapResponse(updatedStrap);
    });
  } catch (error) {
    logger.error('Error unscrapping strap', { error, uid });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to unscrap strap', 500);
  }
}
