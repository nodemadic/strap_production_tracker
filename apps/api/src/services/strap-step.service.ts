/**
 * Strap Step Service
 * Story 4.4: Handles step operations - complete, block, unblock, skip, undo
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { Strap, Workflow } from '@strap-tracker/shared/types';
import { formatStrapResponse } from './helpers/strap-formatting.helper';
import {
  validateStrapNotBlocked,
  validateUserRole,
  validateNotOnLastStep,
  validateNotOnFirstStep,
  validatePreviousStepCompleted,
  validateUndoTimeWindow,
  validateStrapIsBlocked,
} from './helpers/strap-validation.helper';
import {
  completeCurrentStepHistory,
  addNextStepToHistory,
  addBlockToHistory,
  removeBlockFromHistory,
  markStepAsSkipped,
  undoStepInHistory,
  getPreviousHistoryEntry,
} from './helpers/strap-history.helper';
import { FormulaEvaluationService } from './workflow-validation/formula-evaluation.service';

/**
 * Story 4.4: Complete the current step of a strap
 * AC #1, #2, #3
 */
export async function completeStep(
  uid: string,
  notes: string | undefined,
  consumptionOverrides: Record<string, number> | undefined,
  userId: string
): Promise<Strap> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Get strap with pessimistic locking to prevent race conditions
      const strap = await tx.strap.findUnique({
        where: { uid },
      });

      if (!strap) {
        throw new AppError(`Strap ${uid} not found`, 404);
      }

      // Check if strap is blocked
      validateStrapNotBlocked(strap);

      // Parse workflow to get current step info
      const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
      // Handle both direct steps array and nested {steps: [...]} structure
      const stepsData = workflowSnapshot.steps as any;
      const steps = Array.isArray(stepsData) ? stepsData : (stepsData?.steps || []);
      const currentStep = steps[strap.currentStepIndex];

      if (!currentStep) {
        throw new AppError(`Invalid step state. Current step: ${strap.currentStepIndex}`, 400);
      }

      // Parse and update step history
      const stepHistory = (strap.stepHistory as any[]) || [];

      // Complete current step in history (AC #2)
      const { updatedHistory, duration } = completeCurrentStepHistory(
        stepHistory,
        strap.currentStepIndex,
        userId,
        notes
      );

      // Build context for conditional component evaluation
      // This includes strap properties like size that can be used in condition expressions
      // Note: productLine comes from the workflow, not the strap directly
      const consumptionContext: Record<string, any> = {
        size: strap.size,
        productLine: workflowSnapshot.productLine,
        // Add any additional strap/workflow properties that might be used in conditions
      };

      // Consume resources if required (AC #1)
      if (currentStep.type === 'ResourceConsumption') {
        const inventoryService = await import('./inventory.service');
        await inventoryService.consumeStepResources(
          currentStep,
          strap.uid,
          consumptionOverrides,
          tx,
          userId,
          consumptionContext
        );
      }

      // Deallocate consumed components (Story 4.5.3 ISSUE 3)
      // Get components that should be consumed at this step (includes conditional ones that matched)
      const componentsToConsume = currentStep.requiredComponents
        ?.filter((c: any) => c.consumeOnComplete)
        .map((c: any) => ({ componentId: c.componentId, quantity: c.quantity || 1 })) || [];

      if (componentsToConsume.length > 0) {
        const { deallocateComponents } = await import('./helpers/strap-inventory.helper');
        await deallocateComponents(componentsToConsume, tx);
      }

      // Update strap's components array to track consumed items (required + conditional)
      const strapComponents = (strap.components as any[]) || [];

      // Mark required components as consumed
      for (const req of currentStep.requiredComponents || []) {
        if (req.consumeOnComplete) {
          const component = strapComponents.find((c: any) => c.componentId === req.componentId);
          if (component) {
            component.consumedAt = new Date();
          }
        }
      }

      // Mark conditional components as consumed (add if not present)
      const formulaService = new FormulaEvaluationService();
      for (const cc of (currentStep as any).conditionalComponents || []) {
        if (cc.consumeOnComplete && formulaService.shouldConsumeComponent(cc.condition, consumptionContext)) {
          const component = strapComponents.find((c: any) => c.componentId === cc.componentId);
          if (component) {
            component.consumedAt = new Date();
          } else {
            // Add the conditional component to the strap's components array
            strapComponents.push({
              componentId: cc.componentId,
              quantity: typeof cc.quantity === 'number' ? cc.quantity : 1,
              consumedAt: new Date(),
            });
          }
        }
      }

      // Determine next state
      const isLastStep = strap.currentStepIndex >= steps.length - 1;
      const nextStepIndex = isLastStep ? strap.currentStepIndex : strap.currentStepIndex + 1;
      const newStatus = isLastStep ? 'Complete' : 'InProgress';

      // Add entry for next step if not last
      let finalHistory = updatedHistory;
      if (!isLastStep) {
        finalHistory = addNextStepToHistory(updatedHistory, nextStepIndex);
      }

      // Update strap (include updated components array)
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          currentStepIndex: nextStepIndex,
          status: newStatus,
          stepHistory: finalHistory as any,
          components: strapComponents as any,
          ...(isLastStep ? { completedAt: new Date() } : {}),
          updatedAt: new Date(),
        },
      });

      logger.info(`Step ${strap.currentStepIndex} completed for strap ${uid}`, {
        userId,
        duration,
        isLastStep,
        newStatus,
      });

      // Return formatted strap
      return formatStrapResponse(updatedStrap);
    });
  } catch (error) {
    logger.error('Error completing step:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to complete step', 500);
  }
}

