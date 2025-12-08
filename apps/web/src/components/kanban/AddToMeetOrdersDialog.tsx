/**
 * Add to Meet Orders Dialog
 * Story 5.6: Kanban Enhancements - AC #9
 * Shows unmet order demand and allows batch queuing of straps
 */

import React, { useState, useEffect } from 'react';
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  Close as CloseIcon,
  PlaylistAdd as QueueIcon,
  CheckCircle as CheckIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import { orderService } from '../../services/api/orderService';
import strapService from '../../services/api/strapService';
import type { UnmetOrderDemand, DemandByWorkflow, BatchQueueStrapsResponse } from '@shared/types';

interface AddToMeetOrdersDialogProps {
  open: boolean;
  workflowId: string;
  workflowName: string;
  onClose: () => void;
  onSuccess: (result: BatchQueueStrapsResponse) => void;
}

export const AddToMeetOrdersDialog: React.FC<AddToMeetOrdersDialogProps> = ({
  open,
  workflowId,
  workflowName,
  onClose,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demand, setDemand] = useState<UnmetOrderDemand | null>(null);
  const [currentWorkflowDemand, setCurrentWorkflowDemand] = useState<DemandByWorkflow | null>(null);
  const [queueResult, setQueueResult] = useState<BatchQueueStrapsResponse | null>(null);

  useEffect(() => {
    if (open) {
      loadDemand();
    } else {
      // Reset state when dialog closes
      setError(null);
      setQueueResult(null);
    }
  }, [open, workflowId]);

  const loadDemand = async () => {
    setLoading(true);
    setError(null);
    try {
      const demandData = await orderService.getUnmetDemand();
      setDemand(demandData);

      // Find demand for current workflow
      const workflowDemand = demandData.demandByWorkflow.find(
        d => d.workflowId === workflowId
      );
      setCurrentWorkflowDemand(workflowDemand || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load demand data');
    } finally {
      setLoading(false);
    }
  };

  const handleQueueStraps = async () => {
    if (!currentWorkflowDemand || currentWorkflowDemand.shortfall <= 0) return;

    setSubmitting(true);
    setError(null);
    try {
      const result = await strapService.batchQueueStraps({
        workflowId,
        quantity: currentWorkflowDemand.shortfall,
        priority: 'Normal',
        notes: 'Auto-queued to meet order demand',
      });
      setQueueResult(result);
      onSuccess(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to queue straps');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!submitting) {
      onClose();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: { minHeight: 300 }
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Box display="flex" alignItems="center" gap={1}>
            <QueueIcon color="primary" />
            <Typography variant="h6">Add Straps to Meet Orders</Typography>
          </Box>
          <IconButton onClick={handleClose} disabled={submitting} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {loading ? (
          <Box display="flex" justifyContent="center" alignItems="center" py={4}>
            <CircularProgress />
          </Box>
        ) : error ? (
          <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
        ) : queueResult ? (
          <Box textAlign="center" py={2}>
            <CheckIcon color="success" sx={{ fontSize: 64, mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              Successfully Queued {queueResult.queuedCount} Straps
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {queueResult.strapUids.length} straps have been created and added to the queue
              for {queueResult.workflowName}
            </Typography>
          </Box>
        ) : (
          <>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Current Workflow: {workflowName}
            </Typography>

            {currentWorkflowDemand ? (
              <Box mb={3}>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Metric</TableCell>
                        <TableCell align="right">Count</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      <TableRow>
                        <TableCell>Total Requested (Orders)</TableCell>
                        <TableCell align="right">{currentWorkflowDemand.totalRequested}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Currently Allocated</TableCell>
                        <TableCell align="right">{currentWorkflowDemand.currentlyAllocated}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Available Finished</TableCell>
                        <TableCell align="right">{currentWorkflowDemand.availableFinished}</TableCell>
                      </TableRow>
                      <TableRow sx={{ backgroundColor: 'action.hover' }}>
                        <TableCell>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Typography fontWeight="bold">Shortfall</Typography>
                            {currentWorkflowDemand.shortfall > 0 && (
                              <WarningIcon color="warning" fontSize="small" />
                            )}
                          </Box>
                        </TableCell>
                        <TableCell align="right">
                          <Chip
                            label={currentWorkflowDemand.shortfall}
                            color={currentWorkflowDemand.shortfall > 0 ? 'warning' : 'success'}
                            size="small"
                          />
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>

                {currentWorkflowDemand.shortfall > 0 ? (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    Clicking "Queue Straps" will create {currentWorkflowDemand.shortfall} new strap(s)
                    in the first step of the workflow to help meet order demand.
                  </Alert>
                ) : (
                  <Alert severity="success" sx={{ mt: 2 }}>
                    No shortfall - all order demand for this workflow can be met with
                    current inventory and in-progress straps.
                  </Alert>
                )}
              </Box>
            ) : (
              <Alert severity="info">
                No order demand found for this workflow. Orders may not require products
                from this workflow, or all demand has already been met.
              </Alert>
            )}

            {/* Show other workflows with demand if any */}
            {demand && demand.demandByWorkflow.length > 1 && (
              <Box mt={3}>
                <Typography variant="subtitle2" gutterBottom>
                  Demand for Other Workflows:
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Workflow</TableCell>
                        <TableCell>Product Line</TableCell>
                        <TableCell align="right">Shortfall</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {demand.demandByWorkflow
                        .filter(d => d.workflowId !== workflowId)
                        .map(d => (
                          <TableRow key={d.workflowId}>
                            <TableCell>{d.workflowName}</TableCell>
                            <TableCell>{d.productLine}</TableCell>
                            <TableCell align="right">
                              <Chip
                                label={d.shortfall}
                                color={d.shortfall > 0 ? 'warning' : 'success'}
                                size="small"
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            )}
          </>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={submitting}>
          {queueResult ? 'Close' : 'Cancel'}
        </Button>
        {!queueResult && currentWorkflowDemand && currentWorkflowDemand.shortfall > 0 && (
          <Tooltip title={`Create ${currentWorkflowDemand.shortfall} straps to meet demand`}>
            <Button
              variant="contained"
              color="primary"
              onClick={handleQueueStraps}
              disabled={submitting || loading}
              startIcon={submitting ? <CircularProgress size={20} /> : <QueueIcon />}
            >
              {submitting ? 'Queuing...' : `Queue ${currentWorkflowDemand.shortfall} Straps`}
            </Button>
          </Tooltip>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AddToMeetOrdersDialog;
