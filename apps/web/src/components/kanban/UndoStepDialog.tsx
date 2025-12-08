/**
 * Undo Step Dialog Component
 * Story 4.4: Production Step Execution - AC #6
 *
 * Dialog for undoing the last completed production step within a time window.
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Alert,
  Typography,
  LinearProgress,
} from '@mui/material';
import { Undo as UndoIcon } from '@mui/icons-material';
import { Strap, StepHistoryEntry } from '@strap-tracker/shared/types';
import { formatDistanceToNow } from 'date-fns';

interface UndoStepDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  strap: Strap;
  undoTimeWindowMinutes?: number;
}

export const UndoStepDialog: React.FC<UndoStepDialogProps> = ({
  open,
  onClose,
  onSubmit,
  strap,
  undoTimeWindowMinutes = 30,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [isExpired, setIsExpired] = useState(false);

  // Calculate time remaining for undo window
  useEffect(() => {
    if (!open) return;

    const updateTimeRemaining = () => {
      const lastStep = getLastCompletedStep();
      if (!lastStep || !lastStep.completedAt) {
        setIsExpired(true);
        return;
      }

      const completedTime = new Date(lastStep.completedAt).getTime();
      const now = Date.now();
      const windowMs = undoTimeWindowMinutes * 60 * 1000;
      const elapsed = now - completedTime;
      const remaining = windowMs - elapsed;

      if (remaining <= 0) {
        setIsExpired(true);
        setTimeRemaining(0);
      } else {
        setIsExpired(false);
        setTimeRemaining(remaining);
      }
    };

    updateTimeRemaining();
    const interval = setInterval(updateTimeRemaining, 1000);

    return () => clearInterval(interval);
  }, [open, strap, undoTimeWindowMinutes]);

  // Reset when dialog opens
  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
    }
  }, [open]);

  const getLastCompletedStep = (): StepHistoryEntry | null => {
    if (!Array.isArray(strap.stepHistory) || strap.stepHistory.length === 0) {
      return null;
    }

    // Find the most recent completed step
    const completedSteps = strap.stepHistory
      .filter((entry) => entry.completedAt)
      .sort((a, b) => {
        const timeA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
        const timeB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
        return timeB - timeA;
      });

    return completedSteps[0] || null;
  };

  const formatTimeRemaining = (ms: number | null): string => {
    if (ms === null || ms <= 0) return 'Expired';

    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);

    if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    }
    return `${seconds}s`;
  };

  const getTimeProgress = (): number => {
    if (timeRemaining === null) return 100;
    const windowMs = undoTimeWindowMinutes * 60 * 1000;
    return ((windowMs - timeRemaining) / windowMs) * 100;
  };

  const handleSubmit = () => {
    const trimmedReason = reason.trim();

    if (!trimmedReason) {
      setError('Undo reason is required');
      return;
    }

    if (isExpired) {
      setError('Time window expired - cannot undo step');
      return;
    }

    onSubmit(trimmedReason);
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && event.ctrlKey && !isExpired) {
      handleSubmit();
    }
  };

  const lastStep = getLastCompletedStep();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="undo-step-dialog-title"
      aria-describedby="undo-step-dialog-description"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle id="undo-step-dialog-title">
        <div className="flex items-center gap-2">
          <UndoIcon color="primary" />
          Undo Last Production Step
        </div>
        <span className="text-sm font-normal text-gray-600">{strap.uid}</span>
      </DialogTitle>
      <DialogContent>
        {isExpired ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            <Typography variant="body2" fontWeight="bold">
              Time Window Expired
            </Typography>
            <Typography variant="body2">
              The {undoTimeWindowMinutes}-minute undo window has expired. This step can no longer
              be undone automatically.
            </Typography>
          </Alert>
        ) : (
          <>
            <Alert severity="info" sx={{ mb: 2 }}>
              <Typography variant="body2" fontWeight="bold">
                Time Remaining
              </Typography>
              <Typography
                variant="h6"
                component="div"
                aria-live="polite"
                aria-atomic="true"
                className="font-mono"
              >
                {formatTimeRemaining(timeRemaining)}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={getTimeProgress()}
                sx={{ mt: 1 }}
                color={getTimeProgress() > 80 ? 'error' : 'primary'}
              />
            </Alert>

            <Alert severity="warning" sx={{ mb: 2 }}>
              <Typography variant="body2" fontWeight="bold">
                Step to be Undone
              </Typography>
              {lastStep && (
                <ul className="list-disc list-inside text-sm mt-1">
                  <li>Step Index: {lastStep.stepIndex}</li>
                  {lastStep.completedAt && (
                    <li>
                      Completed: {formatDistanceToNow(new Date(lastStep.completedAt))} ago
                    </li>
                  )}
                  {lastStep.completedBy && <li>Completed By: {lastStep.completedBy}</li>}
                </ul>
              )}
            </Alert>

            <Alert severity="warning" sx={{ mb: 2 }}>
              <Typography variant="body2" fontWeight="bold">
                Important: Inventory Reversal
              </Typography>
              <Typography variant="body2">
                Any inventory consumed during this step will be reversed and returned to stock.
              </Typography>
            </Alert>
          </>
        )}

        <p id="undo-step-dialog-description" className="text-sm text-gray-600 mb-4">
          {isExpired
            ? 'Contact your supervisor if you need to undo this step.'
            : 'Please provide a detailed reason for undoing this production step.'}
        </p>

        {!isExpired && (
          <TextField
            autoFocus
            fullWidth
            required
            multiline
            rows={4}
            label="Undo Reason"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={handleKeyDown}
            error={!!error}
            helperText={error || `${reason.length}/500 characters - Be specific and detailed`}
            inputProps={{
              maxLength: 500,
              'aria-label': 'Undo reason',
              'aria-required': 'true',
            }}
            placeholder="Enter detailed reason for undoing (e.g., wrong component used, incorrect measurement, quality issue discovered)..."
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary">
          {isExpired ? 'Close' : 'Cancel'}
        </Button>
        {!isExpired && (
          <Button onClick={handleSubmit} variant="contained" color="warning">
            Undo Step
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default UndoStepDialog;
