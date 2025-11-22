/**
 * Workflow Analytics Dashboard Component
 * Story 3.5: Workflow Library Management
 * Displays usage frequency and success rate metrics
 */

import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  Alert,
  Paper,
  Chip,
} from '@mui/material';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  CheckCircle as CheckCircleIcon,
  HourglassEmpty as HourglassIcon,
  TrendingUp as TrendingUpIcon,
} from '@mui/icons-material';
import { useWorkflowStore } from '@/stores/workflowStore';
import * as workflowService from '@/services/api/workflowService';
import type { WorkflowAnalytics } from '@shared/types/workflow';

interface WorkflowAnalyticsProps {
  workflowId: string;
  workflowName: string;
}

type TimeRange = 30 | 60 | 90 | undefined;

const COLORS = {
  completed: '#4caf50',
  inProgress: '#ff9800',
  failed: '#f44336',
};

export const WorkflowAnalytics: React.FC<WorkflowAnalyticsProps> = ({
  workflowId,
  workflowName,
}) => {
  const { analytics, setAnalytics } = useWorkflowStore();
  const [timeRange, setTimeRange] = useState<TimeRange>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyticsData = analytics[workflowId];

  useEffect(() => {
    loadAnalytics();
  }, [workflowId, timeRange]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await workflowService.getAnalytics(workflowId, timeRange);
      setAnalytics(workflowId, data);
    } catch (err: any) {
      setError(err.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const handleTimeRangeChange = (event: any) => {
    const value = event.target.value;
    setTimeRange(value === 'all' ? undefined : Number(value));
  };

  if (loading && !analyticsData) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    );
  }

  if (!analyticsData) {
    return (
      <Alert severity="info">
        No analytics data available for this workflow.
      </Alert>
    );
  }

  // Prepare data for pie chart
  const pieData = [
    {
      name: 'Completed',
      value: analyticsData.completedStraps,
      color: COLORS.completed,
    },
    {
      name: 'In Progress',
      value: analyticsData.inProgressCount,
      color: COLORS.inProgress,
    },
  ];

  // Calculate failed straps (total - completed - inProgress)
  const failedStraps = analyticsData.totalStraps - analyticsData.completedStraps - analyticsData.inProgressCount;
  if (failedStraps > 0) {
    pieData.push({
      name: 'Failed',
      value: failedStraps,
      color: COLORS.failed,
    });
  }

  return (
    <Box>
      {/* Header with Time Range Filter */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" fontWeight="bold">
          Workflow Analytics
        </Typography>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Time Range</InputLabel>
          <Select
            value={timeRange === undefined ? 'all' : timeRange}
            label="Time Range"
            onChange={handleTimeRangeChange}
          >
            <MenuItem value="all">All Time</MenuItem>
            <MenuItem value={30}>Last 30 Days</MenuItem>
            <MenuItem value={60}>Last 60 Days</MenuItem>
            <MenuItem value={90}>Last 90 Days</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Key Metrics Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <TrendingUpIcon color="primary" sx={{ mr: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  Total Straps
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {analyticsData.totalStraps}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <CheckCircleIcon sx={{ color: COLORS.completed, mr: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  Completed
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {analyticsData.completedStraps}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <HourglassIcon sx={{ color: COLORS.inProgress, mr: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  In Progress
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {analyticsData.inProgressCount}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <CheckCircleIcon color="success" sx={{ mr: 1 }} />
                <Typography variant="body2" color="text.secondary">
                  Success Rate
                </Typography>
              </Box>
              <Typography variant="h3" fontWeight="bold">
                {analyticsData.successRate.toFixed(1)}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3}>
        {/* Success Rate Pie Chart */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight="bold" gutterBottom>
                Strap Status Distribution
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={(entry) => `${entry.name}: ${entry.value}`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Average Completion Time */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight="bold" gutterBottom>
                Performance Metrics
              </Typography>
              <Box sx={{ py: 4 }}>
                {analyticsData.averageCompletionTime !== undefined ? (
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Average Completion Time
                    </Typography>
                    <Typography variant="h2" fontWeight="bold" color="primary">
                      {analyticsData.averageCompletionTime.toFixed(1)}
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                      minutes
                    </Typography>

                    <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center', gap: 2 }}>
                      <Paper elevation={0} sx={{ p: 2, bgcolor: 'grey.100' }}>
                        <Typography variant="caption" color="text.secondary">
                          Fastest
                        </Typography>
                        <Typography variant="body1" fontWeight="bold">
                          {/* This would need to be added to analytics data */}
                          -
                        </Typography>
                      </Paper>
                      <Paper elevation={0} sx={{ p: 2, bgcolor: 'grey.100' }}>
                        <Typography variant="caption" color="text.secondary">
                          Slowest
                        </Typography>
                        <Typography variant="body1" fontWeight="bold">
                          {/* This would need to be added to analytics data */}
                          -
                        </Typography>
                      </Paper>
                    </Box>
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4 }}>
                    <Typography color="text.secondary">
                      No completion time data available
                    </Typography>
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Summary Information */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight="bold" gutterBottom>
                Summary
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <Typography variant="body2" color="text.secondary">
                    Workflow Name
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {analyticsData.workflowName}
                  </Typography>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="body2" color="text.secondary">
                    Time Period
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {timeRange ? `Last ${timeRange} days` : 'All time'}
                  </Typography>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Performance
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    {analyticsData.successRate >= 90 && (
                      <Chip label="Excellent Performance" color="success" size="small" />
                    )}
                    {analyticsData.successRate >= 70 && analyticsData.successRate < 90 && (
                      <Chip label="Good Performance" color="primary" size="small" />
                    )}
                    {analyticsData.successRate < 70 && (
                      <Chip label="Needs Improvement" color="warning" size="small" />
                    )}
                    {analyticsData.totalStraps > 100 && (
                      <Chip label="High Volume" color="info" size="small" />
                    )}
                  </Box>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default WorkflowAnalytics;
