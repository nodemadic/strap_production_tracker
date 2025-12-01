/**
 * Strap Controller - Thin Coordinator
 * Re-exports specialized controller functions for backwards compatibility
 *
 * This controller acts as a coordinator, delegating to specialized controllers:
 * - strap-kanban.controller.ts: Kanban operations (get, move)
 * - strap-creation.controller.ts: Creation operations (single, batch)
 * - strap-pcb.controller.ts: PCB assignment operations
 * - strap-scrap.controller.ts: Scrap operations
 * - strap-step.controller.ts: Step operations (complete, block, skip, undo)
 * - strap-completion.controller.ts: Completion and inventory operations
 */

// Kanban Operations
export {
  getKanbanDataHandler,
  moveStrapHandler,
  getStrapComponentsHandler,
  batchQueueStrapsHandler,
} from './strap-kanban.controller';

// Creation Operations
export {
  create,
  createBatchHandler,
} from './strap-creation.controller';

// PCB Assignment Operations
export {
  assignPCBHandler,
  bulkAssignPCBsHandler,
} from './strap-pcb.controller';

// Step Operations
export {
  completeStepHandler,
  blockStrapHandler,
  unblockStrapHandler,
  skipStepHandler,
  undoStepHandler,
  changeStatusHandler,
} from './strap-step.controller';

// Completion Operations
export {
  completeStrap,
  quarantineStrap,
  getFinishedInventory,
} from './strap-completion.controller';

// Scrap Operations
export {
  scrapStrapHandler,
  bulkScrapHandler,
  unscrapStrapHandler,
} from './strap-scrap.controller';
