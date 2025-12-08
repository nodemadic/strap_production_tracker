import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  CircularProgress,
  Alert,
  Paper,
  Container,
  Snackbar,
  Button,
} from '@mui/material';
import { Add as AddIcon, PlaylistAdd as QueueIcon } from '@mui/icons-material';
import { useParams } from 'react-router-dom';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { ModalAwarePointerSensor } from '../../utils/customDndSensors';
import { KanbanColumn } from '../../components/kanban/KanbanColumn';
import { StrapCard } from '../../components/kanban/StrapCard';
import { BoardSettingsMenu } from '../../components/kanban/BoardSettingsMenu';
import { KanbanFilters } from '../../components/kanban/KanbanFilters';
import { PCBAssignmentDialog } from '../../components/production/PCBAssignmentDialog';
import { PCBConflictDialog } from '../../components/production/PCBConflictDialog';
import { ManualStrapEntryDialog } from '../../components/production/ManualStrapEntryDialog';
import { BatchStrapCreateDialog } from '../../components/production/BatchStrapCreateDialog';
import { AddToMeetOrdersDialog } from '../../components/kanban/AddToMeetOrdersDialog';
import QualityCheckDialog from '../../components/kanban/QualityCheckDialog';
import QuarantineDialog from '../../components/kanban/QuarantineDialog';
import { useKanbanStore } from '../../stores/kanbanStore';
import { useKanbanWebSocket } from '../../hooks/useKanbanWebSocket';
import { useAuthStore } from '../../stores/authStore';
import { workflowService } from '../../services/api/workflowService';
import type { Workflow, Strap, PCBConflict, WorkflowStep, StepType } from '@shared/types';
import { StrapStatus } from '@strap-tracker/shared/types';

