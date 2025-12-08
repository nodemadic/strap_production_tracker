/**
 * Completion Metrics Display Component
 * Story 4.5: Strap Completion and Inventory Entry
 * AC #6: Completion metrics updated for reporting
 */

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  LinearProgress,
} from '@mui/material';
import { CompletionMetrics } from '@strap-tracker/shared/types';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

interface CompletionMetricsDialogProps {
  metrics: CompletionMetrics;
  strapUid: string;
  open: boolean;
  onClose: () => void;
}

function formatDuration(ms: number): string {
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((ms % (1000 * 60)) / 1000);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  } else {
    return `${seconds}s`;
  }
}

export default function CompletionMetricsDialog({
  metrics,
  strapUid,
  open,
  onClose,
}: CompletionMetricsDialogProps) {
  // Calculate max duration for progress bar scaling
  const maxStepDuration = Math.max(...metrics.stepDurations.map(s => s.durationMs));

  const handleExport = () => {
    // Create CSV export
    const csvContent = [
      ['Strap UID', strapUid],
      ['Total Duration (ms)', metrics.totalDurationMs.toString()],
      ['Total Duration', formatDuration(metrics.totalDurationMs)],
      [],
      ['Step Metrics'],
      ['Step Index', 'Step Name', 'Duration (ms)', 'Duration', 'Is Bottleneck'],
      ...metrics.stepDurations.map(step => [
        step.stepIndex.toString(),
        step.stepName,
        step.durationMs.toString(),
        formatDuration(step.durationMs),
        metrics.bottleneckSteps.includes(step.stepIndex) ? 'Yes' : 'No',
      ]),
      [],
      ['Resource Consumption'],
      ['Component ID', 'Component Name', 'Quantity'],
      ...metrics.resourcesConsumed.map(resource => [
        resource.componentId,
        resource.componentName,
        resource.quantity.toString(),
      ]),
    ].map(row => row.join(',')).join('\n');

    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `strap-${strapUid}-metrics.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      aria-labelledby="metrics-dialog-title"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle id="metrics-dialog-title">
        Completion Metrics - {strapUid}
      </DialogTitle>

      <DialogContent>
        {/* Total Duration Summary */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Total Production Duration
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <CheckCircleIcon color="success" fontSize="large" />
            <Box>
              <Typography variant="h4" color="primary">
                {formatDuration(metrics.totalDurationMs)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                ({metrics.totalDurationMs.toLocaleString()} milliseconds)
              </Typography>
            </Box>
          </Box>
        </Box>

        <Divider sx={{ my: 3 }} />

        {/* Step Durations */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Per-Step Durations
          </Typography>

          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="step durations table">
              <TableHead>
                <TableRow>
                  <TableCell><strong>Step</strong></TableCell>
                  <TableCell><strong>Duration</strong></TableCell>
                  <TableCell><strong>Progress</strong></TableCell>
                  <TableCell align="center"><strong>Status</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {metrics.stepDurations.map((step) => {
                  const isBottleneck = metrics.bottleneckSteps.includes(step.stepIndex);
                  const percentage = (step.durationMs / maxStepDuration) * 100;

                  return (
                    <TableRow key={step.stepIndex}>
                      <TableCell>
                        <Typography variant="body2">
                          <strong>Step {step.stepIndex}:</strong> {step.stepName}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {formatDuration(step.durationMs)}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ width: '40%' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ width: '100%' }}>
                            <LinearProgress
                              variant="determinate"
                              value={percentage}
                              color={isBottleneck ? 'warning' : 'primary'}
                              sx={{ height: 8, borderRadius: 1 }}
                            />
                          </Box>
                          <Typography variant="caption" color="text.secondary">
                            {percentage.toFixed(0)}%
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell align="center">
                        {isBottleneck && (
                          <Chip
                            icon={<WarningAmberIcon />}
                            label="Bottleneck"
                            color="warning"
                            size="small"
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {metrics.bottleneckSteps.length > 0 && (
            <Box sx={{ mt: 2, p: 2, bgcolor: 'warning.light', borderRadius: 1 }}>
              <Typography variant="body2" color="warning.dark">
                <strong>Bottleneck Analysis:</strong> {metrics.bottleneckSteps.length} step(s)
                identified as bottlenecks. Consider optimizing these steps for future production.
              </Typography>
            </Box>
          )}
        </Box>

        <Divider sx={{ my: 3 }} />

        {/* Resource Consumption */}
        <Box>
          <Typography variant="h6" gutterBottom>
            Resource Consumption Summary
          </Typography>

          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="resource consumption table">
              <TableHead>
                <TableRow>
                  <TableCell><strong>Component ID</strong></TableCell>
                  <TableCell><strong>Component Name</strong></TableCell>
                  <TableCell align="right"><strong>Quantity Used</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {metrics.resourcesConsumed.map((resource) => (
                  <TableRow key={resource.componentId}>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {resource.componentId}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {resource.componentName}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Chip
                        label={resource.quantity}
                        size="small"
                        color="primary"
                        variant="outlined"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {metrics.resourcesConsumed.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              No resource consumption data available.
            </Typography>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleExport} variant="outlined">
          Export CSV
        </Button>
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
