/**
 * Undo Scrap Dialog Component
 * Story 4.6: Scrap and Salvage Operations - AC #7
 *
 * Dialog for reversing a scrap operation within the time window.
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Alert,
  Box,
  Stack,
} from '@mui/material';
import { Undo as UndoIcon, Warning as WarningIcon } from '@mui/icons-material';

interface UndoScrapDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  strapUid: string;
  scrappedAt?: Date | null;
  reversalWindowHours?: number;
}

export const UndoScrapDialog: React.FC<UndoScrapDialogProps> = ({
  open,
  onClose,
  onSubmit,
  strapUid,
  scrappedAt,
  reversalWindowHours = 24,
}) => {
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    if (!open || !scrappedAt) return;

    const updateTimeRemaining = () => {
      const scrappedTime = new Date(scrappedAt).getTime();
      const now = Date.now();
      const windowMs = reversalWindowHours * 60 * 60 * 1000;
      const expiresAt = scrappedTime + windowMs;
      const remaining = expiresAt - now;

      if (remaining <= 0) {
        setIsExpired(true);
        setTimeRemaining('Expired');
        return;
      }

      const hours = Math.floor(remaining / (60 * 60 * 1000));
      const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));

      setTimeRemaining(`${hours}h ${minutes}m`);
      setIsExpired(false);
    };

    updateTimeRemaining();
    const interval = setInterval(updateTimeRemaining, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [open, scrappedAt, reversalWindowHours]);

  const handleSubmit = () => {
    if (isExpired) {
      return;
    }
    onSubmit('Undo scrap operation');
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <UndoIcon />
          <Typography variant="h6">Undo Scrap Operation</Typography>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {isExpired ? (
            <Alert severity="error" icon={<WarningIcon />}>
              The reversal window has expired. This scrap operation cannot be undone.
            </Alert>
          ) : (
            <>
              <Alert severity="info">
                <Typography variant="body2">
                  <strong>Time remaining:</strong> {timeRemaining}
                </Typography>
              </Alert>

              <Typography variant="body1">
                <strong>Restore strap {strapUid}?</strong>
              </Typography>

              <Box>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  This will:
                </Typography>
                <ul style={{ margin: '8px 0', paddingLeft: '24px' }}>
                  <li>
                    <Typography variant="body2">Restore strap to previous status</Typography>
                  </li>
                  <li>
                    <Typography variant="body2">Return salvaged components to strap</Typography>
                  </li>
                  <li>
                    <Typography variant="body2">Adjust inventory accordingly</Typography>
                  </li>
                </ul>
              </Box>

              <Alert severity="warning">
                <Typography variant="body2">
                  <strong>Note:</strong> PCB must be manually re-assigned if it was salvaged.
                </Typography>
              </Alert>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="secondary">
          Cancel
        </Button>
        {!isExpired && (
          <Button onClick={handleSubmit} variant="contained" color="primary">
            Restore Strap
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default UndoScrapDialog;