interface KanbanBoardProps {
  workflowId?: string;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ workflowId: propWorkflowId }) => {
  const { workflowId: paramWorkflowId } = useParams<{ workflowId: string }>();
  const workflowId = propWorkflowId || paramWorkflowId;

  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [activeStrap, setActiveStrap] = useState<Strap | null>(null);
  const [saveNotification, setSaveNotification] = useState(false);

  // Manual entry state (Story 4.5.3)
  const [manualEntryOpen, setManualEntryOpen] = useState(false);

  // Batch creation state (Story 4.2)
  const [batchDialogOpen, setBatchDialogOpen] = useState(false);

  // Add to Meet Orders state (Story 5.6 AC #9)
  const [addToMeetOrdersOpen, setAddToMeetOrdersOpen] = useState(false);

  // PCB Assignment state
  const [pcbAssignmentOpen, setPCBAssignmentOpen] = useState(false);
  const [pcbConflictOpen, setPCBConflictOpen] = useState(false);
  const [pendingStrapMove, setPendingStrapMove] = useState<{strapUid: string; toStepIndex: number} | null>(null);
  const [pendingConflict, setPendingConflict] = useState<{conflict: PCBConflict; pcbSerialNumber: string} | null>(null);

  // Quality Check / Completion state (for Finished column drops)
  const [qualityCheckOpen, setQualityCheckOpen] = useState(false);
  const [quarantineOpen, setQuarantineOpen] = useState(false);
  const [pendingCompletionStrap, setPendingCompletionStrap] = useState<Strap | null>(null);

  // Auth store
  const { user, token } = useAuthStore();

  // Kanban store
  const {
    straps,
    columns,
    isLoading,
    error,
    filters,
    preferences,
    loadKanbanData,
    loadPreferences,
    moveStrap,
    setColumnWidth,
    savePreferences,
    setFilters,
    clearFilters,
    completeStrapProduction,
    quarantineStrapProduction,
    changeStrapStatus,
  } = useKanbanStore();

  // WebSocket for real-time updates
  useKanbanWebSocket({
    workflowId: workflowId || null,
    token,
    enabled: !!workflowId && !!token
  });

  // Configure drag sensors with ModalAwarePointerSensor that prevents
  // drag activation from modal/dialog elements (fixes click-through issue)
  const sensors = useSensors(
    useSensor(ModalAwarePointerSensor, {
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

    // Fetch workflow data
    workflowService.getWorkflowById(workflowId)
      .then(setWorkflow)
      .catch(err => console.error('Failed to load workflow:', err));

    // Load kanban data with status filter
    loadKanbanData(workflowId, preferences.defaultFilters);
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

    // Handle drops on Queue column (index -1) - Queue is a waiting area, not a workflow step
    // Straps in Queue have Queued status; dropping here doesn't make sense for active straps
    if (toStepIndex === -1) {
      console.log('Cannot drop active straps back to Queue - Queue is for new/waiting straps');
      return;
    }

    // Handle drops on Finished column - show quality check dialog
    if (workflow && toStepIndex >= workflow.steps.length) {
      const strap = straps.get(strapUid);
      if (strap) {
        setPendingCompletionStrap(strap);
        setQualityCheckOpen(true);
      }
      return;
    }

    const targetStep = workflow?.steps[toStepIndex];
    const strap = straps.get(strapUid);

    console.log(`Drag end: strap ${strapUid} to step ${toStepIndex}, stepType: ${targetStep?.type}, pcbId: ${strap?.pcbId}, status: ${strap?.status}`);

    // If strap is being moved from Queue (Queued status) to a workflow step, start production
    // This changes status from Queued to InProgress
    if (strap?.status === StrapStatus.Queued) {
      try {
        // Use changeStrapStatus to change from Queued to InProgress, then move
        await changeStrapStatus(strapUid, StrapStatus.InProgress, 'Starting production from Queue');
        await moveStrap(strapUid, toStepIndex);
        console.log(`Strap ${strapUid} started production at step ${toStepIndex}`);
      } catch (error) {
        console.error('Failed to start strap production:', error);
      }
      return;
    }

    // Check if the target step is a PCBAssignment step
    if (targetStep?.type === 'PCBAssignment') {
      // Check if strap already has PCB assigned
      if (strap && !strap.pcbId) {
        // Move strap FIRST, then show PCB assignment dialog
        try {
          console.log(`Moving strap ${strapUid} to step ${toStepIndex} (PCB Assignment)`);
          await moveStrap(strapUid, toStepIndex);
          console.log(`Strap ${strapUid} moved successfully, opening dialog`);
          // Store the pending assignment and open PCB assignment dialog
          setPendingStrapMove({ strapUid, toStepIndex });
          setPCBAssignmentOpen(true);
        } catch (error) {
          console.error('Failed to move strap to PCB Assignment step:', error);
        }
        return;
      } else {
        console.log(`Strap ${strapUid} already has PCB assigned: ${strap?.pcbId}`);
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
  const handlePCBAssigned = async () => {
    setPCBAssignmentOpen(false);
    setPendingStrapMove(null);
    // Strap is already moved to PCB Assignment step, no additional move needed
  };

  const handlePCBConflict = (conflict: PCBConflict, pcbSerialNumber: string) => {
    setPCBAssignmentOpen(false);
    setPendingConflict({ conflict, pcbSerialNumber });
    setPCBConflictOpen(true);
  };

  const handleConflictResolved = async () => {
    setPCBConflictOpen(false);
    setPendingConflict(null);
    setPendingStrapMove(null);
    // Strap is already at PCB Assignment step, no additional move needed
  };

  const handleDialogClose = () => {
    setPCBAssignmentOpen(false);
    setPCBConflictOpen(false);
    setPendingStrapMove(null);
    setPendingConflict(null);
  };

  // Manual entry handlers (Story 4.5.3)
  const handleManualEntrySuccess = (strapUid: string) => {
    console.log('Strap created successfully:', strapUid);
    // Kanban store already handles adding the strap to the board
    // Show success notification
    setSaveNotification(true);
  };

  // Batch creation handlers (Story 4.2)
  const handleBatchSuccess = (result: { successful: string[]; totalCreated: number }) => {
    console.log(`Batch created ${result.totalCreated} straps successfully`);
    // Reload kanban data to show new straps
    if (workflowId) {
      loadKanbanData(workflowId, filters);
    }
    setSaveNotification(true);
  };

  // Add to Meet Orders handlers (Story 5.6 AC #9)
  const handleAddToMeetOrdersSuccess = (result: { queuedCount: number; strapUids: string[]; workflowName: string }) => {
    console.log(`Queued ${result.queuedCount} straps to meet order demand`);
    // Reload kanban data to show new straps
    if (workflowId) {
      loadKanbanData(workflowId, filters);
    }
    setSaveNotification(true);
  };

  // Quality Check / Completion handlers (for Finished column drops)
  const handleQualityCheckClose = () => {
    setQualityCheckOpen(false);
    setPendingCompletionStrap(null);
  };

  const handleQualityCheckConfirm = async () => {
    if (!pendingCompletionStrap) return;

    try {
      await completeStrapProduction(pendingCompletionStrap.uid, true);
      console.log(`Strap ${pendingCompletionStrap.uid} completed successfully`);
      setSaveNotification(true);
    } catch (error) {
      console.error('Failed to complete strap:', error);
    } finally {
      setQualityCheckOpen(false);
      setPendingCompletionStrap(null);
    }
  };

  const handleQualityCheckQuarantine = () => {
    setQualityCheckOpen(false);
    setQuarantineOpen(true);
  };

  const handleQuarantineClose = () => {
    setQuarantineOpen(false);
    setPendingCompletionStrap(null);
  };

  const handleQuarantineConfirm = async (reason: 'Quality Issue' | 'Component Defect' | 'PCB Failure' | 'Other', description: string, _salvagePcb: boolean) => {
    if (!pendingCompletionStrap) return;

    try {
      await quarantineStrapProduction(pendingCompletionStrap.uid, reason, description);
      console.log(`Strap ${pendingCompletionStrap.uid} quarantined`);
      setSaveNotification(true);
    } catch (error) {
      console.error('Failed to quarantine strap:', error);
    } finally {
      setQuarantineOpen(false);
      setPendingCompletionStrap(null);
    }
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

  // Special column indices for Queue and Finished
  const QUEUE_COLUMN_INDEX = -1;
  const FINISHED_COLUMN_INDEX = workflow ? workflow.steps.length : 999;

  // Get straps for each column, sorted by preference
  // Queue is a separate waiting area (step -1), workflow steps are 0, 1, 2, etc.
  const getColumnStraps = (stepIndex: number): Strap[] => {
    let columnStraps: Strap[];

    if (stepIndex === QUEUE_COLUMN_INDEX) {
      // Queue column: show straps waiting to start (at step index -1 or step 0 with Queued status)
      // These are straps that have been created but not yet started in the workflow
      columnStraps = Array.from(straps.values())
        .filter(strap =>
          strap.status !== StrapStatus.Complete &&
          (strap.currentStepIndex === -1 || strap.status === StrapStatus.Queued)
        );
    } else if (stepIndex === FINISHED_COLUMN_INDEX) {
      // Finished column: empty - just a drop target, completed straps are removed
      columnStraps = [];
    } else {
      // Regular workflow step columns (steps 0, 1, 2, etc.): show straps at this step
      // that are actively in production (not Queued, not Complete)
      const strapUids = columns.get(stepIndex) || [];
      columnStraps = strapUids
        .map(uid => straps.get(uid))
        .filter((strap): strap is Strap =>
          strap !== undefined &&
          strap.status !== StrapStatus.Complete &&
          strap.status !== StrapStatus.Queued
        );
    }

    // Apply sorting based on preferences
    return columnStraps.sort((a, b) => {
      switch (preferences.sortOrder) {
        case 'priority': {
          const priorityOrder: Record<string, number> = { Urgent: 0, High: 1, Normal: 2 };
          return (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2);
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

  // Create virtual step objects for Queue and Finished columns
  const queueStep: WorkflowStep = {
    id: 'queue',
    order: -1,
    name: 'Queue',
    type: 'Action' as StepType,
    requiredComponents: [],
    estimatedDuration: 0,
  };

  const finishedStep: WorkflowStep = {
    id: 'finished',
    order: 999,
    name: 'Finished',
    type: 'Action' as StepType,
    requiredComponents: [],
    estimatedDuration: 0,
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {/* Wrapper with data attribute for modal-aware sensor detection */}
      <div data-dnd-context="kanban">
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
                {/* Story 4.5.3: Manual Strap Entry Button */}
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<AddIcon />}
                  onClick={() => setManualEntryOpen(true)}
                >
                  Create Strap
                </Button>
                {/* Story 4.2: Batch Strap Creation Button */}
                {workflow && (
                  <Button
                    variant="outlined"
                    color="primary"
                    startIcon={<AddIcon />}
                    onClick={() => setBatchDialogOpen(true)}
                  >
                    Create Batch
                  </Button>
                )}
                {/* Story 5.6 AC #9: Add to Meet Orders Button */}
                {workflow && (
                  <Button
                    variant="outlined"
                    color="secondary"
                    startIcon={<QueueIcon />}
                    onClick={() => setAddToMeetOrdersOpen(true)}
                  >
                    Add All to Meet Orders
                  </Button>
                )}
                {user?.id && <BoardSettingsMenu userId={user.id} />}
              </Box>
            </Box>

            {/* Filters */}
            <Box mt={2}>
              <KanbanFilters
                filters={filters}
                onFiltersChange={setFilters}
                onClearFilters={clearFilters}
              />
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
              gap: 1,
              height: '100%',  // Changed from minHeight to height for proper column height constraint
              minWidth: 'fit-content',
            }}
          >
            {/* Queue Column - Always First */}
            <KanbanColumn
              key="queue-column"
              step={queueStep}
              stepIndex={QUEUE_COLUMN_INDEX}
              straps={getColumnStraps(QUEUE_COLUMN_INDEX)}
              width={preferences.columnWidths[QUEUE_COLUMN_INDEX] || 220}
              onWidthChange={(width) => handleColumnWidthChange(QUEUE_COLUMN_INDEX, width)}
              productLine={workflow.productLine}
            />

            {/* Workflow Step Columns - All steps (0, 1, 2, etc.) */}
            {workflow.steps.map((step, index) => {
              const columnWidth = preferences.columnWidths[index] || 220;

              return (
                <KanbanColumn
                  key={`${step.id}-${index}`}
                  step={step}
                  stepIndex={index}
                  straps={getColumnStraps(index)}
                  width={columnWidth}
                  onWidthChange={(width) => handleColumnWidthChange(index, width)}
                  productLine={workflow.productLine}
                />
              );
            })}

            {/* Finished Column - Drop target only, completed straps are removed from kanban */}
            <KanbanColumn
              key="finished-column"
              step={finishedStep}
              stepIndex={FINISHED_COLUMN_INDEX}
              straps={[]} // Completed straps are removed from kanban, this is just a drop target
              width={preferences.columnWidths[FINISHED_COLUMN_INDEX] || 220}
              onWidthChange={(width) => handleColumnWidthChange(FINISHED_COLUMN_INDEX, width)}
              productLine={workflow.productLine}
            />
          </Box>
        </Box>
      </Box>

      {/* Drag Overlay - Shows card being dragged */}
      <DragOverlay>
        {activeStrap && workflow ? (
          <Box sx={{ opacity: 0.8, transform: 'rotate(3deg)' }}>
            <StrapCard
              strap={activeStrap}
              workflowStep={
                activeStrap.status === StrapStatus.Queued || activeStrap.currentStepIndex === -1
                  ? queueStep
                  : workflow.steps[activeStrap.currentStepIndex] || workflow.steps[0]
              }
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
            straps.get(pendingStrapMove.strapUid)?.components || []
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
          pcbSerialNumber={pendingConflict.pcbSerialNumber}
          conflictingStrapUid={pendingConflict.conflict.conflictingStrapUid}
          conflictingStrapStatus={pendingConflict.conflict.conflictingStrapStatus}
          onScrapAndReassign={async (scrapReason: string) => {
            // Handle scrap and reassign logic
            console.log('Scrapping strap with reason:', scrapReason);
            await handleConflictResolved();
          }}
          onCancel={handleDialogClose}
        />
      )}

      {/* Manual Strap Entry Dialog - Story 4.5.3 */}
      <ManualStrapEntryDialog
        open={manualEntryOpen}
        workflow={workflow}
        onClose={() => setManualEntryOpen(false)}
        onSuccess={handleManualEntrySuccess}
      />

      {/* Batch Strap Creation Dialog - Story 4.2 */}
      <BatchStrapCreateDialog
        open={batchDialogOpen}
        workflow={workflow}
        onClose={() => setBatchDialogOpen(false)}
        onSuccess={handleBatchSuccess}
      />

      {/* Add to Meet Orders Dialog - Story 5.6 AC #9 */}
      {workflow && workflowId && (
        <AddToMeetOrdersDialog
          open={addToMeetOrdersOpen}
          workflowId={workflowId}
          workflowName={workflow.name}
          onClose={() => setAddToMeetOrdersOpen(false)}
          onSuccess={handleAddToMeetOrdersSuccess}
        />
      )}

      {/* Quality Check Dialog - shown when dropping strap on Finished column */}
      {pendingCompletionStrap && (
        <QualityCheckDialog
          strap={pendingCompletionStrap}
          open={qualityCheckOpen}
          onClose={handleQualityCheckClose}
          onConfirm={handleQualityCheckConfirm}
          onQuarantine={handleQualityCheckQuarantine}
        />
      )}

      {/* Quarantine Dialog - shown when quarantine is selected from quality check */}
      {pendingCompletionStrap && (
        <QuarantineDialog
          strap={pendingCompletionStrap}
          open={quarantineOpen}
          onClose={handleQuarantineClose}
          onSubmit={handleQuarantineConfirm}
        />
      )}
      </div>
    </DndContext>
  );
};

export default KanbanBoard;
