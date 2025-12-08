/**
 * PCB Status Management Dialog Component
 * Story 2.6: PCB Status Dialog - AC #7, #8, #9, #10
 *
 * Allows changing PCB status with valid transitions only
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  CircularProgress,
  Alert,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Stack,
} from '@mui/material';
import type { PCB, PCBStatus, TestStatus } from '@shared/types';
import { pcbService } from '@/services/api/pcbService';

interface PCBStatusDialogProps {
  open: boolean;
  onClose: () => void;
  pcb: PCB | null;
  onSuccess: () => void;
}

/**
 * Valid state transitions based on PCB lifecycle state machine
 */
const VALID_TRANSITIONS: Record<PCBStatus, PCBStatus[]> = {
  Unflashed: ['Flashed'],
  Flashed: ['Available', 'Failed'],
  Available: ['Assigned'],
  Assigned: ['InUse'],
  InUse: ['Salvaged', 'Quarantined'],
  Salvaged: ['Assigned'],
  Failed: [], // Terminal state
  Quarantined: [], // Terminal state
};

/**
 * Status color mapping
 */
const getStatusColor = (
  status: PCBStatus
): 'default' | 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info' => {
  const statusColors: Record<
    PCBStatus,
    'default' | 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info'
  > = {
    Unflashed: 'default',
    Flashed: 'info',
    Available: 'success',
    Assigned: 'primary',
    InUse: 'secondary',
    Failed: 'error',
    Salvaged: 'warning',
    Quarantined: 'error',
  };
  return statusColors[status] || 'default';
};

/**
 * Test status color mapping
 */
const getTestStatusColor = (
  status: TestStatus | null | undefined
): 'default' | 'success' | 'error' | 'warning' => {
  if (!status) return 'default';
  const colors: Record<TestStatus, 'success' | 'error' | 'warning'> = {
    Pass: 'success',
    Fail: 'error',
    Pending: 'warning',
  };
  return colors[status] || 'default';
};

export const PCBStatusDialog: React.FC<PCBStatusDialogProps> = ({
  open,
  onClose,
  pcb,
  onSuccess,
}) => {
  const [selectedStatus, setSelectedStatus] = useState<PCBStatus | ''>('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get valid transitions for current PCB status
  const getValidTransitions = (): PCBStatus[] => {
    if (!pcb) return [];
    return VALID_TRANSITIONS[pcb.status] || [];
  };

  const handleSubmit = async () => {
    if (!pcb || !selectedStatus) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await pcbService.transitionStatus(pcb.id, selectedStatus, notes || undefined);
      onSuccess();
      handleClose();
    } catch (err: any) {
      setError(
        err.response?.data?.error?.message || err.message || 'Failed to update PCB status'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setSelectedStatus('');
      setNotes('');
      setError(null);
      onClose();
    }
  };

  const validTransitions = getValidTransitions();
  const hasValidTransitions = validTransitions.length > 0;

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Change PCB Status</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {pcb ? (
          <Box>
            {/* Current PCB Info */}
            <Stack spacing={2} sx={{ mb: 3 }}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Serial Number
                </Typography>
                <Typography variant="h6" fontFamily="monospace" fontWeight="bold">
                  {pcb.serialNumber}
                </Typography>
              </Box>

              <Stack direction="row" spacing={2}>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Current Status
                  </Typography>
                  <Box mt={0.5}>
                    <Chip
                      label={pcb.status}
                      size="small"
                      color={getStatusColor(pcb.status)}
                    />
                  </Box>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Test Status
                  </Typography>
                  <Box mt={0.5}>
                    <Chip
                      label={pcb.testStatus || 'N/A'}
                      size="small"
                      color={getTestStatusColor(pcb.testStatus)}
                    />
                  </Box>
                </Box>
              </Stack>
            </Stack>

            {/* Status Change Form */}
            {!hasValidTransitions ? (
              <Alert severity="warning">
                No valid status transitions available for this PCB. The current status (
                {pcb.status}) is a terminal state or requires specific conditions to transition.
              </Alert>
            ) : (
              <Stack spacing={2}>
                <FormControl fullWidth>
                  <InputLabel>New Status</InputLabel>
                  <Select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value as PCBStatus)}
                    label="New Status"
                  >
                    {validTransitions.map((status) => (
                      <MenuItem key={status} value={status}>
                        <Chip
                          label={status}
                          size="small"
                          color={getStatusColor(status)}
                          sx={{ mr: 1 }}
                        />
                        {status}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <TextField
                  label="Notes (Optional)"
                  multiline
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  fullWidth
                  placeholder="Add notes about this status change..."
                />

                {selectedStatus && (
                  <Alert severity="info">
                    This will transition the PCB from <strong>{pcb.status}</strong> to{' '}
                    <strong>{selectedStatus}</strong>.
                  </Alert>
                )}
              </Stack>
            )}
          </Box>
        ) : (
          <Typography color="text.secondary">No PCB selected</Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={!selectedStatus || isSubmitting || !hasValidTransitions}
        >
          {isSubmitting ? <CircularProgress size={24} /> : 'Update Status'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PCBStatusDialog;
