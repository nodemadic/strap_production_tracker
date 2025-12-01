/**
 * Sign Out Strap Dialog Component
 * Story 5.7: Engineer Sign-Out System - AC #1, #2
 *
 * Dialog for engineers to sign out a finished strap for borrowing.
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
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';

interface SignOutDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string, expectedReturnDate?: string) => void;
  strapUid?: string;
  isLoading?: boolean;
}

export const SignOutDialog: React.FC<SignOutDialogProps> = ({
  open,
  onClose,
  onSubmit,
  strapUid,
  isLoading = false,
}) => {
  const [reason, setReason] = useState('');
  const [expectedReturnDate, setExpectedReturnDate] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset when dialog opens
  useEffect(() => {
    if (open) {
      setReason('');
      setExpectedReturnDate(null);
      setError(null);
    }
  }, [open]);

  const handleSubmit = () => {
    const trimmedReason = reason.trim();

    if (!trimmedReason) {
      setError('Reason is required');
      return;
    }

    if (trimmedReason.length > 500) {
      setError('Reason cannot exceed 500 characters');
      return;
    }

    const returnDateString = expectedReturnDate
      ? expectedReturnDate.toISOString()
      : undefined;

    onSubmit(trimmedReason, returnDateString);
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
      aria-labelledby="sign-out-dialog-title"
      aria-describedby="sign-out-dialog-description"
    >
      <DialogTitle id="sign-out-dialog-title">
        Sign Out Strap
        {strapUid && (
          <span className="text-sm font-normal text-gray-600"> - {strapUid}</span>
        )}
      </DialogTitle>
      <DialogContent>
        <p
          id="sign-out-dialog-description"
          className="text-sm text-gray-600 mb-4"
        >
          Sign out this strap for temporary borrowing. The strap will be
          excluded from order allocation until returned.
        </p>

        <Alert severity="info" sx={{ mb: 2 }}>
          Signed-out straps will not be available for order allocation. Remember
          to sign the strap back in when you're done.
        </Alert>

        <TextField
          autoFocus
          fullWidth
          required
          multiline
          rows={4}
          label="Reason for Sign Out"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          error={!!error}
          helperText={error || `${reason.length}/500 characters`}
          inputProps={{
            maxLength: 500,
            'aria-label': 'Reason for sign out',
            'aria-required': 'true',
          }}
          placeholder="Enter reason for borrowing (e.g., firmware testing, compatibility validation)..."
          sx={{ mb: 2 }}
        />

        <LocalizationProvider dateAdapter={AdapterDateFns}>
          <DatePicker
            label="Expected Return Date (Optional)"
            value={expectedReturnDate}
            onChange={(date) => setExpectedReturnDate(date)}
            minDate={new Date()}
            slotProps={{
              textField: {
                fullWidth: true,
                helperText: 'When do you expect to return this strap?',
              },
            }}
          />
        </LocalizationProvider>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary" disabled={isLoading}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="primary"
          disabled={isLoading || !reason.trim()}
        >
          {isLoading ? 'Signing Out...' : 'Sign Out'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SignOutDialog;
