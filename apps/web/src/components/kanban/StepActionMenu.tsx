/**
 * Step Action Menu Component
 * Story 4.4: Production Step Execution
 * Story 4.5: Strap Completion and Inventory Entry (AC #1, #2, #7)
 * Story 4.6: Scrap and Salvage Operations (AC #1)
 *
 * Action menu for kanban cards with step execution operations.
 * AC #1: Complete step, #3: Notes, #4: Block/Unblock, #5: Skip, #6: Undo
 * Story 4.5 AC #1: Complete production, #2: Quality check, #7: Quarantine
 * Story 4.6 AC #1: Scrap with salvage options
 */

import React, { useState } from 'react';
import {
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Tooltip,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  CheckCircle as CompleteIcon,
  Block as BlockIcon,
  PlayArrow as UnblockIcon,
  SkipNext as SkipIcon,
  Undo as UndoIcon,
  CheckCircleOutline as CompleteProductionIcon,
  Warning as QuarantineIcon,
  Delete as ScrapIcon,
  SwapHoriz as ChangeStatusIcon,
} from '@mui/icons-material';
import { Strap, CompletionMetrics, QuarantineStrapRequest, StrapStatus } from '@strap-tracker/shared/types';
import { useAuthStore } from '../../stores/authStore';
import { useKanbanStore } from '../../stores/kanbanStore';
import { StepNotesDialog } from './StepNotesDialog';
import { BlockStrapDialog } from './BlockStrapDialog';
import { SkipStepDialog } from './SkipStepDialog';
import { UndoStepDialog } from './UndoStepDialog';
import QualityCheckDialog from './QualityCheckDialog';
import QuarantineDialog from './QuarantineDialog';
import CompletionMetricsDialog from './CompletionMetricsDialog';
import ScrapStrapDialog, { ScrapFormData } from '../strap/ScrapStrapDialog';
import ChangeStatusDialog from './ChangeStatusDialog';

interface StepActionMenuProps {
  strap: Strap;
  stepName?: string;
  undoTimeWindowMinutes?: number;
}

