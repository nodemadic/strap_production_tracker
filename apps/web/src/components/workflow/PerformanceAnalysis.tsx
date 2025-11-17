/**
 * Performance Analysis Component
 * Story 3.4: Workflow Validation and Testing (AC #5)
 * Visualize step execution times and identify bottlenecks
 */

import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Alert,
  AlertTitle,
  Card,
  CardContent,
  Chip,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  LinearProgress,
  Divider,
} from '@mui/material';
import {
  Speed as SpeedIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  TrendingUp as TrendingUpIcon,
  Timer as TimerIcon,
  ErrorOutline as ErrorOutlineIcon,
} from '@mui/icons-material';
import type { DryRunResult } from '@shared/types/workflow';

interface PerformanceAnalysisProps {
  dryRunResult: DryRunResult | null;
}

export const PerformanceAnalysis: React.FC<PerformanceAnalysisProps> = ({ dryRunResult }) => {
  if (!dryRunResult) {
    return (
      <Paper elevation={2} sx={{ p: 3 }}>
        <Typography variant="h6" fontWeight="bold" gutterBottom>
          Performance Analysis
        </Typography>
        <Alert severity="info">
          <AlertTitle>No Performance Data</AlertTitle>
          Execute a dry-run to view performance analysis and bottleneck identification.
        </Alert>
      </Paper>
    );
  }

  const { executionTrace, totalExecutionTime, performanceAnalysis } = dryRunResult;

  // Calculate max execution time for bar chart scaling
  const maxExecutionTime = Math.max(...executionTrace.map((step) => step.performanceMetrics.executionTime));

  // Identify slow steps (> 500ms or > 50% of max)
  const slowSteps = executionTrace.filter(
    (step) => step.performanceMetrics.executionTime > 500 || step.performanceMetrics.executionTime > maxExecutionTime * 0.5
  );

  // Calculate average execution time
  const avgExecutionTime = executionTrace.reduce((sum, step) => sum + step.performanceMetrics.executionTime, 0) / executionTrace.length;

  const getExecutionTimeColor = (time: number) => {
    if (time > 500) return 'error';
    if (time > 200) return 'warning';
    return 'success';
  };

  const renderStepExecutionTimes = () => {
    return (
      <List>
        {executionTrace.map((step, index) => {
          const executionTime = step.performanceMetrics.executionTime;
          const percentOfMax = (executionTime / maxExecutionTime) * 100;
          const isSlow = executionTime > 500 || executionTime > maxExecutionTime * 0.5;

          return (
            <React.Fragment key={index}>
              <ListItem alignItems="flex-start">
                <ListItemIcon sx={{ minWidth: 40 }}>
                  {isSlow ? <WarningIcon color="warning" /> : <CheckCircleIcon color="success" />}
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="body2" fontWeight="medium">
                        {step.stepName}
                      </Typography>
                      <Chip
                        label={`${executionTime}ms`}
                        size="small"
                        color={getExecutionTimeColor(executionTime)}
                        icon={<TimerIcon />}
                      />
                    </Box>
                  }
                  secondary={
                    <Box sx={{ width: '100%' }}>
                      <LinearProgress
                        variant="determinate"
                        value={percentOfMax}
                        color={getExecutionTimeColor(executionTime)}
                        sx={{ height: 8, borderRadius: 1 }}
                      />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">
                          Step {index + 1}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {percentOfMax.toFixed(1)}% of max
                        </Typography>
                      </Box>
                    </Box>
                  }
                />
              </ListItem>
              {index < executionTrace.length - 1 && <Divider component="li" />}
            </React.Fragment>
          );
        })}
      </List>
    );
  };

  const renderBottlenecks = () => {
    if (performanceAnalysis.bottlenecks.length === 0) {
      return (
        <Alert severity="success" icon={<CheckCircleIcon />}>
          <AlertTitle>No Bottlenecks Detected</AlertTitle>
          All steps executed within acceptable time limits.
        </Alert>
      );
    }

    return (
      <List>
        {performanceAnalysis.bottlenecks.map((bottleneck, index) => (
          <React.Fragment key={index}>
            <ListItem alignItems="flex-start">
              <ListItemIcon sx={{ minWidth: 40 }}>
                <ErrorOutlineIcon color="error" />
              </ListItemIcon>
              <ListItemText
                primary={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="body2" fontWeight="medium">
                      Step {bottleneck.stepIndex + 1}
                    </Typography>
                    <Chip label={`${bottleneck.executionTime}ms`} size="small" color="error" />
                  </Box>
                }
                secondary={
                  <Typography variant="body2" color="text.secondary">
                    {bottleneck.reason}
                  </Typography>
                }
              />
            </ListItem>
            {index < performanceAnalysis.bottlenecks.length - 1 && <Divider component="li" />}
          </React.Fragment>
        ))}
      </List>
    );
  };

  const renderRecommendations = () => {
    const recommendations: string[] = [];

    if (performanceAnalysis.bottlenecks.length > 0) {
      recommendations.push('Review and optimize bottleneck steps to improve overall workflow performance');
    }

    if (slowSteps.length > executionTrace.length * 0.3) {
      recommendations.push('More than 30% of steps are slow - consider simplifying complex formulas or reducing inventory checks');
    }

    if (totalExecutionTime > 5000) {
      recommendations.push('Total execution time exceeds 5 seconds - consider breaking workflow into smaller steps');
    }

    const highComplexitySteps = executionTrace.filter((step) => step.performanceMetrics.complexityScore > 5);
    if (highComplexitySteps.length > 0) {
      recommendations.push(`${highComplexitySteps.length} step(s) have high complexity - simplify validation rules or formulas`);
    }

    if (recommendations.length === 0) {
      recommendations.push('Workflow performance is optimal - no recommendations at this time');
    }

    return (
      <List dense>
        {recommendations.map((recommendation, index) => (
          <ListItem key={index}>
            <ListItemIcon sx={{ minWidth: 40 }}>
              <TrendingUpIcon color={recommendations.length === 1 ? 'success' : 'primary'} />
            </ListItemIcon>
            <ListItemText
              primary={<Typography variant="body2">{recommendation}</Typography>}
            />
          </ListItem>
        ))}
      </List>
    );
  };

  return (
    <Paper elevation={2} sx={{ p: 3 }}>
      <Typography variant="h6" fontWeight="bold" gutterBottom>
        Performance Analysis
      </Typography>

      {/* Summary Statistics */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Card variant="outlined" sx={{ flex: 1, minWidth: 200 }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <TimerIcon color="primary" />
              <Typography variant="subtitle2" color="text.secondary">
                Total Time
              </Typography>
            </Box>
            <Typography variant="h5" fontWeight="bold">
              {totalExecutionTime}ms
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Estimated: {performanceAnalysis.estimatedTotalTime}ms
            </Typography>
          </CardContent>
        </Card>

        <Card variant="outlined" sx={{ flex: 1, minWidth: 200 }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <SpeedIcon color="primary" />
              <Typography variant="subtitle2" color="text.secondary">
                Average Step Time
              </Typography>
            </Box>
            <Typography variant="h5" fontWeight="bold">
              {avgExecutionTime.toFixed(1)}ms
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {executionTrace.length} steps total
            </Typography>
          </CardContent>
        </Card>

        <Card variant="outlined" sx={{ flex: 1, minWidth: 200 }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <WarningIcon color={performanceAnalysis.bottlenecks.length > 0 ? 'error' : 'success'} />
              <Typography variant="subtitle2" color="text.secondary">
                Bottlenecks
              </Typography>
            </Box>
            <Typography variant="h5" fontWeight="bold">
              {performanceAnalysis.bottlenecks.length}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {slowSteps.length} slow steps detected
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {/* Step Execution Times */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
          Step Execution Times
        </Typography>
        <Card variant="outlined">{renderStepExecutionTimes()}</Card>
      </Box>

      {/* Bottlenecks */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
          Identified Bottlenecks
        </Typography>
        <Card variant="outlined">{renderBottlenecks()}</Card>
      </Box>

      {/* Recommendations */}
      <Box>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
          Performance Recommendations
        </Typography>
        <Card variant="outlined">{renderRecommendations()}</Card>
      </Box>
    </Paper>
  );
};

export default PerformanceAnalysis;
