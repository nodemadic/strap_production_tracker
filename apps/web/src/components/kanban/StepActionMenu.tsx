/**
 * Step Action Menu Component
 * Story 4.4: Production Step Execution
 *
 * Action menu for kanban cards with step execution operations.
 * AC #1: Complete step, #3: Notes, #4: Block/Unblock, #5: Skip, #6: Undo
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
} from '@mui/icons-material';
import { Strap } from '@strap-tracker/shared/types';
import { useAuthStore } from '../../stores/authStore';
import { useKanbanStore } from '../../stores/kanbanStore';
import { StepNotesDialog } from './StepNotesDialog';
import { BlockStrapDialog } from './BlockStrapDialog';
import { SkipStepDialog } from './SkipStepDialog';
import { UndoStepDialog } from './UndoStepDialog';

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
    'complete' | 'block' | 'unblock' | 'skip' | 'undo' | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = useAuthStore((state) => state.user);
  const {
    completeStep,
    blockStrap,
    unblockStrap,
    skipStep,
    undoStep,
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

  // Check if user can skip steps (Engineer or Admin only)
  const canSkipStep = user?.role === 'Engineer' || user?.role === 'Admin';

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
        {!isBlocked && (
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
    </>
  );
};

export default StepActionMenu;
