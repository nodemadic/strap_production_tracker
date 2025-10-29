import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import { enableMapSet } from 'immer';
import * as kanbanService from '../services/api/kanbanService';
import * as userService from '../services/api/userService';
import * as strapService from '../services/api/strapService';
import type {
  Strap,
  KanbanFilters,
  StrapMovedEvent,
  StrapUpdatedEvent,
  UserPreferences,
  StrapCreate,
  PCBAssignmentResponse,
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
          const data = await kanbanService.getKanbanData(workflowId, filters);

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
            state.filters = filters || {};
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
          await kanbanService.moveStrap(strapUid, { toStep, notes });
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

      reset: () => {
        set(() => ({ ...initialState }));
      },
    }))
  )
);
