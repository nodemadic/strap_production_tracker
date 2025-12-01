/**
 * Sign In Strap Dialog Component
 * Story 5.7: Engineer Sign-Out System - AC #4, #5
 *
 * Dialog for returning a signed-out strap to available inventory.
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

interface SignInDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (notes?: string) => void;
  strapUid?: string;
  borrowerName?: string;
  isLoading?: boolean;
}

export const SignInDialog: React.FC<SignInDialogProps> = ({
  open,
  onClose,
  onSubmit,
  strapUid,
  borrowerName,
  isLoading = false,
}) => {
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset when dialog opens
  useEffect(() => {
    if (open) {
      setNotes('');
      setError(null);
    }
  }, [open]);

  const handleSubmit = () => {
    const trimmedNotes = notes.trim();

    if (trimmedNotes.length > 500) {
      setError('Notes cannot exceed 500 characters');
      return;
    }

    onSubmit(trimmedNotes || undefined);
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
      aria-labelledby="sign-in-dialog-title"
      aria-describedby="sign-in-dialog-description"
    >
      <DialogTitle id="sign-in-dialog-title">
        Sign In Strap
        {strapUid && (
          <span className="text-sm font-normal text-gray-600"> - {strapUid}</span>
        )}
      </DialogTitle>
      <DialogContent>
        <p
          id="sign-in-dialog-description"
          className="text-sm text-gray-600 mb-4"
        >
          Return this strap to available inventory. It will become available for
          order allocation again.
        </p>

        {borrowerName && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Currently signed out by: <strong>{borrowerName}</strong>
          </Alert>
        )}

        <TextField
          autoFocus
          fullWidth
          multiline
          rows={3}
          label="Return Notes (Optional)"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          error={!!error}
          helperText={error || `${notes.length}/500 characters`}
          inputProps={{
            maxLength: 500,
            'aria-label': 'Return notes',
          }}
          placeholder="Optional notes about testing results, condition, etc..."
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary" disabled={isLoading}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="success"
          disabled={isLoading}
        >
          {isLoading ? 'Signing In...' : 'Sign In'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SignInDialog;
