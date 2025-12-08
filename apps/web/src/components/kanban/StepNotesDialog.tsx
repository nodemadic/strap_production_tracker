/**
 * Step Notes Dialog Component
 * Story 4.4: Production Step Execution - AC #3
 *
 * Dialog for capturing optional notes when completing a production step.
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
} from '@mui/material';

interface StepNotesDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (notes?: string) => void;
  stepName?: string;
}

export const StepNotesDialog: React.FC<StepNotesDialogProps> = ({
  open,
  onClose,
  onSubmit,
  stepName,
}) => {
  const [notes, setNotes] = useState('');

  // Reset notes when dialog opens
  useEffect(() => {
    if (open) {
      setNotes('');
    }
  }, [open]);

  const handleSubmit = () => {
    onSubmit(notes.trim() || undefined);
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
      aria-labelledby="step-notes-dialog-title"
      aria-describedby="step-notes-dialog-description"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle id="step-notes-dialog-title">
        Complete Step{stepName ? `: ${stepName}` : ''}
      </DialogTitle>
      <DialogContent>
        <p id="step-notes-dialog-description" className="text-sm text-gray-600 mb-4">
          Add optional notes about this step completion (issues, observations, etc.)
        </p>
        <TextField
          autoFocus
          fullWidth
          multiline
          rows={4}
          label="Notes (Optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onKeyDown={handleKeyDown}
          inputProps={{
            maxLength: 500,
            'aria-label': 'Step completion notes',
          }}
          helperText={`${notes.length}/500 characters`}
          placeholder="Enter any observations, issues, or notes..."
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary">
          Cancel
        </Button>
        <Button onClick={handleSubmit} variant="contained" color="primary">
          Complete Step
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default StepNotesDialog;
