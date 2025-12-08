/**
 * PCB Conflict Resolution Dialog Component
 * Story 4.3: PCB Assignment at Production Stage - AC #4, #5
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  Alert,
  CircularProgress,
} from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

interface PCBConflictDialogProps {
  open: boolean;
  pcbSerialNumber: string;
  conflictingStrapUid: string;
  conflictingStrapStatus: string;
  onScrapAndReassign: (scrapReason: string) => void;
  onCancel: () => void;
  isProcessing?: boolean;
}

export const PCBConflictDialog: React.FC<PCBConflictDialogProps> = ({
  open,
  pcbSerialNumber,
  conflictingStrapUid,
  conflictingStrapStatus,
  onScrapAndReassign,
  onCancel,
  isProcessing = false,
}) => {
  const [scrapReason, setScrapReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleScrapAndReassign = () => {
    if (!scrapReason.trim()) {
      setError('Scrap reason is required');
      return;
    }

    setError(null);
    onScrapAndReassign(scrapReason);
  };

  const handleClose = () => {
    setScrapReason('');
    setError(null);
    onCancel();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <WarningAmberIcon color="warning" />
          <span>PCB Already Assigned</span>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }}>
          This PCB is currently assigned to another strap
        </Alert>

        <Box sx={{ mb: 3 }}>
          <Typography variant="body2" gutterBottom>
            <strong>PCB Serial Number:</strong> {pcbSerialNumber}
          </Typography>
          <Typography variant="body2" gutterBottom>
            <strong>Currently Assigned To:</strong> {conflictingStrapUid}
          </Typography>
          <Typography variant="body2" gutterBottom>
            <strong>Strap Status:</strong> {conflictingStrapStatus}
          </Typography>
        </Box>

        <Typography variant="body2" color="text.secondary" paragraph>
          To use this PCB, you must mark the old strap as scrapped. This will salvage the PCB
          for reassignment to your strap.
        </Typography>

        <TextField
          label="Scrap Reason *"
          value={scrapReason}
          onChange={(e) => {
            setScrapReason(e.target.value);
            setError(null);
          }}
          multiline
          rows={3}
          fullWidth
          margin="normal"
          error={!!error}
          helperText={error || 'Provide a reason for scrapping the conflicting strap'}
          disabled={isProcessing}
          placeholder="e.g., PCB needed for higher priority production, defect found in assembly..."
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isProcessing}>
          Cancel
        </Button>
        <Button
          onClick={handleScrapAndReassign}
          variant="contained"
          color="warning"
          disabled={isProcessing || !scrapReason.trim()}
        >
          {isProcessing ? <CircularProgress size={24} /> : 'Scrap and Assign'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
