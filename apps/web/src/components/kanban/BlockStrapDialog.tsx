/**
 * Block/Unblock Strap Dialog Component
 * Story 4.4: Production Step Execution - AC #4
 *
 * Dialog for blocking or unblocking a strap with reason/notes.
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
} from '@mui/material';

interface BlockStrapDialogProps {
  open: boolean;
  mode: 'block' | 'unblock';
  onClose: () => void;
  onSubmit: (reasonOrNotes: string) => void;
  strapUid?: string;
}

export const BlockStrapDialog: React.FC<BlockStrapDialogProps> = ({
  open,
  mode,
  onClose,
  onSubmit,
  strapUid,
}) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset when dialog opens
  useEffect(() => {
    if (open) {
      setValue('');
      setError(null);
    }
  }, [open]);

  const handleSubmit = () => {
    const trimmedValue = value.trim();

    if (!trimmedValue) {
      setError(mode === 'block' ? 'Block reason is required' : 'Resolution notes are required');
      return;
    }

    onSubmit(trimmedValue);
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && event.ctrlKey) {
      handleSubmit();
    }
  };

  const isBlock = mode === 'block';
  const title = isBlock ? 'Block Strap' : 'Unblock Strap';
  const label = isBlock ? 'Block Reason' : 'Resolution Notes';
  const placeholder = isBlock
    ? 'Enter reason for blocking (e.g., missing component, equipment failure)...'
    : 'Enter resolution notes (e.g., issue resolved, component received)...';
  const submitLabel = isBlock ? 'Block Strap' : 'Unblock Strap';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="block-strap-dialog-title"
      aria-describedby="block-strap-dialog-description"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle id="block-strap-dialog-title">
        {title}
        {strapUid && <span className="text-sm font-normal text-gray-600"> - {strapUid}</span>}
      </DialogTitle>
      <DialogContent>
        <p id="block-strap-dialog-description" className="text-sm text-gray-600 mb-4">
          {isBlock
            ? 'Blocking will pause production on this strap until the issue is resolved.'
            : 'Unblocking will resume production on this strap.'}
        </p>

        {isBlock && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            This strap will not be able to proceed to the next step until unblocked.
          </Alert>
        )}

        <TextField
          autoFocus
          fullWidth
          required
          multiline
          rows={4}
          label={label}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          error={!!error}
          helperText={error || `${value.length}/500 characters`}
          inputProps={{
            maxLength: 500,
            'aria-label': label,
            'aria-required': 'true',
          }}
          placeholder={placeholder}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary">
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color={isBlock ? 'warning' : 'primary'}
        >
          {submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default BlockStrapDialog;