/**
 * Block a strap with a reason
 * AC #4
 */
export async function blockStrap(
  uid: string,
  reason: string,
  userId: string
): Promise<Strap> {
  try {
    // Get strap
    const strap = await prisma.strap.findUnique({
      where: { uid },
    });

    if (!strap) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    // Parse step history to add block event
    const stepHistory = (strap.stepHistory as any[]) || [];
    const updatedHistory = addBlockToHistory(stepHistory, strap.currentStepIndex, reason);

    // Update strap
    const updatedStrap = await prisma.strap.update({
      where: { uid },
      data: {
        status: 'Blocked',
        productionNotes: reason,
        stepHistory: updatedHistory as any,
        updatedAt: new Date(),
      },
    });

    logger.info(`Strap ${uid} blocked by user ${userId}`, { reason });

    // Return formatted strap
    return formatStrapResponse(updatedStrap);
  } catch (error) {
    logger.error('Error blocking strap:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to block strap', 500);
  }
}

/**
 * Unblock a strap
 * AC #4
 */
export async function unblockStrap(
  uid: string,
  notes: string,
  userId: string
): Promise<Strap> {
  try {
    // Get strap
    const strap = await prisma.strap.findUnique({
      where: { uid },
    });

    if (!strap) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    validateStrapIsBlocked(strap);

    // Parse step history to add unblock event
    const stepHistory = (strap.stepHistory as any[]) || [];
    const updatedHistory = removeBlockFromHistory(stepHistory, strap.currentStepIndex, notes);

    // Update strap
    const updatedStrap = await prisma.strap.update({
      where: { uid },
      data: {
        status: 'InProgress',
        productionNotes: (strap.productionNotes ? strap.productionNotes + '\n' : '') + `Unblocked: ${notes}`,
        stepHistory: updatedHistory as any,
        updatedAt: new Date(),
      },
    });

    logger.info(`Strap ${uid} unblocked by user ${userId}`, { notes });

    // Return formatted strap
    return formatStrapResponse(updatedStrap);
  } catch (error) {
    logger.error('Error unblocking strap:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to unblock strap', 500);
  }
}

/**
 * Skip a step with authorization
 * AC #5
 */
