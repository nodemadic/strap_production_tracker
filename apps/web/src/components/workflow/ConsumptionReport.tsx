/**
 * Consumption Report Component
 * Story 3.3: Task 13 - Consumption Report with Variance Analysis
 * Displays planned vs actual consumption with charts
 */

import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  Stack,
  Chip,
  Alert,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { Search, TrendingUp, TrendingDown } from '@mui/icons-material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { getConsumptionReport } from '@/services/api/workflowService';
import type { ConsumptionReportResponse } from '@shared/types/workflow';
import { format } from 'date-fns';

interface ConsumptionReportProps {
  workflowId: string;
}

/**
 * ConsumptionReport - Planned vs actual consumption analysis with charts
 */
export const ConsumptionReport: React.FC<ConsumptionReportProps> = ({
  workflowId,
}) => {
  const [dateFrom, setDateFrom] = useState<Date | null>(null);
  const [dateTo, setDateTo] = useState<Date | null>(null);
  const [componentId, setComponentId] = useState<string>('');
  const [strapUid, setStrapUid] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [report, setReport] = useState<ConsumptionReportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = async () => {
    if (!workflowId) return;

    setIsLoading(true);
    setError(null);

    try {
      const params: any = {};
      if (dateFrom) params.dateFrom = dateFrom.toISOString();
      if (dateTo) params.dateTo = dateTo.toISOString();
      if (componentId) params.componentId = componentId;
      if (strapUid) params.strapUid = strapUid;

      const result = await getConsumptionReport(workflowId, params);
      setReport(result);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch consumption report');
      setReport(null);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-fetch on mount
  useEffect(() => {
    fetchReport();
  }, [workflowId]);

  const formatVariance = (variance: number, variancePercent: number) => {
    const isOver = variance > 0;
    return {
      display: `${isOver ? '+' : ''}${variance} (${variancePercent.toFixed(1)}%)`,
      color: isOver ? 'error' : variance < 0 ? 'success' : 'text.secondary',
      icon: isOver ? <TrendingUp /> : variance < 0 ? <TrendingDown /> : null,
    };
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box>
        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h5" gutterBottom>
            Consumption Report
          </Typography>

          {/* Filters */}
          <Stack direction="row" spacing={2} mb={3} flexWrap="wrap">
            <DatePicker
              label="From Date"
              value={dateFrom}
              onChange={(date) => setDateFrom(date)}
              slotProps={{ textField: { size: 'small', sx: { minWidth: 180 } } }}
            />
            <DatePicker
              label="To Date"
              value={dateTo}
              onChange={(date) => setDateTo(date)}
              slotProps={{ textField: { size: 'small', sx: { minWidth: 180 } } }}
            />
            <TextField
              label="Component ID (optional)"
              value={componentId}
              onChange={(e) => setComponentId(e.target.value)}
              size="small"
              sx={{ minWidth: 200 }}
            />
            <TextField
              label="Strap UID (optional)"
              value={strapUid}
              onChange={(e) => setStrapUid(e.target.value)}
              size="small"
              sx={{ minWidth: 150 }}
            />
            <Button
              variant="contained"
              startIcon={isLoading ? <CircularProgress size={16} /> : <Search />}
              onClick={fetchReport}
              disabled={isLoading}
            >
              Generate Report
            </Button>
          </Stack>

          {/* Error */}
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {/* Loading */}
          {isLoading && (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress />
            </Box>
          )}

          {/* Report Summary */}
          {report && !isLoading && (
            <Box>
              <Stack direction="row" spacing={2} mb={3}>
                <Chip
                  label={`Total Planned: ${report.summary.totalPlanned}`}
                  variant="outlined"
                  color="primary"
                />
                <Chip
                  label={`Total Actual: ${report.summary.totalActual}`}
                  variant="outlined"
                  color="secondary"
                />
                <Chip
                  label={`Variance: ${report.summary.overallVariancePercent.toFixed(
                    1
                  )}%`}
                  color={
                    report.summary.overallVariancePercent > 0 ? 'error' : 'success'
                  }
                />
              </Stack>

              {/* Chart */}
              {report.byComponent.length > 0 && (
                <Box mb={3}>
                  <Typography variant="h6" gutterBottom>
                    Consumption by Component
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={report.byComponent}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="componentName"
                        angle={-45}
                        textAnchor="end"
                        height={100}
                      />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="plannedQuantity" fill="#8884d8" name="Planned" />
                      <Bar dataKey="actualQuantity" fill="#82ca9d" name="Actual" />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
              )}

              {/* Component Table */}
              <Typography variant="h6" gutterBottom>
                Detailed Breakdown
              </Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Component</TableCell>
                      <TableCell align="right">Planned</TableCell>
                      <TableCell align="right">Actual</TableCell>
                      <TableCell align="right">Variance</TableCell>
                      <TableCell align="right">Straps</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {report.byComponent.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} align="center">
                          <Typography variant="body2" color="text.secondary">
                            No consumption data available for the selected filters
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                    {report.byComponent.map((entry, index) => {
                      const variance = formatVariance(
                        entry.variance,
                        entry.variancePercent
                      );
                      return (
                        <TableRow key={index}>
                          <TableCell>
                            <Typography variant="body2" fontWeight="medium">
                              {entry.componentName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {entry.componentId}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2">
                              {entry.plannedQuantity}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" fontWeight="medium">
                              {entry.actualQuantity}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Box display="flex" alignItems="center" justifyContent="flex-end">
                              {variance.icon}
                              <Typography
                                variant="body2"
                                color={variance.color}
                                fontWeight="medium"
                                ml={0.5}
                              >
                                {variance.display}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2">
                              {entry.strapCount}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {/* Initial State */}
          {!report && !error && !isLoading && (
            <Alert severity="info">
              Click "Generate Report" to view consumption analysis
            </Alert>
          )}
        </Paper>
      </Box>
    </LocalizationProvider>
  );
};

export default ConsumptionReport;
