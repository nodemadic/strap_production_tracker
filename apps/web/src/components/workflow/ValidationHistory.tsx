/**
 * Validation History Component
 * Story 3.4: Workflow Validation and Testing (AC #7)
 * Display audit trail of workflow validation runs
 */

import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Chip,
  IconButton,
  Tooltip,
  Alert,
  AlertTitle,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  Warning as WarningIcon,
  Visibility as VisibilityIcon,
  Download as DownloadIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import type { ValidationHistoryEntry } from '@shared/types/workflow';

interface ValidationHistoryProps {
  workflowId: string;
  history: ValidationHistoryEntry[];
  isLoading: boolean;
  onRefresh: () => void;
  onViewDetails?: (entry: ValidationHistoryEntry) => void;
  onExport?: (entry: ValidationHistoryEntry) => void;
}

export const ValidationHistory: React.FC<ValidationHistoryProps> = ({
  workflowId,
  history,
  isLoading,
  onRefresh,
  onViewDetails,
  onExport,
}) => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'failed' | 'warning'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const handleChangePage = (_event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const getResultIcon = (result: string) => {
    switch (result) {
      case 'passed':
        return <CheckCircleIcon color="success" />;
      case 'failed':
        return <ErrorIcon color="error" />;
      case 'warning':
        return <WarningIcon color="warning" />;
      default:
        return null;
    }
  };

  const getResultChip = (result: string, errorCount: number, warningCount: number) => {
    switch (result) {
      case 'passed':
        return <Chip label="Passed" color="success" size="small" />;
      case 'failed':
        return (
          <Chip
            label={`Failed (${errorCount} errors)`}
            color="error"
            size="small"
          />
        );
      case 'warning':
        return (
          <Chip
            label={`Warning (${warningCount} warnings)`}
            color="warning"
            size="small"
          />
        );
      default:
        return <Chip label="Unknown" size="small" />;
    }
  };

  const formatDateTime = (date: Date) => {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  // Filter history
  const filteredHistory = history.filter((entry) => {
    if (statusFilter !== 'all' && entry.result !== statusFilter) {
      return false;
    }
    if (typeFilter !== 'all' && entry.validationType !== typeFilter) {
      return false;
    }
    return true;
  });

  // Get unique validation types for filter
  const validationTypes = Array.from(new Set(history.map((entry) => entry.validationType)));

  // Paginate
  const paginatedHistory = filteredHistory.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  if (!workflowId) {
    return (
      <Paper elevation={2} sx={{ p: 3 }}>
        <Typography variant="h6" fontWeight="bold" gutterBottom>
          Validation History
        </Typography>
        <Alert severity="info">
          <AlertTitle>No Workflow Selected</AlertTitle>
          Select a workflow to view its validation history.
        </Alert>
      </Paper>
    );
  }

  return (
    <Paper elevation={2} sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" fontWeight="bold">
          Validation History
        </Typography>
        <Tooltip title="Refresh history">
          <IconButton onClick={onRefresh} disabled={isLoading} size="small">
            {isLoading ? <CircularProgress size={20} /> : <RefreshIcon />}
          </IconButton>
        </Tooltip>
      </Box>

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Status</InputLabel>
          <Select
            value={statusFilter}
            label="Status"
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          >
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="passed">Passed</MenuItem>
            <MenuItem value="failed">Failed</MenuItem>
            <MenuItem value="warning">Warning</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Type</InputLabel>
          <Select
            value={typeFilter}
            label="Type"
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <MenuItem value="all">All Types</MenuItem>
            {validationTypes.map((type) => (
              <MenuItem key={type} value={type}>
                {type}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* History Table */}
      {filteredHistory.length === 0 ? (
        <Alert severity="info">
          <AlertTitle>No Validation History</AlertTitle>
          No validation runs found for this workflow. Run a validation to create an audit trail.
        </Alert>
      ) : (
        <>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Status</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Version</TableCell>
                  <TableCell>Date & Time</TableCell>
                  <TableCell>Performed By</TableCell>
                  <TableCell>Issues</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedHistory.map((entry) => (
                  <TableRow key={entry.id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {getResultIcon(entry.result)}
                        {getResultChip(entry.result, entry.errorCount, entry.warningCount)}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip label={entry.validationType} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Chip label={`v${entry.workflowVersion}`} size="small" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{formatDateTime(entry.performedAt)}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {entry.performedByName || entry.performedBy}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        {entry.errorCount > 0 && (
                          <Chip
                            icon={<ErrorIcon />}
                            label={entry.errorCount}
                            size="small"
                            color="error"
                          />
                        )}
                        {entry.warningCount > 0 && (
                          <Chip
                            icon={<WarningIcon />}
                            label={entry.warningCount}
                            size="small"
                            color="warning"
                          />
                        )}
                        {entry.errorCount === 0 && entry.warningCount === 0 && (
                          <Chip
                            icon={<CheckCircleIcon />}
                            label="0"
                            size="small"
                            color="success"
                          />
                        )}
                      </Box>
                    </TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        {onViewDetails && (
                          <Tooltip title="View details">
                            <IconButton size="small" onClick={() => onViewDetails(entry)}>
                              <VisibilityIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {onExport && (
                          <Tooltip title="Export report">
                            <IconButton size="small" onClick={() => onExport(entry)}>
                              <DownloadIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            rowsPerPageOptions={[5, 10, 25, 50]}
            component="div"
            count={filteredHistory.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        </>
      )}
    </Paper>
  );
};

export default ValidationHistory;
