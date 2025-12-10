/**
 * Strap Formatting Helper
 * Provides consistent formatting for Strap objects from Prisma models
 */

import { Strap, Workflow, StrapComponent, StrapPriority } from '@strap-tracker/shared/types';

/**
 * Format a Prisma strap object to the shared Strap type
 * This consolidates the repetitive formatting logic used throughout strap.service.ts
 */
export function formatStrapResponse(strap: any): Strap {
  return {
    uid: strap.uid,
    workflowId: strap.workflowId,
    workflowVersion: strap.workflowVersion,
    workflowSnapshot: strap.workflowSnapshot as unknown as Workflow,
    currentStepIndex: strap.currentStepIndex,
    status: strap.status as any,
    priority: strap.priority as StrapPriority,
    components: (strap.components || []) as unknown as StrapComponent[],
    pcbId: strap.pcbId,
    orderId: strap.orderId,
    productionNotes: strap.productionNotes,
    assignedTo: strap.assignedTo,
    stepHistory: (strap.stepHistory || []) as any,
    scrapReason: strap.scrapReason,
    size: strap.size as any, // Story 4.5.3: Prototype size
    isAllocated: strap.isAllocated ?? false, // Denormalized allocation flag
    isSignedOut: strap.isSignedOut ?? false, // Denormalized sign-out flag
    startedAt: strap.startedAt!,
    completedAt: strap.completedAt,
    scrappedAt: strap.scrappedAt,
    createdBy: strap.createdBy,
    createdAt: strap.createdAt,
    updatedAt: strap.updatedAt,
  };
}

/**
 * Format multiple Prisma strap objects to the shared Strap type
 */
export function formatStrapsResponse(straps: any[]): Strap[] {
  return straps.map(formatStrapResponse);
}

/**
 * Format a strap for kanban display (includes PCB serial number if available)
 */
export function formatStrapForKanban(strap: any): Strap {
  return {
    ...formatStrapResponse(strap),
    // Include PCB serial number for display if PCB is assigned
    ...(strap.pcb && { pcbSerialNumber: strap.pcb.serialNumber }),
  } as Strap;
}
