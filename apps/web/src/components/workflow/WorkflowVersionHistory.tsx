/**
 * Workflow Version History Component
 * Story 3.5: Workflow Library Management
 * Displays version timeline with rollback capability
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
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  TimelineOppositeContent,
  Paper,
  Alert,
  CircularProgress,
  IconButton,
  Chip,
  Divider,
} from '@mui/material';
import {
  Close as CloseIcon,
  Restore as RestoreIcon,
  CheckCircle as CheckCircleIcon,
  Pending as PendingIcon,
  Code as CodeIcon,
} from '@mui/icons-material';
import { useWorkflowStore } from '@/stores/workflowStore';
import * as workflowService from '@/services/api/workflowService';
import type { WorkflowVersion } from '@shared/types/workflow';

interface WorkflowVersionHistoryProps {
  workflowId: string;
  workflowName: string;
  open: boolean;
  onClose: () => void;
  onRollbackSuccess?: () => void;
}

export const WorkflowVersionHistory: React.FC<WorkflowVersionHistoryProps> = ({
  workflowId,
  workflowName,
  open,
  onClose,
  onRollbackSuccess,
}) => {
  const { versionHistory, setVersionHistory } = useWorkflowStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rollbackVersion, setRollbackVersion] = useState<number | null>(null);
  const [rollbackLoading, setRollbackLoading] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  const versions = versionHistory[workflowId] || [];

  useEffect(() => {
    if (open && !versions.length) {
      loadVersionHistory();
    }
  }, [open, workflowId]);

  const loadVersionHistory = async () => {
    try {
      setLoading(true);
      setError(null);
      const history = await workflowService.getVersionHistory(workflowId);
      setVersionHistory(workflowId, history);
    } catch (err: any) {
      setError(err.message || 'Failed to load version history');
    } finally {
      setLoading(false);
    }
  };

  const handleRollbackClick = (version: number) => {
    setRollbackVersion(version);
    setShowConfirmDialog(true);
  };

  const handleRollbackConfirm = async () => {
    if (rollbackVersion === null) return;

    try {
      setRollbackLoading(true);
      setError(null);
      await workflowService.rollbackWorkflow(workflowId, rollbackVersion);
      setShowConfirmDialog(false);
      onRollbackSuccess?.();
      onClose();
    } catch (err: any) {
      if (err.message?.includes('403') || err.message?.toLowerCase().includes('permission')) {
        setError('You do not have permission to rollback this workflow. Only the workflow owner or an admin can perform this action.');
      } else {
        setError(err.message || 'Failed to rollback workflow');
      }
      setShowConfirmDialog(false);
    } finally {
      setRollbackLoading(false);
    }
  };

  const handleRollbackCancel = () => {
    setShowConfirmDialog(false);
    setRollbackVersion(null);
  };

  const getVersionLabel = (version: WorkflowVersion, index: number) => {
    if (index === 0) {
      return 'Current';
    }
    return `v${version.version}`;
  };

  const getTimelineDotColor = (index: number) => {
    if (index === 0) return 'primary';
    return 'grey';
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="h6">Version History</Typography>
              <Typography variant="body2" color="text.secondary">
                {workflowName}
              </Typography>
            </Box>
            <IconButton onClick={onClose} size="small">
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>

        <DialogContent dividers>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : versions.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Typography color="text.secondary">
                No version history available
              </Typography>
            </Box>
          ) : (
            <Timeline position="right">
              {versions.map((version, index) => (
                <TimelineItem key={version.id}>
                  <TimelineOppositeContent color="text.secondary" sx={{ flex: 0.3 }}>
                    <Typography variant="body2">
                      {new Date(version.createdAt).toLocaleDateString()}
                    </Typography>
                    <Typography variant="caption">
                      {new Date(version.createdAt).toLocaleTimeString()}
                    </Typography>
                  </TimelineOppositeContent>

                  <TimelineSeparator>
                    <TimelineDot color={getTimelineDotColor(index)}>
                      {index === 0 ? <CheckCircleIcon /> : <PendingIcon />}
                    </TimelineDot>
                    {index < versions.length - 1 && <TimelineConnector />}
                  </TimelineSeparator>

                  <TimelineContent>
                    <Paper elevation={2} sx={{ p: 2, mb: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                        <Box>
                          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5 }}>
                            <Typography variant="subtitle1" fontWeight="bold">
                              {getVersionLabel(version, index)}
                            </Typography>
                            {index === 0 && (
                              <Chip label="Current" size="small" color="primary" />
                            )}
                          </Box>
                          <Typography variant="body2" color="text.secondary">
                            Created by: {version.createdBy || 'Unknown'}
                          </Typography>
                        </Box>

                        {index > 0 && (
                          <Button
                            size="small"
                            startIcon={<RestoreIcon />}
                            onClick={() => handleRollbackClick(version.version)}
                            disabled={rollbackLoading}
                          >
                            Rollback
                          </Button>
                        )}
                      </Box>

                      {version.changes && (
                        <Typography variant="body2" sx={{ mt: 1 }}>
                          {version.changes}
                        </Typography>
                      )}
                    </Paper>
                  </TimelineContent>
                </TimelineItem>
              ))}
            </Timeline>
          )}
        </DialogContent>

        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Rollback Confirmation Dialog */}
      <Dialog
        open={showConfirmDialog}
        onClose={handleRollbackCancel}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Confirm Rollback</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            This will create a new version based on version {rollbackVersion}. The current version will be preserved in history.
          </Alert>
          <Typography variant="body2">
            Are you sure you want to rollback <strong>{workflowName}</strong> to version {rollbackVersion}?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            This action will:
          </Typography>
          <Box component="ul" sx={{ mt: 1, pl: 2 }}>
            <li>
              <Typography variant="body2" color="text.secondary">
                Create a new version with the configuration from v{rollbackVersion}
              </Typography>
            </li>
            <li>
              <Typography variant="body2" color="text.secondary">
                Preserve all existing versions in history
              </Typography>
            </li>
            <li>
              <Typography variant="body2" color="text.secondary">
                Update the workflow to the new version
              </Typography>
            </li>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleRollbackCancel} disabled={rollbackLoading}>
            Cancel
          </Button>
          <Button
            onClick={handleRollbackConfirm}
            variant="contained"
            color="warning"
            disabled={rollbackLoading}
            startIcon={rollbackLoading ? <CircularProgress size={16} /> : <RestoreIcon />}
          >
            {rollbackLoading ? 'Rolling back...' : 'Rollback'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default WorkflowVersionHistory;
