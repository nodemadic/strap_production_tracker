/**
 * Skip Step Authorization Dialog Component
 * Story 4.4: Production Step Execution - AC #5
 *
 * Dialog for skipping a production step (Engineer/Admin only).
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
} from '@mui/material';
import { Warning as WarningIcon } from '@mui/icons-material';

interface SkipStepDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  stepName?: string;
  strapUid?: string;
}

export const SkipStepDialog: React.FC<SkipStepDialogProps> = ({
  open,
  onClose,
  onSubmit,
  stepName,
  strapUid,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset when dialog opens
  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
    }
  }, [open]);

  const handleSubmit = () => {
    const trimmedReason = reason.trim();

    if (!trimmedReason) {
      setError('Skip reason is required');
      return;
    }

    onSubmit(trimmedReason);
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && event.ctrlKey) {
      handleSubmit();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="skip-step-dialog-title"
      aria-describedby="skip-step-dialog-description"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle id="skip-step-dialog-title">
        <div className="flex items-center gap-2">
          <WarningIcon color="warning" />
          Skip Production Step
        </div>
        {strapUid && <span className="text-sm font-normal text-gray-600">{strapUid}</span>}
      </DialogTitle>
      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }} aria-label="Authorization warning">
          <Typography variant="body2" fontWeight="bold">
            Authorization Required
          </Typography>
          <Typography variant="body2">
            Only Engineers and Administrators can skip production steps. This action is logged for
            audit purposes.
          </Typography>
        </Alert>

        <Alert severity="info" sx={{ mb: 2 }}>
          <Typography variant="body2" fontWeight="bold">
            Important Consequences
          </Typography>
          <ul className="list-disc list-inside text-sm mt-1">
            <li>No resources will be consumed for this step</li>
            <li>Step will be marked as skipped in production history</li>
            <li>This action cannot be automatically undone</li>
            {stepName && <li>Skipping: {stepName}</li>}
          </ul>
        </Alert>

        <p id="skip-step-dialog-description" className="text-sm text-gray-600 mb-4">
          Please provide a detailed reason for skipping this production step.
        </p>

        <TextField
          autoFocus
          fullWidth
          required
          multiline
          rows={4}
          label="Skip Reason"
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
            'aria-label': 'Skip reason',
            'aria-required': 'true',
          }}
          placeholder="Enter detailed reason for skipping (e.g., step not applicable for this variant, equipment unavailable, approved by engineering)..."
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary">
          Cancel
        </Button>
        <Button onClick={handleSubmit} variant="contained" color="warning">
          Skip Step
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SkipStepDialog;
