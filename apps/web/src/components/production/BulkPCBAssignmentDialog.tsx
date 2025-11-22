/**
 * Bulk PCB Assignment Dialog Component
 * Story 4.3: PCB Assignment at Production Stage - AC #7
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Alert,
  CircularProgress,
  TextField,
} from '@mui/material';
import {
  CheckCircle as SuccessIcon,
  Error as ErrorIcon,
  Upload as UploadIcon,
} from '@mui/icons-material';
import strapService from '../../services/api/strapService';
import { BulkPCBAssignmentResponse } from '@strap-tracker/shared/types';

interface BulkAssignmentEntry {
  strapUid: string;
  pcbSerialNumber: string;
  status: 'pending' | 'success' | 'failed';
  reason?: string;
}

interface BulkPCBAssignmentDialogProps {
  open: boolean;
  selectedStraps: string[];
  onClose: () => void;
  onCompleted: (result: BulkPCBAssignmentResponse) => void;
}

export const BulkPCBAssignmentDialog: React.FC<BulkPCBAssignmentDialogProps> = ({
  open,
  selectedStraps,
  onClose,
  onCompleted,
}) => {
  const [assignments, setAssignments] = useState<BulkAssignmentEntry[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize assignments when dialog opens
  React.useEffect(() => {
    if (open && selectedStraps.length > 0) {
      setAssignments(
        selectedStraps.map((uid) => ({
          strapUid: uid,
          pcbSerialNumber: '',
          status: 'pending',
        }))
      );
      setIsComplete(false);
      setError(null);
    }
  }, [open, selectedStraps]);

  const handleCSVImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split('\n').filter((line) => line.trim());

        // Skip header row if exists
        const dataLines = lines[0].toLowerCase().includes('strap') ? lines.slice(1) : lines;

        const mappings = new Map<string, string>();
        dataLines.forEach((line) => {
          const [strapUid, pcbSerial] = line.split(',').map((s) => s.trim());
          if (strapUid && pcbSerial) {
            mappings.set(strapUid, pcbSerial);
          }
        });

        setAssignments((prev) =>
          prev.map((assignment) => ({
            ...assignment,
            pcbSerialNumber: mappings.get(assignment.strapUid) || assignment.pcbSerialNumber,
          }))
        );

        setError(null);
      } catch (err) {
        setError('Failed to parse CSV file. Expected format: strapUid,pcbSerialNumber');
      }
    };

    reader.readAsText(file);
  };

  const handleSerialChange = (strapUid: string, serial: string) => {
    setAssignments((prev) =>
      prev.map((assignment) =>
        assignment.strapUid === strapUid
          ? { ...assignment, pcbSerialNumber: serial }
          : assignment
      )
    );
  };

  const validateAssignments = (): boolean => {
    const hasEmpty = assignments.some((a) => !a.pcbSerialNumber.trim());
    if (hasEmpty) {
      setError('All straps must have a PCB serial number assigned');
      return false;
    }

    const serialPattern = /^[0-9]{6}$/;
    const hasInvalid = assignments.some((a) => !serialPattern.test(a.pcbSerialNumber));
    if (hasInvalid) {
      setError('All PCB serial numbers must be 6 digits');
      return false;
    }

    // Check for duplicate serials
    const serials = assignments.map((a) => a.pcbSerialNumber);
    const uniqueSerials = new Set(serials);
    if (serials.length !== uniqueSerials.size) {
      setError('Duplicate PCB serial numbers detected');
      return false;
    }

    setError(null);
    return true;
  };

  const handleSubmit = async () => {
    if (!validateAssignments()) {
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const result = await strapService.bulkAssignPCBs({
        assignments: assignments.map((a) => ({
          strapUid: a.strapUid,
          pcbSerialNumber: a.pcbSerialNumber,
        })),
      });

      // Update assignment statuses based on result
      setAssignments((prev) =>
        prev.map((assignment) => {
          const success = result.successful.find((s) => s.strapUid === assignment.strapUid);
          const failure = result.failed.find((f) => f.strapUid === assignment.strapUid);

          if (success) {
            return { ...assignment, status: 'success' as const };
          }
          if (failure) {
            return { ...assignment, status: 'failed' as const, reason: failure.reason };
          }
          return assignment;
        })
      );

      setIsComplete(true);
      onCompleted(result);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || err.message || 'Bulk assignment failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRetryFailed = async () => {
    const failedAssignments = assignments.filter((a) => a.status === 'failed');
    if (failedAssignments.length === 0) return;

    setIsProcessing(true);
    setError(null);

    try {
      const result = await strapService.bulkAssignPCBs({
        assignments: failedAssignments.map((a) => ({
          strapUid: a.strapUid,
          pcbSerialNumber: a.pcbSerialNumber,
        })),
      });

      // Update statuses for retry attempt
      setAssignments((prev) =>
        prev.map((assignment) => {
          if (assignment.status !== 'failed') return assignment;

          const success = result.successful.find((s) => s.strapUid === assignment.strapUid);
          const failure = result.failed.find((f) => f.strapUid === assignment.strapUid);

          if (success) {
            return { ...assignment, status: 'success' as const, reason: undefined };
          }
          if (failure) {
            return { ...assignment, reason: failure.reason };
          }
          return assignment;
        })
      );
    } catch (err: any) {
      setError(err.response?.data?.error?.message || err.message || 'Retry failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const successCount = assignments.filter((a) => a.status === 'success').length;
  const failedCount = assignments.filter((a) => a.status === 'failed').length;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Bulk PCB Assignment</DialogTitle>
      <DialogContent>
        <Box sx={{ mt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {isComplete && (
            <Alert severity={failedCount > 0 ? 'warning' : 'success'} sx={{ mb: 2 }}>
              <strong>Assignment Complete:</strong> {successCount} successful, {failedCount} failed
            </Alert>
          )}

          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="body2" color="text.secondary">
              {assignments.length} straps selected
            </Typography>
            <Button
              variant="outlined"
              size="small"
              startIcon={<UploadIcon />}
              component="label"
              disabled={isProcessing || isComplete}
            >
              Import CSV
              <input
                type="file"
                accept=".csv"
                hidden
                onChange={handleCSVImport}
              />
            </Button>
          </Box>

          <TableContainer component={Paper} sx={{ maxHeight: 400 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Strap UID</TableCell>
                  <TableCell>PCB Serial Number</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {assignments.map((assignment) => (
                  <TableRow key={assignment.strapUid}>
                    <TableCell>{assignment.strapUid}</TableCell>
                    <TableCell>
                      <TextField
                        value={assignment.pcbSerialNumber}
                        onChange={(e) => handleSerialChange(assignment.strapUid, e.target.value)}
                        size="small"
                        placeholder="000000"
                        disabled={isProcessing || assignment.status === 'success'}
                        fullWidth
                      />
                    </TableCell>
                    <TableCell>
                      {assignment.status === 'pending' && <Chip label="Pending" size="small" />}
                      {assignment.status === 'success' && (
                        <Chip
                          icon={<SuccessIcon />}
                          label="Success"
                          size="small"
                          color="success"
                        />
                      )}
                      {assignment.status === 'failed' && (
                        <Chip
                          icon={<ErrorIcon />}
                          label={assignment.reason || 'Failed'}
                          size="small"
                          color="error"
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={isProcessing}>
          {isComplete ? 'Close' : 'Cancel'}
        </Button>
        {isComplete && failedCount > 0 && (
          <Button
            onClick={handleRetryFailed}
            variant="outlined"
            color="warning"
            disabled={isProcessing}
          >
            {isProcessing ? <CircularProgress size={24} /> : `Retry ${failedCount} Failed`}
          </Button>
        )}
        {!isComplete && (
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={isProcessing || assignments.length === 0}
          >
            {isProcessing ? <CircularProgress size={24} /> : 'Assign PCBs'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};
