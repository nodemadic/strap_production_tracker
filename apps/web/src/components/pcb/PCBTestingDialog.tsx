/**
 * PCB Testing Dialog Component
 * Story 2.6: PCB Testing Dialog - AC #1, #2, #3, #4, #5
 *
 * Displays PCB details and allows recording test results (Pass/Fail)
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
  Divider,
  Stack,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import type { PCB, PCBStatus, TestStatus } from '@shared/types';
import { pcbService } from '@/services/api/pcbService';

interface PCBTestingDialogProps {
  open: boolean;
  onClose: () => void;
  pcb: PCB | null;
  onSuccess: () => void;
}

/**
 * Status color mapping for PCB status chips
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

/**
 * Check if PCB can have test recorded (Flashed status + Pending testStatus)
 */
const canRecordTest = (pcb: PCB | null): boolean => {
  if (!pcb) return false;
  return pcb.status === 'Flashed' && pcb.testStatus === 'Pending';
};

export const PCBTestingDialog: React.FC<PCBTestingDialogProps> = ({
  open,
  onClose,
  pcb,
  onSuccess,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTestResult = async (result: 'Pass' | 'Fail') => {
    if (!pcb) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await pcbService.recordTestResult(pcb.id, result);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(
        err.response?.data?.error?.message || err.message || 'Failed to record test result'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setError(null);
      onClose();
    }
  };

  const isTestable = canRecordTest(pcb);

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Record PCB Test Result</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {pcb ? (
          <Box>
            {/* PCB Details */}
            <Stack spacing={2}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Serial Number
                </Typography>
                <Typography variant="h6" fontFamily="monospace" fontWeight="bold">
                  {pcb.serialNumber}
                </Typography>
              </Box>

              <Divider />

              <Stack direction="row" spacing={2} flexWrap="wrap">
                <Box sx={{ minWidth: 120 }}>
                  <Typography variant="caption" color="text.secondary">
                    Status
                  </Typography>
                  <Box mt={0.5}>
                    <Chip
                      label={pcb.status}
                      size="small"
                      color={getStatusColor(pcb.status)}
                    />
                  </Box>
                </Box>

                <Box sx={{ minWidth: 120 }}>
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

              <Divider />

              <Box>
                <Typography variant="caption" color="text.secondary">
                  Component
                </Typography>
                <Typography variant="body1">
                  {pcb.component
                    ? `${pcb.component.sku} - ${pcb.component.name}`
                    : 'N/A'}
                </Typography>
              </Box>

              <Box>
                <Typography variant="caption" color="text.secondary">
                  Firmware Version
                </Typography>
                <Typography variant="body1" fontFamily="monospace">
                  {pcb.firmwareVersion || 'N/A'}
                </Typography>
              </Box>

              <Stack direction="row" spacing={2}>
                <Box sx={{ minWidth: 150 }}>
                  <Typography variant="caption" color="text.secondary">
                    Flashed At
                  </Typography>
                  <Typography variant="body2">
                    {pcb.flashedAt
                      ? new Date(pcb.flashedAt).toLocaleString()
                      : 'N/A'}
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Flashed By
                  </Typography>
                  <Typography variant="body2">{pcb.flashedBy || 'N/A'}</Typography>
                </Box>
              </Stack>
            </Stack>

            <Divider sx={{ my: 3 }} />

            {/* Test Action Buttons */}
            {!isTestable && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Test results can only be recorded for PCBs with status "Flashed" and test status
                "Pending".
              </Alert>
            )}

            <Stack direction="row" spacing={2} justifyContent="center">
              <Button
                variant="contained"
                color="success"
                size="large"
                startIcon={
                  isSubmitting ? <CircularProgress size={20} color="inherit" /> : <CheckCircleIcon />
                }
                onClick={() => handleTestResult('Pass')}
                disabled={!isTestable || isSubmitting}
                sx={{ minWidth: 150 }}
              >
                Test Passed
              </Button>

              <Button
                variant="contained"
                color="error"
                size="large"
                startIcon={
                  isSubmitting ? <CircularProgress size={20} color="inherit" /> : <CancelIcon />
                }
                onClick={() => handleTestResult('Fail')}
                disabled={!isTestable || isSubmitting}
                sx={{ minWidth: 150 }}
              >
                Test Failed
              </Button>
            </Stack>
          </Box>
        ) : (
          <Typography color="text.secondary">No PCB selected</Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isSubmitting}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PCBTestingDialog;
