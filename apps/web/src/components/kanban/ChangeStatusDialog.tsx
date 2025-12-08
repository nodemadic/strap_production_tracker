/**
 * Change Status Dialog Component
 * Allows direct modification of strap status with reason/notes
 * Addresses Story 4.5.3 Dev Note ISSUE 1
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
  Box,
  Alert,
} from '@mui/material';
import { StrapStatus } from '@strap-tracker/shared/types';

interface ChangeStatusDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (newStatus: StrapStatus, reason: string) => Promise<void>;
  currentStatus: StrapStatus;
  strapUid: string;
}

export const ChangeStatusDialog: React.FC<ChangeStatusDialogProps> = ({
  open,
  onClose,
  onSubmit,
  currentStatus,
  strapUid,
}) => {
  const [newStatus, setNewStatus] = useState<StrapStatus>(currentStatus);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // All available statuses
  const availableStatuses = Object.values(StrapStatus);

  const handleSubmit = async () => {
    // Reason is now optional
    setIsSubmitting(true);
    try {
      await onSubmit(newStatus, reason.trim() || 'Status manually changed');
      handleClose();
    } catch (error) {
      console.error('Failed to change status:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setNewStatus(currentStatus);
    setReason('');
    onClose();
  };

  // Get status color for display
  const getStatusColor = (status: StrapStatus) => {
    switch (status) {
      case StrapStatus.Queued:
        return 'text.secondary';
      case StrapStatus.InProgress:
        return 'primary.main';
      case StrapStatus.Blocked:
        return 'warning.main';
      case StrapStatus.Testing:
        return 'info.main';
      case StrapStatus.Complete:
        return 'success.main';
      case StrapStatus.Scrapped:
        return 'error.main';
      default:
        return 'text.primary';
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="change-status-dialog-title"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle id="change-status-dialog-title">Change Strap Status</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Alert severity="warning">
            Directly changing status bypasses normal workflow validation. Use with
            caution and ensure the reason is clearly documented.
          </Alert>

          <Typography variant="body2" color="text.secondary">
            Strap UID: <strong>{strapUid}</strong>
          </Typography>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body2">Current Status:</Typography>
            <Typography
              variant="body2"
              sx={{ fontWeight: 'bold', color: getStatusColor(currentStatus) }}
            >
              {currentStatus}
            </Typography>
          </Box>

          <FormControl fullWidth>
            <InputLabel id="new-status-label">New Status</InputLabel>
            <Select
              labelId="new-status-label"
              id="new-status-select"
              value={newStatus}
              label="New Status"
              onChange={(e) => setNewStatus(e.target.value as StrapStatus)}
              disabled={isSubmitting}
            >
              {availableStatuses.map((status) => (
                <MenuItem key={status} value={status}>
                  <Typography sx={{ color: getStatusColor(status) }}>
                    {status}
                  </Typography>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            fullWidth
            multiline
            rows={3}
            label="Reason for Status Change (Optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isSubmitting}
            helperText="Provide a clear explanation for this status change (optional)"
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="primary"
          disabled={isSubmitting || newStatus === currentStatus}
        >
          Change Status
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ChangeStatusDialog;