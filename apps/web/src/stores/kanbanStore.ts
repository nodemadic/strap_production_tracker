import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import { enableMapSet } from 'immer';
import * as kanbanService from '../services/api/kanbanService';
import * as userService from '../services/api/userService';
import * as strapService from '../services/api/strapService';
import { useAuthStore } from './authStore';
import { StrapStatus } from '@strap-tracker/shared/types';
import type {
  Strap,
  KanbanFilters,
  StrapMovedEvent,
  StrapUpdatedEvent,
  UserPreferences,
  StrapCreate,
  StrapStepCompletedEvent,
  StrapBlockedEvent,
  StrapUnblockedEvent,
  StrapStepSkippedEvent,
  StrapStepUndoneEvent,
  StrapCompletedEvent,
  StrapQuarantinedEvent,
  KanbanWebSocketEvent,
  QuarantineStrapRequest,
  ScrapReason,
  ScrapStrapRequest,
} from '@strap-tracker/shared/types';
import type { PCB } from '@strap-tracker/shared/types/pcb';

// Enable Map/Set support in Immer
enableMapSet();

interface BoardPreferences {
  columnWidths: Record<number, number>;
  collapsedColumns: number[];
  defaultFilters: KanbanFilters;
  sortOrder: 'priority' | 'duration' | 'uid';
}

interface KanbanState {
  // Data
  straps: Map<string, Strap>;
  columns: Map<number, string[]>; // stepIndex -> strapUids
  activeWorkflowId: string | null;
  filters: KanbanFilters;

  // Board customization
  preferences: BoardPreferences;
  preferencesLoading: boolean;
  preferencesSaving: boolean;

  // Loading states
  isLoading: boolean;
  error: string | null;

  // Actions
  loadKanbanData: (workflowId: string, filters?: KanbanFilters) => Promise<void>;
  moveStrap: (strapUid: string, toStep: number, notes?: string) => Promise<void>;
  createStrap: (data: StrapCreate) => Promise<Strap>;
  handleStrapCreated: (strap: Strap) => void;
  applyRealtimeUpdate: (event: StrapMovedEvent | StrapUpdatedEvent) => void;
  setFilters: (filters: Partial<KanbanFilters>) => void;
  clearFilters: () => void;

  // PCB Assignment actions (Story 4.3)
  updateStrapPCB: (strapUid: string, pcb: PCB) => void;
  handlePCBAssignedEvent: (data: { strapUid: string; pcbSerialNumber: string; userId: string }) => void;

  // Step Execution actions (Story 4.4)
  completeStep: (uid: string, notes?: string) => Promise<void>;
  blockStrap: (uid: string, reason: string) => Promise<void>;
  unblockStrap: (uid: string, notes: string) => Promise<void>;
  skipStep: (uid: string, reason: string) => Promise<void>;
  undoStep: (uid: string, reason: string) => Promise<void>;
  handleStepExecutionEvent: (event: KanbanWebSocketEvent) => void;

  // Strap Completion actions (Story 4.5)
  completeStrapProduction: (uid: string, qualityCheckConfirmed: boolean) => Promise<void>;
  quarantineStrapProduction: (uid: string, reason: QuarantineStrapRequest['reason'], issueDescription: string) => Promise<void>;
  handleCompletionEvent: (event: StrapCompletedEvent | StrapQuarantinedEvent) => void;

  // Scrap and Salvage actions (Story 4.6)
  scrapStrap: (uid: string, reason: ScrapReason, salvagePCB: boolean, salvageComponents: string[], notes?: string) => Promise<void>;
  unscrapStrap: (uid: string, reason: string) => Promise<void>;
  handleScrapEvent: (event: any) => void;
  handleUnscrapEvent: (event: any) => void;

  // Direct Status Change action (Story 4.5.3 Dev Note ISSUE 1)
  changeStrapStatus: (uid: string, newStatus: StrapStatus, reason: string) => Promise<void>;

  // Preferences actions
  loadPreferences: (userId: string) => Promise<void>;
  setColumnWidth: (stepIndex: number, width: number) => void;
  toggleColumnCollapsed: (stepIndex: number) => void;
  setSortOrder: (sortOrder: BoardPreferences['sortOrder']) => void;
  savePreferences: (userId: string) => Promise<void>;
  resetPreferences: () => void;

