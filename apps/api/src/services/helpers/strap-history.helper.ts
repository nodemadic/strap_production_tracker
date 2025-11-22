/**
 * Strap History Helper
 * Handles step history manipulation for straps
 */

/**
 * Complete the current step in history
 */
export function completeCurrentStepHistory(
  stepHistory: any[],
  currentStepIndex: number,
  userId: string,
  notes?: string
): { updatedHistory: any[]; duration?: number } {
  const currentHistoryEntry = stepHistory.find(
    (h: any) => h.stepIndex === currentStepIndex && !h.completedAt
  );

  let duration: number | undefined;

  if (currentHistoryEntry) {
    const startTime = new Date(currentHistoryEntry.startedAt).getTime();
    const endTime = Date.now();
    duration = endTime - startTime;

    currentHistoryEntry.completedAt = new Date();
    currentHistoryEntry.completedBy = userId;
    currentHistoryEntry.duration = duration;
    if (notes) {
      currentHistoryEntry.notes = notes;
    }
  }

  return { updatedHistory: stepHistory, duration };
}

/**
 * Add a new step to history
 */
export function addNextStepToHistory(
  stepHistory: any[],
  nextStepIndex: number
): any[] {
  stepHistory.push({
    stepIndex: nextStepIndex,
    startedAt: new Date(),
    completedAt: null,
    completedBy: null,
    notes: null,
  });

  return stepHistory;
}

/**
 * Add block reason to current step history
 */
export function addBlockToHistory(
  stepHistory: any[],
  currentStepIndex: number,
  reason: string
): any[] {
  const currentHistoryEntry = stepHistory.find(
    (h: any) => h.stepIndex === currentStepIndex && !h.completedAt
  );

  if (currentHistoryEntry) {
    currentHistoryEntry.blockReason = reason;
  }

  return stepHistory;
}

/**
 * Remove block reason from current step history
 */
export function removeBlockFromHistory(
  stepHistory: any[],
  currentStepIndex: number,
  unblockNotes: string
): any[] {
  const currentHistoryEntry = stepHistory.find(
    (h: any) => h.stepIndex === currentStepIndex && !h.completedAt
  );

  if (currentHistoryEntry && currentHistoryEntry.blockReason) {
    delete currentHistoryEntry.blockReason;
    currentHistoryEntry.notes = (currentHistoryEntry.notes ? currentHistoryEntry.notes + '\n' : '') + `Unblocked: ${unblockNotes}`;
  }

  return stepHistory;
}

/**
 * Mark current step as skipped in history
 */
export function markStepAsSkipped(
  stepHistory: any[],
  currentStepIndex: number,
  userId: string,
  reason: string
): any[] {
  const currentHistoryEntry = stepHistory.find(
    (h: any) => h.stepIndex === currentStepIndex && !h.completedAt
  );

  if (currentHistoryEntry) {
    currentHistoryEntry.completedAt = new Date();
    currentHistoryEntry.completedBy = userId;
    currentHistoryEntry.skipped = true;
    currentHistoryEntry.notes = `Skipped: ${reason}`;
  }

  return stepHistory;
}

/**
 * Remove current step and reopen previous step for undo operation
 */
export function undoStepInHistory(
  stepHistory: any[],
  currentStepIndex: number,
  reason: string
): any[] {
  // Remove current step from history
  const updatedHistory = stepHistory.filter((h: any) =>
    !(h.stepIndex === currentStepIndex && !h.completedAt)
  );

  // Reopen previous step
  const previousEntry = updatedHistory.find(
    (h: any) => h.stepIndex === currentStepIndex - 1
  );

  if (previousEntry) {
    previousEntry.completedAt = null;
    previousEntry.completedBy = null;
    previousEntry.notes = (previousEntry.notes ? previousEntry.notes + '\n' : '') + `Undone: ${reason}`;
  }

  return updatedHistory;
}

/**
 * Get the last completed step from history
 */
export function getLastCompletedStep(stepHistory: any[]): any | null {
  const completedSteps = stepHistory
    .filter((h: any) => h.completedAt)
    .sort((a: any, b: any) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

  return completedSteps[0] || null;
}

/**
 * Determine restored status after unscrap based on step history
 */
export function determineRestoredStatus(stepHistory: any[]): string {
  const lastCompletedStep = getLastCompletedStep(stepHistory);
  return lastCompletedStep ? 'InProgress' : 'Queued';
}

/**
 * Get current history entry for a step
 */
export function getCurrentHistoryEntry(
  stepHistory: any[],
  stepIndex: number
): any | null {
  return stepHistory.find(
    (h: any) => h.stepIndex === stepIndex && !h.completedAt
  ) || null;
}

/**
 * Get previous history entry for undo validation
 */
export function getPreviousHistoryEntry(
  stepHistory: any[],
  currentStepIndex: number
): any | null {
  return stepHistory.find(
    (h: any) => h.stepIndex === currentStepIndex - 1
  ) || null;
}
