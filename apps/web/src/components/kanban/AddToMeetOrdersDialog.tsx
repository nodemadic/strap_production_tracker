/**
 * Add to Meet Orders Dialog
 * Story 5.6: Kanban Enhancements - AC #9
 * Shows unmet order demand by size and allows batch queuing of straps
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

interface QueueResultItem {
  size: string | null;
  count: number;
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
  // Now we track multiple demand entries per workflow (one per size)
  const [currentWorkflowDemands, setCurrentWorkflowDemands] = useState<DemandByWorkflow[]>([]);
  const [queueResults, setQueueResults] = useState<QueueResultItem[]>([]);
  const [totalQueued, setTotalQueued] = useState(0);

  useEffect(() => {
    if (open) {
      loadDemand();
    } else {
      // Reset state when dialog closes
      setError(null);
      setQueueResults([]);
      setTotalQueued(0);
    }
  }, [open, workflowId]);

  const loadDemand = async () => {
    setLoading(true);
    setError(null);
    try {
      const demandData = await orderService.getUnmetDemand();
      setDemand(demandData);

      // Find ALL demand entries for current workflow (may have multiple sizes)
      const workflowDemands = demandData.demandByWorkflow.filter(
        d => d.workflowId === workflowId
      );
      setCurrentWorkflowDemands(workflowDemands);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load demand data');
    } finally {
      setLoading(false);
    }
  };

  // Calculate total shortfall across all sizes for this workflow
  const totalShortfall = currentWorkflowDemands.reduce((sum, d) => sum + d.shortfall, 0);

  const handleQueueAllStraps = async () => {
    if (currentWorkflowDemands.length === 0 || totalShortfall <= 0) return;

    setSubmitting(true);
    setError(null);
    const results: QueueResultItem[] = [];
    let totalCount = 0;

    try {
      // Queue straps for each size with shortfall
      for (const demandItem of currentWorkflowDemands) {
        if (demandItem.shortfall > 0) {
          const result = await strapService.batchQueueStraps({
            workflowId,
            quantity: demandItem.shortfall,
            priority: 'Normal',
            notes: `Auto-queued to meet order demand${demandItem.size ? ` (Size: ${demandItem.size})` : ''}`,
            size: demandItem.size,
          });
          results.push({ size: demandItem.size, count: result.queuedCount });
          totalCount += result.queuedCount;

          // Call onSuccess for each batch to update the kanban
          onSuccess(result);
        }
      }

      setQueueResults(results);
      setTotalQueued(totalCount);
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

  const formatSize = (size: string | null) => {
    if (!size) return 'Any Size';
    return `Size ${size}`;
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
        ) : queueResults.length > 0 ? (
          <Box textAlign="center" py={2}>
            <CheckIcon color="success" sx={{ fontSize: 64, mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              Successfully Queued {totalQueued} Straps
            </Typography>
            <Box sx={{ mt: 2 }}>
              {queueResults.map((r, idx) => (
                <Typography key={idx} variant="body2" color="text.secondary">
                  {r.count} × {formatSize(r.size)}
                </Typography>
              ))}
            </Box>
          </Box>
        ) : (
          <>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Current Workflow: {workflowName}
            </Typography>

            {currentWorkflowDemands.length > 0 ? (
              <Box mb={3}>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Size</TableCell>
                        <TableCell align="right">Requested</TableCell>
                        <TableCell align="right">Allocated</TableCell>
                        <TableCell align="right">Available</TableCell>
                        <TableCell align="right">Shortfall</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {currentWorkflowDemands.map((d, idx) => (
                        <TableRow key={idx}>
                          <TableCell>
                            <Chip
                              label={formatSize(d.size)}
                              size="small"
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell align="right">{d.totalRequested}</TableCell>
                          <TableCell align="right">{d.currentlyAllocated}</TableCell>
                          <TableCell align="right">{d.availableFinished}</TableCell>
                          <TableCell align="right">
                            <Chip
                              label={d.shortfall}
                              color={d.shortfall > 0 ? 'warning' : 'success'}
                              size="small"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                      {/* Total row */}
                      <TableRow sx={{ backgroundColor: 'action.hover' }}>
                        <TableCell>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Typography fontWeight="bold">Total</Typography>
                            {totalShortfall > 0 && (
                              <WarningIcon color="warning" fontSize="small" />
                            )}
                          </Box>
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                          {currentWorkflowDemands.reduce((sum, d) => sum + d.totalRequested, 0)}
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                          {currentWorkflowDemands.reduce((sum, d) => sum + d.currentlyAllocated, 0)}
                        </TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>
                          {currentWorkflowDemands.reduce((sum, d) => sum + d.availableFinished, 0)}
                        </TableCell>
                        <TableCell align="right">
                          <Chip
                            label={totalShortfall}
                            color={totalShortfall > 0 ? 'warning' : 'success'}
                            size="small"
                            sx={{ fontWeight: 'bold' }}
                          />
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>

                {totalShortfall > 0 ? (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    Clicking "Queue All" will create {totalShortfall} new strap(s)
                    with the correct sizes to meet order demand.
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
            {demand && demand.demandByWorkflow.filter(d => d.workflowId !== workflowId).length > 0 && (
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
                        <TableCell>Size</TableCell>
                        <TableCell align="right">Shortfall</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {demand.demandByWorkflow
                        .filter(d => d.workflowId !== workflowId && d.shortfall > 0)
                        .map((d, idx) => (
                          <TableRow key={`${d.workflowId}-${d.size}-${idx}`}>
                            <TableCell>{d.workflowName}</TableCell>
                            <TableCell>{d.productLine}</TableCell>
                            <TableCell>
                              <Chip label={formatSize(d.size)} size="small" variant="outlined" />
                            </TableCell>
                            <TableCell align="right">
                              <Chip
                                label={d.shortfall}
                                color="warning"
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
          {queueResults.length > 0 ? 'Close' : 'Cancel'}
        </Button>
        {queueResults.length === 0 && totalShortfall > 0 && (
          <Tooltip title={`Create ${totalShortfall} straps (by size) to meet demand`}>
            <Button
              variant="contained"
              color="primary"
              onClick={handleQueueAllStraps}
              disabled={submitting || loading}
              startIcon={submitting ? <CircularProgress size={20} /> : <QueueIcon />}
            >
              {submitting ? 'Queuing...' : `Queue All (${totalShortfall} Straps)`}
            </Button>
          </Tooltip>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AddToMeetOrdersDialog;
