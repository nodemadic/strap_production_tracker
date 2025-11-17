/**
 * Dry-Run Debugger Component
 * Story 3.4: Workflow Validation and Testing (AC #2, #4)
 * Step-by-step execution visualizer with state tracking
 */

import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Card,
  CardContent,
  IconButton,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  AlertTitle,
  CircularProgress,
  Tooltip,
} from '@mui/material';
import {
  PlayArrow as PlayArrowIcon,
  Pause as PauseIcon,
  SkipNext as SkipNextIcon,
  SkipPrevious as SkipPreviousIcon,
  Replay as ReplayIcon,
  Timeline as TimelineIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import type { DryRunResult, StepSnapshot } from '@shared/types/workflow';

interface DryRunDebuggerProps {
  dryRunResult: DryRunResult | null;
  isRunning: boolean;
  onExecute: () => void;
}

export const DryRunDebugger: React.FC<DryRunDebuggerProps> = ({
  dryRunResult,
  isRunning,
  onExecute,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1000); // milliseconds

  useEffect(() => {
    if (!dryRunResult || !isPlaying) return;

    if (currentStepIndex >= dryRunResult.executionTrace.length - 1) {
      setIsPlaying(false);
      return;
    }

    const timer = setTimeout(() => {
      setCurrentStepIndex((prev) => prev + 1);
    }, playbackSpeed);

    return () => clearTimeout(timer);
  }, [isPlaying, currentStepIndex, dryRunResult, playbackSpeed]);

  useEffect(() => {
    // Reset to first step when new dry-run result arrives
    if (dryRunResult) {
      setCurrentStepIndex(0);
      setIsPlaying(false);
    }
  }, [dryRunResult]);

  const handlePlay = () => {
    if (currentStepIndex >= dryRunResult!.executionTrace.length - 1) {
      setCurrentStepIndex(0);
    }
    setIsPlaying(true);
  };

  const handlePause = () => {
    setIsPlaying(false);
  };

  const handleNext = () => {
    if (currentStepIndex < dryRunResult!.executionTrace.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
      setIsPlaying(false);
    }
  };

  const handlePrevious = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
      setIsPlaying(false);
    }
  };

  const handleReplay = () => {
    setCurrentStepIndex(0);
    setIsPlaying(false);
  };

  const formatTimestamp = (date: Date) => {
    return new Date(date).toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
    });
  };

  const renderInventoryState = (snapshot: StepSnapshot) => {
    const inventoryEntries = Object.entries(snapshot.inventoryState);

    if (inventoryEntries.length === 0) {
      return (
        <Typography variant="body2" color="text.secondary">
          No inventory changes
        </Typography>
      );
    }

    return (
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Component ID</TableCell>
              <TableCell align="right">Quantity</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {inventoryEntries.map(([componentId, quantity]) => (
              <TableRow key={componentId}>
                <TableCell>{componentId}</TableCell>
                <TableCell align="right">{quantity}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  const renderStrapState = (snapshot: StepSnapshot) => {
    const { strapState } = snapshot;

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Chip label={`Step: ${strapState.currentStepIndex}`} size="small" color="primary" />
          <Chip label={`Status: ${strapState.status}`} size="small" color="info" />
          <Chip
            label={strapState.pcbAssigned ? 'PCB Assigned' : 'No PCB'}
            size="small"
            color={strapState.pcbAssigned ? 'success' : 'default'}
          />
          <Chip label={`Components: ${strapState.components.length}`} size="small" />
        </Box>
      </Box>
    );
  };

  const renderPerformanceMetrics = (snapshot: StepSnapshot) => {
    const { performanceMetrics } = snapshot;

    return (
      <Box sx={{ display: 'flex', gap: 2 }}>
        <Chip
          label={`Execution Time: ${performanceMetrics.executionTime}ms`}
          size="small"
          color={performanceMetrics.executionTime > 500 ? 'warning' : 'default'}
        />
        <Chip
          label={`Complexity Score: ${performanceMetrics.complexityScore}`}
          size="small"
          color={performanceMetrics.complexityScore > 5 ? 'warning' : 'default'}
        />
      </Box>
    );
  };

  if (!dryRunResult) {
    return (
      <Paper elevation={2} sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" fontWeight="bold">
            Dry-Run Debugger
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={isRunning ? <CircularProgress size={20} color="inherit" /> : <PlayArrowIcon />}
            onClick={onExecute}
            disabled={isRunning}
          >
            {isRunning ? 'Executing...' : 'Execute Dry-Run'}
          </Button>
        </Box>
        <Alert severity="info">
          <AlertTitle>No Dry-Run Results</AlertTitle>
          Click "Execute Dry-Run" to simulate workflow execution and view step-by-step debugging.
        </Alert>
      </Paper>
    );
  }

  const currentSnapshot = dryRunResult.executionTrace[currentStepIndex];

  return (
    <Paper elevation={2} sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" fontWeight="bold">
          Dry-Run Debugger
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Tooltip title="Replay from start">
            <IconButton onClick={handleReplay} size="small" disabled={isPlaying}>
              <ReplayIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Previous step">
            <IconButton onClick={handlePrevious} size="small" disabled={currentStepIndex === 0 || isPlaying}>
              <SkipPreviousIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title={isPlaying ? 'Pause' : 'Play'}>
            <IconButton
              onClick={isPlaying ? handlePause : handlePlay}
              size="small"
              color="primary"
              disabled={currentStepIndex >= dryRunResult.executionTrace.length - 1 && !isPlaying}
            >
              {isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Next step">
            <IconButton
              onClick={handleNext}
              size="small"
              disabled={currentStepIndex >= dryRunResult.executionTrace.length - 1 || isPlaying}
            >
              <SkipNextIcon />
            </IconButton>
          </Tooltip>
          <Button variant="outlined" size="small" startIcon={<PlayArrowIcon />} onClick={onExecute} disabled={isRunning}>
            Re-run
          </Button>
        </Box>
      </Box>

      {/* Summary */}
      <Box sx={{ mb: 3 }}>
        {dryRunResult.success ? (
          <Alert severity="success" icon={<TimelineIcon />}>
            <AlertTitle>Execution Successful</AlertTitle>
            Total execution time: {dryRunResult.totalExecutionTime}ms | Steps: {dryRunResult.executionTrace.length}
          </Alert>
        ) : (
          <Alert severity="error">
            <AlertTitle>Execution Failed</AlertTitle>
            {dryRunResult.errors.length > 0 && (
              <ul>
                {dryRunResult.errors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}
      </Box>

      {/* Step-by-step visualization */}
      <Stepper activeStep={currentStepIndex} orientation="vertical">
        {dryRunResult.executionTrace.map((snapshot, index) => (
          <Step key={index}>
            <StepLabel
              optional={
                <Typography variant="caption" color="text.secondary">
                  {formatTimestamp(snapshot.timestamp)}
                </Typography>
              }
            >
              {snapshot.stepName}
            </StepLabel>
            <StepContent>
              {index === currentStepIndex && (
                <Card variant="outlined" sx={{ mt: 1 }}>
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {/* Performance Metrics */}
                      <Box>
                        <Typography variant="subtitle2" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <InfoIcon fontSize="small" />
                          Performance Metrics
                        </Typography>
                        {renderPerformanceMetrics(snapshot)}
                      </Box>

                      {/* Strap State */}
                      <Box>
                        <Typography variant="subtitle2" gutterBottom>
                          Strap State
                        </Typography>
                        {renderStrapState(snapshot)}
                      </Box>

                      {/* Inventory State */}
                      <Box>
                        <Typography variant="subtitle2" gutterBottom>
                          Inventory State
                        </Typography>
                        {renderInventoryState(snapshot)}
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              )}
            </StepContent>
          </Step>
        ))}
      </Stepper>

      {/* Navigation info */}
      <Box sx={{ mt: 2, textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          Step {currentStepIndex + 1} of {dryRunResult.executionTrace.length}
        </Typography>
      </Box>
    </Paper>
  );
};

export default DryRunDebugger;
