/**
 * Workflow Metrics Component
 * Story 4.5.2: Dashboard & Production Page Enhancements - Phase 3
 * Displays planning bucket and in-production counts per workflow (AC #4, #5, #6, #10)
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  CircularProgress,
  Alert,
  IconButton,
  Chip,
  Stack,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import BuildIcon from '@mui/icons-material/Build';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { productionService } from '@/services/api/productionService';
import { useProductionUpdates } from '@/hooks/useProductionUpdates';
import type { WorkflowProductionMetrics } from '@strap-tracker/shared/types';

interface WorkflowMetricsProps {
  /**
   * Optional: Show metrics for a specific workflow only
   */
  workflowId?: string;
  /**
   * Compact mode for smaller displays
   */
  compact?: boolean;
}

/**
 * Story 4.5.2 - Phase 3: AC #4, #5, #6, #10
 */
export const WorkflowMetrics: React.FC<WorkflowMetricsProps> = ({
  workflowId,
  compact = false,
}) => {
  const [metrics, setMetrics] = useState<WorkflowProductionMetrics[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // Fetch metrics
  const fetchMetrics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await productionService.getProductionMetrics();

      // Filter by workflowId if provided
      const filteredMetrics = workflowId
        ? response.metrics.filter((m) => m.workflowId === workflowId)
        : response.metrics;

      setMetrics(filteredMetrics);
      setLastUpdate(new Date(response.timestamp));
    } catch (err: any) {
      console.error('Error fetching production metrics:', err);
      setError(
        err.response?.data?.error?.message ||
        'Failed to fetch production metrics'
      );
    } finally {
      setLoading(false);
    }
  }, [workflowId]);

  // Fetch on mount
  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  // Real-time updates (AC #6) - Story 4.5.2 Phase 4
  useProductionUpdates({
    workflowId,
    enabled: true,
    onStrapMoved: fetchMetrics, // Refresh when straps move between columns
    onStrapCompleted: fetchMetrics, // Refresh when straps complete
    onStrapCreated: fetchMetrics, // Refresh when new straps are created
  });

  // Loading state
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" p={2}>
        <CircularProgress size={compact ? 20 : 40} />
      </Box>
    );
  }

  // Error state
  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    );
  }

  // Compact mode - single row
  if (compact) {
    const totalPlanning = metrics.reduce((sum, m) => sum + m.planningBucketCount, 0);
    const totalInProduction = metrics.reduce((sum, m) => sum + m.inProductionCount, 0);
    const totalCompleted = metrics.reduce((sum, m) => sum + (m.completedCount || 0), 0);

    return (
      <Box sx={{ p: 1 }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <Chip
            icon={<PlaylistAddCheckIcon />}
            label={`Planning: ${totalPlanning}`}
            color="info"
            size="small"
          />
          <Chip
            icon={<BuildIcon />}
            label={`In Production: ${totalInProduction}`}
            color="warning"
            size="small"
          />
          <Chip
            icon={<CheckCircleIcon />}
            label={`Completed: ${totalCompleted}`}
            color="success"
            size="small"
          />
          <IconButton size="small" onClick={fetchMetrics} title="Refresh metrics">
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Stack>
        {lastUpdate && (
          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
            Last updated: {lastUpdate.toLocaleTimeString()}
          </Typography>
        )}
      </Box>
    );
  }

  // Full mode - cards for each workflow
  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h6">Production Metrics</Typography>
        <IconButton onClick={fetchMetrics} title="Refresh metrics">
          <RefreshIcon />
        </IconButton>
      </Box>

      <Grid container spacing={2}>
        {metrics.map((workflow) => (
          <Grid item xs={12} md={6} lg={4} key={workflow.workflowId}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom noWrap>
                  {workflow.workflowName}
                </Typography>
                <Typography variant="caption" color="text.secondary" gutterBottom>
                  {workflow.productLine}
                </Typography>

                <Stack spacing={1.5} sx={{ mt: 2 }}>
                  {/* Planning Bucket Count (AC #4, #7) */}
                  <Box display="flex" justifyContent="space-between" alignItems="center">
                    <Stack direction="row" spacing={1} alignItems="center">
                      <PlaylistAddCheckIcon color="info" fontSize="small" />
                      <Typography variant="body2">Planning</Typography>
                    </Stack>
                    <Chip
                      label={workflow.planningBucketCount}
                      color="info"
                      size="small"
                    />
                  </Box>

                  {/* In-Production Count (AC #5, #8) */}
                  <Box display="flex" justifyContent="space-between" alignItems="center">
                    <Stack direction="row" spacing={1} alignItems="center">
                      <BuildIcon color="warning" fontSize="small" />
                      <Typography variant="body2">In Production</Typography>
                    </Stack>
                    <Chip
                      label={workflow.inProductionCount}
                      color="warning"
                      size="small"
                    />
                  </Box>

                  {/* Completed Count (optional) */}
                  {workflow.completedCount !== undefined && (
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                      <Stack direction="row" spacing={1} alignItems="center">
                        <CheckCircleIcon color="success" fontSize="small" />
                        <Typography variant="body2">Completed</Typography>
                      </Stack>
                      <Chip
                        label={workflow.completedCount}
                        color="success"
                        size="small"
                      />
                    </Box>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {lastUpdate && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 2, display: 'block' }}>
          Last updated: {lastUpdate.toLocaleString()}
        </Typography>
      )}
    </Box>
  );
};