export async function skipStep(
  uid: string,
  reason: string,
  userId: string,
  userRole: string
): Promise<Strap> {
  try {
    // Verify user has permission
    validateUserRole(userRole, ['Engineer', 'Admin']);

    // Get strap
    const strap = await prisma.strap.findUnique({
      where: { uid },
    });

    if (!strap) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    // Validate strap is not on last step
    validateNotOnLastStep(strap);

    // Parse and update step history
    const stepHistory = (strap.stepHistory as any[]) || [];

    // Mark current step as skipped
    const updatedHistory = markStepAsSkipped(stepHistory, strap.currentStepIndex, userId, reason);

    // Add entry for next step
    const nextStepIndex = strap.currentStepIndex + 1;
    const finalHistory = addNextStepToHistory(updatedHistory, nextStepIndex);

    // Update strap
    const updatedStrap = await prisma.strap.update({
      where: { uid },
      data: {
        currentStepIndex: nextStepIndex,
        stepHistory: finalHistory as any,
        updatedAt: new Date(),
      },
    });

    logger.info(`Step ${strap.currentStepIndex} skipped for strap ${uid}`, {
      userId,
      userRole,
      reason,
    });

    // Return formatted strap
    return formatStrapResponse(updatedStrap);
  } catch (error) {
    logger.error('Error skipping step:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to skip step', 500);
  }
}

/**
 * Undo a recently completed step
 * AC #6
 */
export async function undoStep(
  uid: string,
  reason: string,
  userId: string
): Promise<Strap> {
  try {
    // Get undo time window from environment
    const undoWindowMinutes = parseInt(process.env.UNDO_TIME_WINDOW_MINUTES || '30', 10);

    return await prisma.$transaction(async (tx) => {
      // Get strap with pessimistic locking
      const strap = await tx.strap.findUnique({
        where: { uid },
      });

      if (!strap) {
        throw new AppError(`Strap ${uid} not found`, 404);
      }

      // Validate undo operation
      validateNotOnFirstStep(strap);

      // Parse step history to check time window
      const stepHistory = (strap.stepHistory as any[]) || [];
      const previousHistoryEntry = getPreviousHistoryEntry(stepHistory, strap.currentStepIndex);
      validatePreviousStepCompleted(stepHistory, strap.currentStepIndex);

      // Check if within time window
      validateUndoTimeWindow(previousHistoryEntry.completedAt, undoWindowMinutes);

      // Parse workflow to get step info
      const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
      // Handle both direct steps array and nested {steps: [...]} structure
      const stepsData = workflowSnapshot.steps as any;
      const steps = Array.isArray(stepsData) ? stepsData : (stepsData?.steps || []);
      const previousStep = steps[strap.currentStepIndex - 1];

      // Revert inventory consumption if previous step consumed resources
      // Note: revertStepConsumption already handles re-allocation (Story 4.5.3 ISSUE 3)
      if (previousStep && previousStep.type === 'ResourceConsumption') {
        const inventoryService = await import('./inventory.service');
        await inventoryService.revertStepConsumption(
          previousStep,
          strap.uid,
          userId,
          tx
        );
        logger.info('Step consumption reverted and components re-allocated', {
          strapUid: uid,
          previousStepIndex: strap.currentStepIndex - 1,
          previousStepId: previousStep.id,
        });
      }

      // Remove current step from history and reopen previous step
      const updatedHistory = undoStepInHistory(stepHistory, strap.currentStepIndex, reason);

      // Update strap
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          currentStepIndex: strap.currentStepIndex - 1,
          status: strap.status === 'Complete' ? 'InProgress' : strap.status,
          stepHistory: updatedHistory as any,
          completedAt: null, // Clear if it was complete
          updatedAt: new Date(),
        },
      });

      logger.info(`Step undone for strap ${uid}`, {
        fromStep: strap.currentStepIndex,
        toStep: strap.currentStepIndex - 1,
        userId,
        reason,
      });

      // Return formatted strap
      return formatStrapResponse(updatedStrap);
    });
  } catch (error) {
    logger.error('Error undoing step:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to undo step', 500);
  }
}