  reset: () => void;
}

const initialPreferences: BoardPreferences = {
  columnWidths: {},
  collapsedColumns: [],
  defaultFilters: {},
  sortOrder: 'priority',
};

const initialState = {
  straps: new Map<string, Strap>(),
  columns: new Map<number, string[]>(),
  activeWorkflowId: null,
  filters: {},
  preferences: initialPreferences,
  preferencesLoading: false,
  preferencesSaving: false,
  isLoading: false,
  error: null,
};

export const useKanbanStore = create<KanbanState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      ...initialState,

      loadKanbanData: async (workflowId: string, filters?: KanbanFilters) => {
        set(state => {
          state.isLoading = true;
          state.error = null;
        });

        try {
          // Add default status filter to show only active straps (InProgress, Blocked)
          const filtersWithStatus: KanbanFilters = {
            ...filters,
            status: filters?.status || [StrapStatus.InProgress, StrapStatus.Blocked]
          };

          const data = await kanbanService.getKanbanData(workflowId, filtersWithStatus);

          set(state => {
            state.straps.clear();
            state.columns.clear();

            // Populate straps and columns from API data
            data.columns.forEach(column => {
              const strapUids: string[] = [];
              column.straps.forEach(strap => {
                state.straps.set(strap.uid, strap);
                strapUids.push(strap.uid);
              });
              state.columns.set(column.stepIndex, strapUids);
            });

            state.activeWorkflowId = workflowId;
            state.filters = filtersWithStatus;
            state.isLoading = false;
          });
        } catch (error: any) {
          set(state => {
            state.error = error.message || 'Failed to load kanban data';
            state.isLoading = false;
          });
        }
      },

      moveStrap: async (strapUid: string, toStep: number, notes?: string) => {
        const strap = get().straps.get(strapUid);
        if (!strap) {
          console.error(`Strap ${strapUid} not found in store`);
          return;
        }

        const fromStep = strap.currentStepIndex;

        // Optimistic update
        set(state => {
          const strapData = state.straps.get(strapUid);
          if (!strapData) return;

          // Remove from old column
          const fromColumn = state.columns.get(fromStep) || [];
          state.columns.set(
            fromStep,
            fromColumn.filter(uid => uid !== strapUid)
          );

          // Add to new column
          const toColumn = state.columns.get(toStep) || [];
          toColumn.push(strapUid);
          state.columns.set(toStep, toColumn);

          // Update strap data
          strapData.currentStepIndex = toStep;
        });

        try {
          // Call API to move strap
          const response = await kanbanService.moveStrap(strapUid, { toStep, notes });

          // Update strap with server response to ensure all fields are current
          set(state => {
            state.straps.set(strapUid, response.strap);
          });
        } catch (error: any) {
          // Rollback optimistic update on error
          set(state => {
            const strapData = state.straps.get(strapUid);
            if (!strapData) return;

            // Remove from new column
            const toColumn = state.columns.get(toStep) || [];
            state.columns.set(
              toStep,
              toColumn.filter(uid => uid !== strapUid)
            );

            // Restore to old column
            const fromColumn = state.columns.get(fromStep) || [];
            fromColumn.push(strapUid);
            state.columns.set(fromStep, fromColumn);

            // Restore strap data
            strapData.currentStepIndex = fromStep;

            state.error = error.message || 'Failed to move strap';
          });

          throw error;
        }
      },

      createStrap: async (data: StrapCreate) => {
        try {
          // Call API to create strap
          const strap = await strapService.create(data);

          // Add to store after successful creation
          get().handleStrapCreated(strap);

          return strap;
        } catch (error: any) {
          set(state => {
            state.error = error.message || 'Failed to create strap';
          });
          throw error;
        }
      },

      handleStrapCreated: (strap: Strap) => {
        set(state => {
          // Add strap to straps map
          state.straps.set(strap.uid, strap);

          // Add strap to column 0 (first workflow step)
          const column = state.columns.get(0) || [];
          column.push(strap.uid);
          state.columns.set(0, column);

          // Sort column by priority then startedAt
          const sortedUids = column.sort((a, b) => {
            const strapA = state.straps.get(a);
            const strapB = state.straps.get(b);
            if (!strapA || !strapB) return 0;

            // Sort by priority (High > Normal > Low)
            const priorityOrder: Record<string, number> = {
              Urgent: 3,
              High: 2,
              Normal: 1,
              Low: 0,
            };
            const priorityDiff =
              (priorityOrder[strapB.priority] || 0) - (priorityOrder[strapA.priority] || 0);

            if (priorityDiff !== 0) return priorityDiff;

            // Then by startedAt (oldest first)
            return new Date(strapA.startedAt).getTime() - new Date(strapB.startedAt).getTime();
          });

          state.columns.set(0, sortedUids);
        });
      },

      applyRealtimeUpdate: (event: StrapMovedEvent | StrapUpdatedEvent) => {
        if (event.type === 'strap.moved') {
          set(state => {
            const strap = state.straps.get(event.strapUid);
            if (!strap) return;

            // Remove from old column
            const fromColumn = state.columns.get(event.fromStep) || [];
            state.columns.set(
              event.fromStep,
              fromColumn.filter(uid => uid !== event.strapUid)
            );

            // Add to new column
            const toColumn = state.columns.get(event.toStep) || [];
            if (!toColumn.includes(event.strapUid)) {
              toColumn.push(event.strapUid);
              state.columns.set(event.toStep, toColumn);
            }

            // Update strap
            strap.currentStepIndex = event.toStep;
          });
        } else if (event.type === 'strap.updated') {
          set(state => {
            const strap = state.straps.get(event.strapUid);
            if (!strap) return;

            // Apply partial updates
            Object.assign(strap, event.updates);
          });
        }
      },

      setFilters: (newFilters: Partial<KanbanFilters>) => {
        set(state => {
          state.filters = { ...state.filters, ...newFilters };
        });

        // Reload data with new filters
        const { activeWorkflowId, filters } = get();
        if (activeWorkflowId) {
          get().loadKanbanData(activeWorkflowId, filters);
        }
      },

      clearFilters: () => {
        set(state => {
          state.filters = {};
        });

        // Reload data without filters
        const { activeWorkflowId } = get();
        if (activeWorkflowId) {
          get().loadKanbanData(activeWorkflowId);
        }
      },

      loadPreferences: async (userId: string) => {
        set(state => {
          state.preferencesLoading = true;
        });

        try {
          const userPrefs = await userService.getUserPreferences(userId);

          set(state => {
            if (userPrefs.kanbanBoard) {
              state.preferences = {
                columnWidths: userPrefs.kanbanBoard.columnWidths || {},
                collapsedColumns: userPrefs.kanbanBoard.collapsedColumns || [],
                defaultFilters: userPrefs.kanbanBoard.defaultFilters || {},
                sortOrder: userPrefs.kanbanBoard.sortOrder || 'priority',
              };
            }
            state.preferencesLoading = false;
          });
        } catch (error: any) {
          console.error('Failed to load preferences:', error);
          set(state => {
            state.preferencesLoading = false;
          });
        }
      },

      setColumnWidth: (stepIndex: number, width: number) => {
        set(state => {
          state.preferences.columnWidths[stepIndex] = width;
        });
      },

      toggleColumnCollapsed: (stepIndex: number) => {
        set(state => {
          const index = state.preferences.collapsedColumns.indexOf(stepIndex);
          if (index === -1) {
            state.preferences.collapsedColumns.push(stepIndex);
          } else {
            state.preferences.collapsedColumns.splice(index, 1);
          }
        });
      },

      setSortOrder: (sortOrder: BoardPreferences['sortOrder']) => {
        set(state => {
          state.preferences.sortOrder = sortOrder;
        });
      },

      savePreferences: async (userId: string) => {
        const { preferences } = get();

        set(state => {
          state.preferencesSaving = true;
        });

        try {
          const userPrefs: UserPreferences = {
            kanbanBoard: {
              columnWidths: preferences.columnWidths,
              collapsedColumns: preferences.collapsedColumns,
              defaultFilters: preferences.defaultFilters,
              sortOrder: preferences.sortOrder,
            },
          };

          await userService.updateUserPreferences(userId, userPrefs);

          set(state => {
            state.preferencesSaving = false;
          });
        } catch (error: any) {
          console.error('Failed to save preferences:', error);
          set(state => {
            state.error = error.message || 'Failed to save preferences';
            state.preferencesSaving = false;
          });
          throw error;
        }
      },

      resetPreferences: () => {
        set(state => {
          state.preferences = { ...initialPreferences };
        });
      },

      // Story 4.3: PCB Assignment actions
      updateStrapPCB: (strapUid: string, pcb: PCB) => {
        set(state => {
          const strap = state.straps.get(strapUid);
          if (strap) {
            strap.pcbId = pcb.id;
            // Store PCB serial for display without additional lookup
            (strap as any).pcbSerialNumber = pcb.serialNumber;
          }
        });
      },

      handlePCBAssignedEvent: (data: { strapUid: string; pcbSerialNumber: string; userId: string }) => {
        set(state => {
          const strap = state.straps.get(data.strapUid);
          if (strap) {
            // Update strap with PCB serial number for display
            (strap as any).pcbSerialNumber = data.pcbSerialNumber;
          }
        });

        // Note: Show notification if update from other user
        // This would be handled by the component layer
      },

      // Story 4.4: Step Execution actions
      completeStep: async (uid: string, notes?: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        const oldStepIndex = strap.currentStepIndex;
        const oldStatus = strap.status;

        // Optimistic update
        set(state => {
          const strapData = state.straps.get(uid);
          if (!strapData) return;

          // Advance to next step or mark complete
          const newStepIndex = strapData.currentStepIndex + 1;
          strapData.currentStepIndex = newStepIndex;

          // Update stepHistory with completion
          if (Array.isArray(strapData.stepHistory)) {
            const lastEntry = strapData.stepHistory[strapData.stepHistory.length - 1];
            if (lastEntry && lastEntry.stepIndex === oldStepIndex) {
              lastEntry.completedAt = new Date();
              if (notes) lastEntry.notes = notes;
            }
          }

          // Move to next column
          const fromColumn = state.columns.get(oldStepIndex) || [];
          state.columns.set(
            oldStepIndex,
            fromColumn.filter(u => u !== uid)
          );

          const toColumn = state.columns.get(newStepIndex) || [];
          toColumn.push(uid);
          state.columns.set(newStepIndex, toColumn);
        });

        try {
          // Call API to complete step
          const updatedStrap = await strapService.completeStep(uid, notes);

          // Update with server response
          set(state => {
            state.straps.set(uid, updatedStrap);
          });
        } catch (error: any) {
          // Rollback optimistic update on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (!strapData) return;

            // Revert step index and status
            strapData.currentStepIndex = oldStepIndex;
            strapData.status = oldStatus;

            // Revert column changes
            const newColumn = state.columns.get(oldStepIndex + 1) || [];
            state.columns.set(
              oldStepIndex + 1,
              newColumn.filter(u => u !== uid)
            );

            const oldColumn = state.columns.get(oldStepIndex) || [];
            oldColumn.push(uid);
            state.columns.set(oldStepIndex, oldColumn);

            state.error = error.message || 'Failed to complete step';
          });

          throw error;
        }
      },

      blockStrap: async (uid: string, reason: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        const oldStatus = strap.status;

        // Optimistic update
        set(state => {
          const strapData = state.straps.get(uid);
          if (strapData) {
            strapData.status = StrapStatus.Blocked;
          }
        });

        try {
          const updatedStrap = await strapService.blockStrap(uid, reason);

          set(state => {
            state.straps.set(uid, updatedStrap);
          });
        } catch (error: any) {
          // Rollback on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (strapData) {
              strapData.status = oldStatus;
            }
            state.error = error.message || 'Failed to block strap';
          });

          throw error;
        }
      },

      unblockStrap: async (uid: string, notes: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        const oldStatus = strap.status;

        // Optimistic update
        set(state => {
          const strapData = state.straps.get(uid);
          if (strapData) {
            strapData.status = StrapStatus.InProgress;
          }
        });

        try {
          const updatedStrap = await strapService.unblockStrap(uid, notes);

          set(state => {
            state.straps.set(uid, updatedStrap);
          });
        } catch (error: any) {
          // Rollback on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (strapData) {
              strapData.status = oldStatus;
            }
            state.error = error.message || 'Failed to unblock strap';
          });

          throw error;
        }
      },

      skipStep: async (uid: string, reason: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        const oldStepIndex = strap.currentStepIndex;

        // Optimistic update
        set(state => {
          const strapData = state.straps.get(uid);
          if (!strapData) return;

          // Advance to next step
          const newStepIndex = strapData.currentStepIndex + 1;
          strapData.currentStepIndex = newStepIndex;

          // Move to next column
          const fromColumn = state.columns.get(oldStepIndex) || [];
          state.columns.set(
            oldStepIndex,
            fromColumn.filter(u => u !== uid)
          );

          const toColumn = state.columns.get(newStepIndex) || [];
          toColumn.push(uid);
          state.columns.set(newStepIndex, toColumn);
        });

        try {
          const updatedStrap = await strapService.skipStep(uid, reason);

          set(state => {
            state.straps.set(uid, updatedStrap);
          });
        } catch (error: any) {
          // Rollback on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (!strapData) return;

            strapData.currentStepIndex = oldStepIndex;

            // Revert column changes
            const newColumn = state.columns.get(oldStepIndex + 1) || [];
            state.columns.set(
              oldStepIndex + 1,
              newColumn.filter(u => u !== uid)
            );

            const oldColumn = state.columns.get(oldStepIndex) || [];
            oldColumn.push(uid);
            state.columns.set(oldStepIndex, oldColumn);

            state.error = error.message || 'Failed to skip step';
          });

          throw error;
        }
      },

      undoStep: async (uid: string, reason: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        const currentStepIndex = strap.currentStepIndex;
        if (currentStepIndex === 0) {
          console.error('Cannot undo step at beginning of workflow');
          return;
        }

        const previousStepIndex = currentStepIndex - 1;

        // Optimistic update
        set(state => {
          const strapData = state.straps.get(uid);
          if (!strapData) return;

          // Revert to previous step
          strapData.currentStepIndex = previousStepIndex;

          // Move to previous column
          const currentColumn = state.columns.get(currentStepIndex) || [];
          state.columns.set(
            currentStepIndex,
            currentColumn.filter(u => u !== uid)
          );

          const previousColumn = state.columns.get(previousStepIndex) || [];
          previousColumn.push(uid);
          state.columns.set(previousStepIndex, previousColumn);
        });

        try {
          const updatedStrap = await strapService.undoStep(uid, reason);

          set(state => {
            state.straps.set(uid, updatedStrap);
          });
        } catch (error: any) {
          // Rollback on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (!strapData) return;

            strapData.currentStepIndex = currentStepIndex;

            // Revert column changes
            const prevColumn = state.columns.get(previousStepIndex) || [];
            state.columns.set(
              previousStepIndex,
              prevColumn.filter(u => u !== uid)
            );

            const currColumn = state.columns.get(currentStepIndex) || [];
            currColumn.push(uid);
            state.columns.set(currentStepIndex, currColumn);

            state.error = error.message || 'Failed to undo step';
          });

          throw error;
        }
      },

      handleStepExecutionEvent: (event: KanbanWebSocketEvent) => {
        switch (event.type) {
          case 'strap.step.completed': {
            const e = event as StrapStepCompletedEvent;
            set(state => {
              const strap = state.straps.get(e.strapUid);
              if (!strap) return;

              const oldStepIndex = strap.currentStepIndex;
              const newStepIndex = e.stepIndex + 1;

              // Update strap step index
              strap.currentStepIndex = newStepIndex;

              // Update stepHistory if present
              if (Array.isArray(strap.stepHistory)) {
                const entry = strap.stepHistory.find(h => h.stepIndex === e.stepIndex);
                if (entry) {
                  entry.completedAt = new Date(e.timestamp);
                  entry.completedBy = e.completedBy;
                  if (e.notes) entry.notes = e.notes;
                  if (e.duration) (entry as any).duration = e.duration;
                }
              }

              // Move between columns
              const fromColumn = state.columns.get(oldStepIndex) || [];
              state.columns.set(
                oldStepIndex,
                fromColumn.filter(uid => uid !== e.strapUid)
              );

              const toColumn = state.columns.get(newStepIndex) || [];
              if (!toColumn.includes(e.strapUid)) {
                toColumn.push(e.strapUid);
                state.columns.set(newStepIndex, toColumn);
              }
            });
            break;
          }

          case 'strap.blocked': {
            const e = event as StrapBlockedEvent;
            set(state => {
              const strap = state.straps.get(e.strapUid);
              if (strap) {
                strap.status = StrapStatus.Blocked;
              }
            });
            break;
          }

          case 'strap.unblocked': {
            const e = event as StrapUnblockedEvent;
            set(state => {
              const strap = state.straps.get(e.strapUid);
              if (strap) {
                strap.status = StrapStatus.InProgress;
              }
            });
            break;
          }

          case 'strap.step.skipped': {
            const e = event as StrapStepSkippedEvent;
            set(state => {
              const strap = state.straps.get(e.strapUid);
              if (!strap) return;

              const oldStepIndex = strap.currentStepIndex;
              const newStepIndex = e.stepIndex + 1;

              // Update strap step index
              strap.currentStepIndex = newStepIndex;

              // Move between columns
              const fromColumn = state.columns.get(oldStepIndex) || [];
              state.columns.set(
                oldStepIndex,
                fromColumn.filter(uid => uid !== e.strapUid)
              );

              const toColumn = state.columns.get(newStepIndex) || [];
              if (!toColumn.includes(e.strapUid)) {
                toColumn.push(e.strapUid);
                state.columns.set(newStepIndex, toColumn);
              }
            });
            break;
          }

          case 'strap.step.undone': {
            const e = event as StrapStepUndoneEvent;
            set(state => {
              const strap = state.straps.get(e.strapUid);
              if (!strap) return;

              // Update strap step index
              strap.currentStepIndex = e.toStepIndex;

              // Move between columns
              const fromColumn = state.columns.get(e.fromStepIndex) || [];
              state.columns.set(
                e.fromStepIndex,
                fromColumn.filter(uid => uid !== e.strapUid)
              );

              const toColumn = state.columns.get(e.toStepIndex) || [];
              if (!toColumn.includes(e.strapUid)) {
                toColumn.push(e.strapUid);
                state.columns.set(e.toStepIndex, toColumn);
              }
            });
            break;
          }
        }
      },

      // Story 4.5: Strap Completion and Inventory Entry actions
      completeStrapProduction: async (uid: string, qualityCheckConfirmed: boolean) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        const currentStepIndex = strap.currentStepIndex;

        // Optimistic update: Remove from kanban
        set(state => {
          const strapData = state.straps.get(uid);
          if (!strapData) return;

          // Mark as Complete
          strapData.status = StrapStatus.Complete;
          strapData.completedAt = new Date();

          // Remove from current column
          const column = state.columns.get(currentStepIndex) || [];
          state.columns.set(
            currentStepIndex,
            column.filter(u => u !== uid)
          );
        });

        try {
          // Get current user ID for verification
          const userId = useAuthStore.getState().user?.id;
          if (!userId) {
            throw new Error('User not authenticated');
          }

          // Call API to complete strap
          await strapService.completeStrap(uid, qualityCheckConfirmed, userId);
        } catch (error: any) {
          // Rollback optimistic update on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (!strapData) return;

            // Revert status
            strapData.status = StrapStatus.InProgress;
            strapData.completedAt = null;

            // Restore to column
            const column = state.columns.get(currentStepIndex) || [];
            column.push(uid);
            state.columns.set(currentStepIndex, column);

            state.error = error.message || 'Failed to complete strap';
          });

          throw error;
        }
      },

      quarantineStrapProduction: async (uid: string, reason: QuarantineStrapRequest['reason'], issueDescription: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        const currentStepIndex = strap.currentStepIndex;

        // Optimistic update: Remove from kanban
        set(state => {
          const strapData = state.straps.get(uid);
          if (!strapData) return;

          // Mark as Complete (quarantined)
          strapData.status = StrapStatus.Complete;

          // Remove from current column
          const column = state.columns.get(currentStepIndex) || [];
          state.columns.set(
            currentStepIndex,
            column.filter(u => u !== uid)
          );
        });

        try {
          // Call API to quarantine strap
          await strapService.quarantineStrap(uid, reason, issueDescription);
        } catch (error: any) {
          // Rollback optimistic update on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (!strapData) return;

            // Revert status
            strapData.status = StrapStatus.InProgress;

            // Restore to column
            const column = state.columns.get(currentStepIndex) || [];
            column.push(uid);
            state.columns.set(currentStepIndex, column);

            state.error = error.message || 'Failed to quarantine strap';
          });

          throw error;
        }
      },

      handleCompletionEvent: (event: StrapCompletedEvent | StrapQuarantinedEvent) => {
        set(state => {
          const strap = state.straps.get(event.strapUid);
          if (!strap) return;

          // Mark as complete
          strap.status = StrapStatus.Complete;
          strap.completedAt = new Date(event.timestamp);

          // Remove from kanban columns
          const currentColumn = state.columns.get(strap.currentStepIndex) || [];
          state.columns.set(
            strap.currentStepIndex,
            currentColumn.filter(uid => uid !== event.strapUid)
          );

          // Remove from straps map as it's no longer in active production
          state.straps.delete(event.strapUid);
        });
      },

      // Story 4.6: Scrap and Salvage Operations
      scrapStrap: async (uid: string, reason: ScrapReason, salvagePCB: boolean, salvageComponents: string[], notes?: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        const currentStepIndex = strap.currentStepIndex;

        // Optimistic update: Remove from kanban and mark as scrapped
        set(state => {
          const strapData = state.straps.get(uid);
          if (!strapData) return;

          // Mark as Scrapped
          strapData.status = StrapStatus.Scrapped;
          strapData.scrappedAt = new Date();
          strapData.scrapReason = reason;

          // Remove from current column
          const column = state.columns.get(currentStepIndex) || [];
          state.columns.set(
            currentStepIndex,
            column.filter(u => u !== uid)
          );
        });

        try {
          // Call API to scrap strap
          const request: ScrapStrapRequest = {
            reason,
            salvagePCB,
            salvageComponents,
            notes: notes || undefined,
          };
          await strapService.scrap(uid, request);
        } catch (error: any) {
          // Rollback optimistic update on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (!strapData) return;

            // Revert status
            strapData.status = StrapStatus.InProgress;
            strapData.scrappedAt = null;
            strapData.scrapReason = null;

            // Restore to column
            const column = state.columns.get(currentStepIndex) || [];
            column.push(uid);
            state.columns.set(currentStepIndex, column);

            state.error = error.message || 'Failed to scrap strap';
          });

          throw error;
        }
      },

      unscrapStrap: async (uid: string, reason: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        // Store original values for rollback
        const originalStatus = strap.status;
        const originalScrapReason = strap.scrapReason;
        const originalScrappedAt = strap.scrappedAt;
        const currentStepIndex = strap.currentStepIndex;

        // Optimistic update: Restore to kanban
        set(state => {
          const strapData = state.straps.get(uid);
          if (!strapData) return;

          // Restore status
          strapData.status = StrapStatus.InProgress;
          strapData.scrappedAt = null;
          strapData.scrapReason = null;

          // Add back to current column
          const column = state.columns.get(currentStepIndex) || [];
          if (!column.includes(uid)) {
            column.push(uid);
            state.columns.set(currentStepIndex, column);
          }
        });

        try {
          // Call API to unscrap strap
          await strapService.unscrap(uid, { reason });
        } catch (error: any) {
          // Rollback optimistic update on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (!strapData) return;

            // Revert to scrapped state
            strapData.status = originalStatus;
            strapData.scrapReason = originalScrapReason;
            strapData.scrappedAt = originalScrappedAt;

            // Remove from column
            const column = state.columns.get(currentStepIndex) || [];
            state.columns.set(
              currentStepIndex,
              column.filter(u => u !== uid)
            );

            state.error = error.message || 'Failed to unscrap strap';
          });

          throw error;
        }
      },

      handleScrapEvent: (event: any) => {
        set(state => {
          const strap = state.straps.get(event.uid);
          if (!strap) return;

          // Mark as scrapped
          strap.status = StrapStatus.Scrapped;
          strap.scrappedAt = new Date(event.scrappedAt);
          strap.scrapReason = event.scrapReason;

          // Remove from kanban columns
          const currentColumn = state.columns.get(strap.currentStepIndex) || [];
          state.columns.set(
            strap.currentStepIndex,
            currentColumn.filter(uid => uid !== event.uid)
          );
        });
      },

      handleUnscrapEvent: (event: any) => {
        set(state => {
          const strap = state.straps.get(event.uid);
          if (!strap) return;

          // Restore strap
          strap.status = event.restoredStatus || StrapStatus.InProgress;
          strap.scrappedAt = null;
          strap.scrapReason = null;
          strap.currentStepIndex = event.restoredStepIndex;

          // Add back to column
          const column = state.columns.get(event.restoredStepIndex) || [];
          if (!column.includes(event.uid)) {
            column.push(event.uid);
            state.columns.set(event.restoredStepIndex, column);
          }
        });
      },

      // Story 4.5.3 Dev Note ISSUE 1: Direct Status Change
      changeStrapStatus: async (uid: string, newStatus: StrapStatus, reason: string) => {
        const strap = get().straps.get(uid);
        if (!strap) {
          console.error(`Strap ${uid} not found in store`);
          return;
        }

        // Store original status for rollback
        const originalStatus = strap.status;
        const currentStepIndex = strap.currentStepIndex;

        // Optimistic update
        set(state => {
          const strapData = state.straps.get(uid);
          if (!strapData) return;

          strapData.status = newStatus;

          // Check if strap should be removed from view based on filters
          const activeFilters = state.filters;
          if (activeFilters?.status && activeFilters.status.length > 0) {
            // If there's a status filter and the new status doesn't match, remove from columns
            if (!activeFilters.status.includes(newStatus)) {
              const column = state.columns.get(currentStepIndex) || [];
              const updatedColumn = column.filter(id => id !== uid);
              state.columns.set(currentStepIndex, updatedColumn);
            }
          }
        });

        try {
          // Call API to change status
          const updatedStrap = await strapService.changeStatus(uid, newStatus, reason);

          // Update store with server response
          set(state => {
            state.straps.set(uid, updatedStrap);

            // Confirm removal from view if filters don't match
            const activeFilters = state.filters;
            if (activeFilters?.status && activeFilters.status.length > 0) {
              if (!activeFilters.status.includes(newStatus)) {
                // Ensure it's removed from the column
                const column = state.columns.get(currentStepIndex) || [];
                const updatedColumn = column.filter(id => id !== uid);
                state.columns.set(currentStepIndex, updatedColumn);
                console.log(`Removed strap ${uid} from view - status ${newStatus} doesn't match filter ${activeFilters.status.join(', ')}`);
              }
            }
          });

          console.log(`Successfully changed status of strap ${uid} from ${originalStatus} to ${newStatus}`);
        } catch (error) {
          // Rollback on error
          set(state => {
            const strapData = state.straps.get(uid);
            if (!strapData) return;

            strapData.status = originalStatus;

            // Re-add to column if it was removed
            const activeFilters = state.filters;
            if (activeFilters?.status && activeFilters.status.length > 0) {
              if (activeFilters.status.includes(originalStatus) && !activeFilters.status.includes(newStatus)) {
                const column = state.columns.get(currentStepIndex) || [];
                if (!column.includes(uid)) {
                  column.push(uid);
                  state.columns.set(currentStepIndex, column);
                }
              }
            }
          });

          console.error(`Failed to change status for strap ${uid}:`, error);
          throw error;
        }
      },

      reset: () => {
        set(() => ({ ...initialState }));
      },
    }))
  )
);