export const StepActionMenu: React.FC<StepActionMenuProps> = ({
  strap,
  stepName,
  undoTimeWindowMinutes = 30,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [dialogOpen, setDialogOpen] = useState<
    | 'complete'
    | 'block'
    | 'unblock'
    | 'skip'
    | 'undo'
    | 'quality_check'
    | 'quarantine'
    | 'scrap'
    | 'change_status'
    | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completionMetrics, setCompletionMetrics] = useState<CompletionMetrics | null>(null);
  const [showMetrics, setShowMetrics] = useState(false);

  const user = useAuthStore((state) => state.user);
  const {
    completeStep,
    blockStrap,
    unblockStrap,
    skipStep,
    undoStep,
    completeStrapProduction,
    quarantineStrapProduction,
    scrapStrap,
    changeStrapStatus,
  } = useKanbanStore();

  const open = Boolean(anchorEl);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleMenuAction = (action: typeof dialogOpen) => {
    setDialogOpen(action);
    handleClose();
  };

  const handleCompleteStep = async (notes?: string) => {
    setIsSubmitting(true);
    try {
      await completeStep(strap.uid, notes);
    } catch (error) {
      console.error('Failed to complete step:', error);
    } finally {
      setIsSubmitting(false);
      setDialogOpen(null);
    }
  };

  const handleBlockStrap = async (reason: string) => {
    setIsSubmitting(true);
    try {
      await blockStrap(strap.uid, reason);
    } catch (error) {
      console.error('Failed to block strap:', error);
    } finally {
      setIsSubmitting(false);
      setDialogOpen(null);
    }
  };

  const handleUnblockStrap = async (notes: string) => {
    setIsSubmitting(true);
    try {
      await unblockStrap(strap.uid, notes);
    } catch (error) {
      console.error('Failed to unblock strap:', error);
    } finally {
      setIsSubmitting(false);
      setDialogOpen(null);
    }
  };

  const handleSkipStep = async (reason: string) => {
    setIsSubmitting(true);
    try {
      await skipStep(strap.uid, reason);
    } catch (error) {
      console.error('Failed to skip step:', error);
    } finally {
      setIsSubmitting(false);
      setDialogOpen(null);
    }
  };

  const handleUndoStep = async (reason: string) => {
    setIsSubmitting(true);
    try {
      await undoStep(strap.uid, reason);
    } catch (error) {
      console.error('Failed to undo step:', error);
    } finally {
      setIsSubmitting(false);
      setDialogOpen(null);
    }
  };

  // Story 4.5: Complete production handler (AC #1, #2)
  const handleCompleteProduction = async () => {
    setIsSubmitting(true);
    try {
      // Quality check confirmed via dialog
      await completeStrapProduction(strap.uid, true);

      // TODO: Show metrics dialog after completion
      // For now, we'll fetch metrics from the response in a future enhancement
      setDialogOpen(null);
    } catch (error) {
      console.error('Failed to complete production:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Story 4.5: Quarantine handler (AC #7)
  const handleQuarantine = async (
    reason: QuarantineStrapRequest['reason'],
    issueDescription: string,
    _salvagePcb: boolean
  ) => {
    setIsSubmitting(true);
    try {
      await quarantineStrapProduction(strap.uid, reason, issueDescription);
      setDialogOpen(null);
    } catch (error) {
      console.error('Failed to quarantine strap:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Story 4.6: Scrap handler (AC #1, #2, #4)
  const handleScrap = async (data: ScrapFormData) => {
    setIsSubmitting(true);
    try {
      await scrapStrap(strap.uid, data.reason, data.salvagePCB, data.salvageComponents, data.notes);
      setDialogOpen(null);
    } catch (error) {
      console.error('Failed to scrap strap:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Change Status handler (Story 4.5.3 Dev Note ISSUE 1)
  const handleChangeStatus = async (newStatus: StrapStatus, reason: string) => {
    setIsSubmitting(true);
    try {
      await changeStrapStatus(strap.uid, newStatus, reason);
      setDialogOpen(null);
    } catch (error) {
      console.error('Failed to change status:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Check if user can skip steps (Engineer or Admin only)
  const canSkipStep = user?.role === 'Engineer' || user?.role === 'Admin';

  // Check if user can scrap straps (Engineer or Admin only)
  const canScrap = user?.role === 'Engineer' || user?.role === 'Admin';

  // Check if user can change status directly (Engineer or Admin only)
  const canChangeStatus = user?.role === 'Engineer' || user?.role === 'Admin';

  // Check if strap is blocked
  const isBlocked = strap.status === 'Blocked';

  // Check if strap is at first step (cannot undo)
  const canUndo = strap.currentStepIndex > 0;

  // Check if within undo time window
  const isWithinUndoWindow = (): boolean => {
    if (!canUndo || !Array.isArray(strap.stepHistory)) return false;

    const lastCompletedStep = strap.stepHistory
      .filter((entry) => entry.completedAt)
      .sort((a, b) => {
        const timeA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
        const timeB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
        return timeB - timeA;
      })[0];

    if (!lastCompletedStep || !lastCompletedStep.completedAt) return false;

    const completedTime = new Date(lastCompletedStep.completedAt).getTime();
    const now = Date.now();
    const windowMs = undoTimeWindowMinutes * 60 * 1000;

    return now - completedTime < windowMs;
  };

  const showUndoOption = canUndo && isWithinUndoWindow();

  // Story 4.5 AC #1: Check if strap is on final workflow step
  const isOnFinalStep = strap.workflowSnapshot?.steps
    ? strap.currentStepIndex === strap.workflowSnapshot.steps.length - 1
    : false;

  return (
    <>
      <Tooltip title="Step actions">
        <IconButton
          aria-label="Step actions menu"
          aria-controls={open ? 'step-action-menu' : undefined}
          aria-haspopup="true"
          aria-expanded={open ? 'true' : undefined}
          onClick={handleClick}
          size="small"
          disabled={isSubmitting}
        >
          <MoreVertIcon />
        </IconButton>
      </Tooltip>

      <Menu
        id="step-action-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        MenuListProps={{
          'aria-labelledby': 'step-action-button',
        }}
      >
        {/* Story 4.5 AC #1: Complete Production (only on final step) */}
        {isOnFinalStep && !isBlocked && (
          <MenuItem
            onClick={() => handleMenuAction('quality_check')}
            aria-label="Complete production"
          >
            <ListItemIcon>
              <CompleteProductionIcon fontSize="small" color="success" />
            </ListItemIcon>
            <ListItemText>Complete Production</ListItemText>
          </MenuItem>
        )}

        {!isOnFinalStep && !isBlocked && (
          <MenuItem onClick={() => handleMenuAction('complete')} aria-label="Complete step">
            <ListItemIcon>
              <CompleteIcon fontSize="small" color="primary" />
            </ListItemIcon>
            <ListItemText>Complete Step</ListItemText>
          </MenuItem>
        )}

        {!isBlocked && (
          <MenuItem onClick={() => handleMenuAction('block')} aria-label="Block strap">
            <ListItemIcon>
              <BlockIcon fontSize="small" color="warning" />
            </ListItemIcon>
            <ListItemText>Block Strap</ListItemText>
          </MenuItem>
        )}

        {isBlocked && (
          <MenuItem onClick={() => handleMenuAction('unblock')} aria-label="Unblock strap">
            <ListItemIcon>
              <UnblockIcon fontSize="small" color="success" />
            </ListItemIcon>
            <ListItemText>Unblock Strap</ListItemText>
          </MenuItem>
        )}

        {canSkipStep && !isBlocked && (
          <>
            <Divider />
            <MenuItem onClick={() => handleMenuAction('skip')} aria-label="Skip step">
              <ListItemIcon>
                <SkipIcon fontSize="small" color="warning" />
              </ListItemIcon>
              <ListItemText>Skip Step (Auth Required)</ListItemText>
            </MenuItem>
          </>
        )}

        {showUndoOption && (
          <>
            <Divider />
            <MenuItem onClick={() => handleMenuAction('undo')} aria-label="Undo last step">
              <ListItemIcon>
                <UndoIcon fontSize="small" color="error" />
              </ListItemIcon>
              <ListItemText>Undo Last Step</ListItemText>
            </MenuItem>
          </>
        )}

        {/* Story 4.5 AC #7: Quarantine (available at any step) */}
        <Divider />
        <MenuItem onClick={() => handleMenuAction('quarantine')} aria-label="Quarantine strap">
          <ListItemIcon>
            <QuarantineIcon fontSize="small" color="warning" />
          </ListItemIcon>
          <ListItemText>Quarantine</ListItemText>
        </MenuItem>

        {/* Story 4.5.3 Dev Note ISSUE 1: Direct Status Change (Engineer/Admin only) */}
        {canChangeStatus && (
          <MenuItem onClick={() => handleMenuAction('change_status')} aria-label="Change strap status">
            <ListItemIcon>
              <ChangeStatusIcon fontSize="small" color="info" />
            </ListItemIcon>
            <ListItemText>Change Status (Auth Required)</ListItemText>
          </MenuItem>
        )}

        {/* Story 4.6 AC #1: Scrap (Engineer/Admin only) */}
        {canScrap && strap.status !== 'Scrapped' && (
          <MenuItem onClick={() => handleMenuAction('scrap')} aria-label="Scrap strap">
            <ListItemIcon>
              <ScrapIcon fontSize="small" color="error" />
            </ListItemIcon>
            <ListItemText>Scrap Strap</ListItemText>
          </MenuItem>
        )}
      </Menu>

      {/* Dialogs */}
      <StepNotesDialog
        open={dialogOpen === 'complete'}
        onClose={() => setDialogOpen(null)}
        onSubmit={handleCompleteStep}
        stepName={stepName}
      />

      <BlockStrapDialog
        open={dialogOpen === 'block'}
        mode="block"
        onClose={() => setDialogOpen(null)}
        onSubmit={handleBlockStrap}
        strapUid={strap.uid}
      />

      <BlockStrapDialog
        open={dialogOpen === 'unblock'}
        mode="unblock"
        onClose={() => setDialogOpen(null)}
        onSubmit={handleUnblockStrap}
        strapUid={strap.uid}
      />

      <SkipStepDialog
        open={dialogOpen === 'skip'}
        onClose={() => setDialogOpen(null)}
        onSubmit={handleSkipStep}
        stepName={stepName}
        strapUid={strap.uid}
      />

      <UndoStepDialog
        open={dialogOpen === 'undo'}
        onClose={() => setDialogOpen(null)}
        onSubmit={handleUndoStep}
        strap={strap}
        undoTimeWindowMinutes={undoTimeWindowMinutes}
      />

      {/* Story 4.5: Quality Check Dialog (AC #2) */}
      <QualityCheckDialog
        strap={strap}
        open={dialogOpen === 'quality_check'}
        onClose={() => setDialogOpen(null)}
        onConfirm={handleCompleteProduction}
        onQuarantine={() => {
          setDialogOpen('quarantine');
        }}
      />

      {/* Story 4.5: Quarantine Dialog (AC #7) */}
      <QuarantineDialog
        strap={strap}
        open={dialogOpen === 'quarantine'}
        onClose={() => setDialogOpen(null)}
        onSubmit={handleQuarantine}
      />

      {/* Story 4.5: Completion Metrics Dialog (AC #6) */}
      {completionMetrics && (
        <CompletionMetricsDialog
          metrics={completionMetrics}
          strapUid={strap.uid}
          open={showMetrics}
          onClose={() => {
            setShowMetrics(false);
            setCompletionMetrics(null);
          }}
        />
      )}

      {/* Story 4.6: Scrap Dialog (AC #1, #2, #4) */}
      <ScrapStrapDialog
        open={dialogOpen === 'scrap'}
        onClose={() => setDialogOpen(null)}
        onSubmit={handleScrap}
        strapUid={strap.uid}
        pcbSerialNumber={(strap as any).pcbSerialNumber}
        components={
          strap.components?.map((sc) => ({
            component: {
              id: sc.componentId,
              name: `Component ${sc.componentId}`,
              category: 'Other' as any,
              sku: sc.componentId,
              unitOfMeasure: 'unit',
              currentStock: 0,
              reorderThreshold: 0,
              isActive: true,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
            quantity: sc.quantity,
          })) || []
        }
      />

      {/* Story 4.5.3 Dev Note ISSUE 1: Change Status Dialog */}
      <ChangeStatusDialog
        open={dialogOpen === 'change_status'}
        onClose={() => setDialogOpen(null)}
        onSubmit={handleChangeStatus}
        currentStatus={strap.status}
        strapUid={strap.uid}
      />
    </>
  );
};

export default StepActionMenu;
