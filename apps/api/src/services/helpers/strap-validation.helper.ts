/**
 * Strap Validation Helper
 * Provides validation functions for strap operations
 */

import { AppError } from '../../utils/errors';
import { Workflow } from '@strap-tracker/shared/types';

/**
 * Validate that a strap is not blocked
 */
export function validateStrapNotBlocked(strap: any): void {
  if (strap.status === 'Blocked') {
    throw new AppError(
      `Cannot complete step: Strap is currently blocked. Reason: ${strap.productionNotes || 'Unknown'}`,
      409
    );
  }
}

/**
 * Validate that a strap is not scrapped
 */
export function validateStrapNotScrapped(strap: any): void {
  if (strap.status === 'Scrapped') {
    throw new AppError(`Strap ${strap.uid} is already scrapped`, 409);
  }
}

/**
 * Validate that a strap is scrapped
 */
export function validateStrapIsScrapped(strap: any): void {
  if (strap.status !== 'Scrapped') {
    throw new AppError(
      `Strap ${strap.uid} is not scrapped. Current status: ${strap.status}`,
      400
    );
  }
}

/**
 * Validate that a strap is not completed
 */
export function validateStrapNotCompleted(strap: any): void {
  if (strap.status === 'Complete') {
    throw new AppError(`Strap ${strap.uid} is already completed`, 409, 'STRAP_ALREADY_COMPLETE');
  }
}

/**
 * Validate step index is within workflow bounds
 */
export function validateStepIndex(stepIndex: number, workflow: Workflow): void {
  // Handle both direct steps array and nested {steps: [...]} structure
  const stepsData = workflow.steps as any;
  const steps = Array.isArray(stepsData) ? stepsData : (stepsData?.steps || []);
  if (stepIndex < 0 || stepIndex >= steps.length) {
    throw new AppError(
      `Invalid step index. Must be between 0 and ${steps.length - 1}`,
      400
    );
  }
}

/**
 * Validate strap is on final workflow step
 */
export function validateOnFinalStep(strap: any): void {
  const workflowSnapshot = strap.workflowSnapshot as any;
  // Handle both direct steps array and nested {steps: [...]} structure
  const stepsData = workflowSnapshot?.steps;
  const steps = Array.isArray(stepsData) ? stepsData : (stepsData?.steps || []);
  const finalStepIndex = steps.length - 1;

  if (strap.currentStepIndex !== finalStepIndex) {
    throw new AppError(
      `Cannot complete strap: Not on final workflow step. Current step: ${strap.currentStepIndex}, Final step: ${finalStepIndex}`,
      400,
      'NOT_ON_FINAL_STEP'
    );
  }
}

/**
 * Validate strap is not on last step (for skip operation)
 */
export function validateNotOnLastStep(strap: any): void {
  const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
  // Handle both direct steps array and nested {steps: [...]} structure
  const stepsData = workflowSnapshot.steps as any;
  const steps = Array.isArray(stepsData) ? stepsData : (stepsData?.steps || []);
  const isLastStep = strap.currentStepIndex >= steps.length - 1;

  if (isLastStep) {
    throw new AppError('Cannot skip the last step', 400);
  }
}

/**
 * Validate strap is not on first step (for undo operation)
 */
export function validateNotOnFirstStep(strap: any): void {
  if (strap.currentStepIndex === 0) {
    throw new AppError('Cannot undo: Already at the first step', 400);
  }
}

/**
 * Validate user has required role
 */
export function validateUserRole(userRole: string, requiredRoles: string[]): void {
  if (!requiredRoles.includes(userRole)) {
    throw new AppError(
      `Operation requires one of the following roles: ${requiredRoles.join(', ')}`,
      403
    );
  }
}

/**
 * Validate time window for scrap reversal
 */
export function validateScrapReversalWindow(scrappedAt: Date | null, windowHours: number): void {
  if (!scrappedAt) {
    throw new AppError('Scrap timestamp not found', 500);
  }

  const now = new Date();
  const hoursSinceScrapped = (now.getTime() - scrappedAt.getTime()) / (1000 * 60 * 60);

  if (hoursSinceScrapped > windowHours) {
    throw new AppError(
      `Scrap reversal window of ${windowHours} hours has elapsed`,
      422
    );
  }
}

/**
 * Validate time window for undo operation
 */
export function validateUndoTimeWindow(
  completedAt: Date,
  windowMinutes: number
): void {
  const completedTime = new Date(completedAt).getTime();
  const currentTime = Date.now();
  const elapsedMinutes = (currentTime - completedTime) / (1000 * 60);

  if (elapsedMinutes > windowMinutes) {
    throw new AppError(
      `Cannot undo step: Time window expired. Undo must be performed within ${windowMinutes} minutes of step completion`,
      422
    );
  }
}

/**
 * Validate previous step exists and is completed (for undo operation)
 */
export function validatePreviousStepCompleted(
  stepHistory: any[],
  currentStepIndex: number
): void {
  const previousHistoryEntry = stepHistory.find(
    (h: any) => h.stepIndex === currentStepIndex - 1
  );

  if (!previousHistoryEntry || !previousHistoryEntry.completedAt) {
    throw new AppError('Cannot undo: Previous step not found or not completed', 400);
  }
}

/**
 * Validate bulk operation limit
 */
export function validateBulkOperationLimit(count: number, maxLimit: number): void {
  if (count > maxLimit) {
    throw new AppError(`Bulk operation limited to ${maxLimit} items per operation`, 400);
  }
}

/**
 * Validate workflow exists and is active
 */
export function validateWorkflowActive(workflow: any): void {
  if (!workflow) {
    throw new AppError('Workflow not found', 404);
  }

  if (!workflow.isActive) {
    throw new AppError('Workflow is not active', 400);
  }
}

/**
 * Validate quality check confirmation
 */
export function validateQualityCheck(confirmed: boolean): void {
  if (!confirmed) {
    throw new AppError(
      'Quality check confirmation is required to complete strap',
      400,
      'QUALITY_CHECK_REQUIRED'
    );
  }
}

/**
 * Validate strap is blocked before unblocking
 */
export function validateStrapIsBlocked(strap: any): void {
  if (strap.status !== 'Blocked') {
    throw new AppError(`Strap is not blocked. Current status: ${strap.status}`, 400);
  }
}
