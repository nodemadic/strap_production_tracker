import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
  Paper,
  Container,
  Snackbar,
} from '@mui/material';
import { useParams } from 'react-router-dom';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { KanbanColumn } from '../../components/kanban/KanbanColumn';
import { StrapCard } from '../../components/kanban/StrapCard';
import { BoardSettingsMenu } from '../../components/kanban/BoardSettingsMenu';
import { KanbanFilters } from '../../components/kanban/KanbanFilters';
import { PCBAssignmentDialog } from '../../components/production/PCBAssignmentDialog';
import { PCBConflictDialog } from '../../components/production/PCBConflictDialog';
import { useKanbanStore } from '../../stores/kanbanStore';
import { useKanbanWebSocket } from '../../hooks/useKanbanWebSocket';
import { useAuthStore } from '../../stores/authStore';
import type { Workflow, Strap, PCBAssignmentResponse, PCBConflict } from '@shared/types';

interface KanbanBoardProps {
  workflowId?: string;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ workflowId: propWorkflowId }) => {
  const { workflowId: paramWorkflowId } = useParams<{ workflowId: string }>();
  const workflowId = propWorkflowId || paramWorkflowId;

  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [activeStrap, setActiveStrap] = useState<Strap | null>(null);
  const [saveNotification, setSaveNotification] = useState(false);

  // PCB Assignment state
  const [pcbAssignmentOpen, setPCBAssignmentOpen] = useState(false);
  const [pcbConflictOpen, setPCBConflictOpen] = useState(false);
  const [pendingStrapMove, setPendingStrapMove] = useState<{strapUid: string; toStepIndex: number} | null>(null);
  const [pendingConflict, setPendingConflict] = useState<{conflict: PCBConflict; pcbSerialNumber: string} | null>(null);

  // Auth store
  const { user } = useAuthStore();

  // Kanban store
  const {
    straps,
    columns,
    isLoading,
    error,
    preferences,
    loadKanbanData,
    loadPreferences,
    moveStrap,
    setColumnWidth,
    savePreferences,
  } = useKanbanStore();

  // WebSocket for real-time updates
  useKanbanWebSocket(workflowId || null);

  // Configure drag sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 8px movement required to start drag (prevents accidental drags)
      },
    })
  );

  // Load preferences on mount
  useEffect(() => {
    if (user?.id) {
      loadPreferences(user.id);
    }
  }, [user?.id, loadPreferences]);

  // Load kanban data when workflow changes
  useEffect(() => {
    if (!workflowId) {
      return;
    }

    // Load with default filters from preferences if available
    loadKanbanData(workflowId, preferences.defaultFilters);

    // TODO: Fetch actual workflow data to populate workflow state
    // For now, this is a placeholder
  }, [workflowId, loadKanbanData]);

  // Debounced save for column width changes
  useEffect(() => {
    if (!user?.id || Object.keys(preferences.columnWidths).length === 0) {
      return;
    }

    const timeoutId = setTimeout(() => {
      savePreferences(user.id).then(() => {
        setSaveNotification(true);
      });
    }, 300); // 300ms debounce

    return () => clearTimeout(timeoutId);
  }, [preferences.columnWidths, user?.id, savePreferences]);

  const handleColumnWidthChange = (stepIndex: number, width: number) => {
    setColumnWidth(stepIndex, width);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const strap = active.data.current?.strap as Strap;
    setActiveStrap(strap);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveStrap(null);

    if (!over) return;

    const strapUid = active.id as string;
    const toStepIndex = over.data.current?.stepIndex as number;

    if (toStepIndex === undefined) return;

    // Check if the target step is a PCBAssignment step
    const targetColumn = columns[toStepIndex];
    if (targetColumn?.stepType === 'PCBAssignment') {
      // Check if strap already has PCB assigned
      const strap = straps.find(s => s.uid === strapUid);
      if (strap && !strap.pcbId) {
        // Store the pending move and open PCB assignment dialog
        setPendingStrapMove({ strapUid, toStepIndex });
        setPCBAssignmentOpen(true);
        return;
      }
    }

    // Normal move if not PCBAssignment or PCB already assigned
    try {
      await moveStrap(strapUid, toStepIndex);
    } catch (error) {
      console.error('Failed to move strap:', error);
    }
  };

  const handleDragCancel = () => {
    setActiveStrap(null);
  };

  // PCB Assignment handlers
  const handlePCBAssigned = async (response: PCBAssignmentResponse) => {
    setPCBAssignmentOpen(false);

    // Update strap with PCB information
    if (pendingStrapMove) {
      // Move the strap after successful PCB assignment
      await moveStrap(pendingStrapMove.strapUid, pendingStrapMove.toStepIndex);
      setPendingStrapMove(null);
    }
  };

  const handlePCBConflict = (conflict: PCBConflict, pcbSerialNumber: string) => {
    setPCBAssignmentOpen(false);
    setPendingConflict({ conflict, pcbSerialNumber });
    setPCBConflictOpen(true);
  };

  const handleConflictResolved = async () => {
    setPCBConflictOpen(false);
    setPendingConflict(null);

    // After resolving conflict, complete the move
    if (pendingStrapMove) {
      await moveStrap(pendingStrapMove.strapUid, pendingStrapMove.toStepIndex);
      setPendingStrapMove(null);
    }
  };

  const handleDialogClose = () => {
    setPCBAssignmentOpen(false);
    setPCBConflictOpen(false);
    setPendingStrapMove(null);
    setPendingConflict(null);
  };

  if (isLoading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="400px"
      >
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Alert severity="error">{error}</Alert>
      </Container>
    );
  }

  if (!workflow) {
    return (
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Alert severity="info">No workflow found. Please select a workflow.</Alert>
      </Container>
    );
  }

  // Get straps for each column, sorted by preference
  const getColumnStraps = (stepIndex: number): Strap[] => {
    const strapUids = columns.get(stepIndex) || [];
    const columnStraps = strapUids
      .map(uid => straps.get(uid))
      .filter((strap): strap is Strap => strap !== undefined);

    // Apply sorting based on preferences
    return columnStraps.sort((a, b) => {
      switch (preferences.sortOrder) {
        case 'priority': {
          const priorityOrder = { Urgent: 0, High: 1, Normal: 2 };
          return priorityOrder[a.priority] - priorityOrder[b.priority];
        }
        case 'duration': {
          const aDuration = Date.now() - new Date(a.startedAt).getTime();
          const bDuration = Date.now() - new Date(b.startedAt).getTime();
          return bDuration - aDuration; // Longest first
        }
        case 'uid':
          return a.uid.localeCompare(b.uid);
        default:
          return 0;
      }
    });
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <Box
        sx={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.default',
        }}
      >
        {/* Header */}
        <Paper
          elevation={1}
          sx={{
            p: 2,
            borderRadius: 0,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Container maxWidth={false}>
            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Box>
                <Typography variant="h5" component="h1" fontWeight="medium">
                  {workflow.name} - Kanban Board
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {workflow.description}
                </Typography>
              </Box>
              <Box display="flex" gap={1} alignItems="center">
                {user?.id && <BoardSettingsMenu userId={user.id} />}
              </Box>
            </Box>

            {/* Filters */}
            <Box mt={2}>
              <KanbanFilters />
            </Box>
          </Container>
        </Paper>

        {/* Kanban Board - Horizontal Scrolling Container */}
        <Box
          sx={{
            flex: 1,
            overflowX: 'auto',
            overflowY: 'hidden',
            px: 2,
            py: 3,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              gap: 2,
              minHeight: '100%',
              minWidth: 'fit-content',
            }}
          >
            {workflow.steps.map((step, index) => {
              const isCollapsed = preferences.collapsedColumns.includes(index);
              const columnWidth = preferences.columnWidths[index] || 320;

              return (
                <KanbanColumn
                  key={step.id}
                  step={step}
                  stepIndex={index}
                  straps={getColumnStraps(index)}
                  width={columnWidth}
                  onWidthChange={(width) => handleColumnWidthChange(index, width)}
                  productLine={workflow.productLine}
                />
              );
            })}
          </Box>
        </Box>
      </Box>

      {/* Drag Overlay - Shows card being dragged */}
      <DragOverlay>
        {activeStrap && workflow ? (
          <Box sx={{ opacity: 0.8, transform: 'rotate(3deg)' }}>
            <StrapCard
              strap={activeStrap}
              workflowStep={workflow.steps[activeStrap.currentStepIndex]}
              productLine={workflow.productLine}
            />
          </Box>
        ) : null}
      </DragOverlay>

      {/* Save notification */}
      <Snackbar
        open={saveNotification}
        autoHideDuration={2000}
        onClose={() => setSaveNotification(false)}
        message="Board preferences saved"
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      />

      {/* PCB Assignment Dialog */}
      {pendingStrapMove && (
        <PCBAssignmentDialog
          open={pcbAssignmentOpen}
          strapUid={pendingStrapMove.strapUid}
          strapComponents={
            straps.find(s => s.uid === pendingStrapMove.strapUid)?.components || []
          }
          onClose={handleDialogClose}
          onAssigned={handlePCBAssigned}
          onConflict={handlePCBConflict}
        />
      )}

      {/* PCB Conflict Resolution Dialog */}
      {pendingConflict && pendingStrapMove && (
        <PCBConflictDialog
          open={pcbConflictOpen}
          conflict={pendingConflict.conflict}
          pcbSerialNumber={pendingConflict.pcbSerialNumber}
          newStrapUid={pendingStrapMove.strapUid}
          onClose={handleDialogClose}
          onResolved={handleConflictResolved}
        />
      )}
    </DndContext>
  );
};

export default KanbanBoard;
