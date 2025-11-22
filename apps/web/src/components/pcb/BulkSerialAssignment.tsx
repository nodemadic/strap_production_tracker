import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Typography,
  Paper,
  Stack,
  CircularProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Chip,
  LinearProgress,
  FormHelperText,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import FlashOnIcon from '@mui/icons-material/FlashOn';
import { useNextSerial, useBulkCreatePCBs } from '@/hooks/usePCB';
import { useComponentsByCategory } from '@/hooks/useComponents';
import type { CreatePCBRequest } from '@shared/types';

interface PCBRow {
  id: string;
  serialNumber: string;
  firmwareVersion: string;
  componentId: string;
  error?: string;
}

interface BulkSerialAssignmentProps {
  onSuccess?: (pcbs: any[]) => void;
}

/**
 * BulkSerialAssignment Component - Batch PCB registration form
 * Story 2.2: PCB Serial Number Assignment System
 */
export const BulkSerialAssignment = ({ onSuccess }: BulkSerialAssignmentProps) => {
  const [batchSize, setBatchSize] = useState<string>('5');
  const [batchSizeError, setBatchSizeError] = useState<string>('');
  const [rows, setRows] = useState<PCBRow[]>([]);
  const [commonFirmware, setCommonFirmware] = useState('');
  const [commonComponent, setCommonComponent] = useState('');
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // Fetch next available serial number
  const { data: nextSerialData, isLoading: isLoadingSerial, error: serialError } = useNextSerial();

  // Fetch PCB components for dropdown
  const { data: pcbComponents, isLoading: isLoadingComponents } = useComponentsByCategory('PCB');

  // Bulk create PCBs mutation
  const bulkCreateMutation = useBulkCreatePCBs();

  const handleGenerateBatch = () => {
    const size = parseInt(batchSize, 10);

    if (isNaN(size) || size < 1) {
      setBatchSizeError('Batch size must be at least 1');
      return;
    }

    if (size > 100) {
      setBatchSizeError('Batch size cannot exceed 100');
      return;
    }

    setBatchSizeError('');

    if (!nextSerialData?.serialNumber) {
      setBatchSizeError('Failed to load next serial number');
      return;
    }

    const startSerial = parseInt(nextSerialData.serialNumber, 10);
    const newRows: PCBRow[] = [];

    for (let i = 0; i < size; i++) {
      const serial = String(startSerial + i).padStart(6, '0');
      newRows.push({
        id: `row-${Date.now()}-${i}`,
        serialNumber: serial,
        firmwareVersion: '',
        componentId: '',
      });
    }

    setRows(newRows);
    setValidationErrors({});
  };

  const addRow = () => {
    if (rows.length >= 100) {
      return;
    }

    const lastSerial = rows.length > 0 ? rows[rows.length - 1].serialNumber : nextSerialData?.serialNumber || '000001';
    const nextSerial = String(parseInt(lastSerial, 10) + 1).padStart(6, '0');

    setRows([
      ...rows,
      {
        id: `row-${Date.now()}`,
        serialNumber: nextSerial,
        firmwareVersion: commonFirmware,
        componentId: commonComponent,
      },
    ]);
  };

  const removeRow = (id: string) => {
    setRows(rows.filter((row) => row.id !== id));
    setValidationErrors((prev) => {
      const newErrors = { ...prev };
      delete newErrors[id];
      return newErrors;
    });
  };

  const updateRow = (id: string, field: keyof PCBRow, value: string) => {
    setRows(
      rows.map((row) => (row.id === id ? { ...row, [field]: value, error: undefined } : row))
    );
    // Clear validation error for this row
    setValidationErrors((prev) => {
      const newErrors = { ...prev };
      delete newErrors[id];
      return newErrors;
    });
  };

  const validateRows = (): boolean => {
    const errors: Record<string, string> = {};
    const serialNumbers = new Set<string>();

    rows.forEach((row) => {
      let hasError = false;

      // Validate serial format
      if (!/^[0-9]{6}$/.test(row.serialNumber)) {
        errors[row.id] = 'Serial number must be exactly 6 digits';
        hasError = true;
      }
      // Check for duplicate serials in batch
      else if (serialNumbers.has(row.serialNumber)) {
        errors[row.id] = 'Duplicate serial number in batch';
        hasError = true;
      } else {
        serialNumbers.add(row.serialNumber);
      }

      // Validate firmware version
      if (!hasError && !row.firmwareVersion.trim()) {
        errors[row.id] = 'Firmware version is required';
        hasError = true;
      }

      // Validate component
      if (!hasError && !row.componentId) {
        errors[row.id] = 'Component selection is required';
        hasError = true;
      }
    });

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (rows.length === 0) {
      return;
    }

    if (rows.length > 100) {
      setBatchSizeError('Batch size cannot exceed 100');
      return;
    }

    if (!validateRows()) {
      return;
    }

    try {
      const pcbData: CreatePCBRequest[] = rows.map((row) => ({
        serialNumber: row.serialNumber,
        firmwareVersion: row.firmwareVersion,
        componentId: row.componentId,
      }));

      const pcbs = await bulkCreateMutation.mutateAsync(pcbData);

      // Reset form
      setRows([]);
      setBatchSize('');
      setCommonFirmware('');
      setCommonComponent('');
      setValidationErrors({});

      // Call success callback
      if (onSuccess) {
        onSuccess(pcbs);
      }
    } catch (error: any) {
      console.error('Failed to create bulk PCBs:', error);
    }
  };

  const applyCommonValues = () => {
    setRows(
      rows.map((row) => ({
        ...row,
        firmwareVersion: commonFirmware,
        componentId: commonComponent,
      }))
    );
  };

  const isLoading = isLoadingSerial || isLoadingComponents;

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Bulk PCB Serial Assignment
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Register multiple PCBs at once (maximum 100 per batch)
      </Typography>

      {serialError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Failed to load next serial number
        </Alert>
      )}

      {bulkCreateMutation.error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {(bulkCreateMutation.error as any)?.response?.data?.error?.message ||
            'Failed to create PCBs'}
        </Alert>
      )}

      {bulkCreateMutation.isSuccess && (
        <Alert severity="success" sx={{ mb: 3 }}>
          Successfully registered {rows.length} PCBs!
        </Alert>
      )}

      {/* Batch Size Input */}
      {rows.length === 0 && (
        <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
          <Stack direction="row" spacing={2} alignItems="flex-start">
            <TextField
              label="Batch Size"
              value={batchSize}
              onChange={(e) => {
                setBatchSize(e.target.value);
                setBatchSizeError('');
              }}
              size="small"
              error={!!batchSizeError}
              helperText={batchSizeError || 'Enter number of PCBs to register (1-100)'}
              disabled={isLoadingSerial}
            />
            <Button
              variant="contained"
              onClick={handleGenerateBatch}
              disabled={!batchSize || isLoadingSerial}
            >
              Generate Batch
            </Button>
          </Stack>
        </Paper>
      )}

      {rows.length > 0 && (
        <>
          {/* Common Values Section */}
          <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
            <Typography variant="subtitle2" gutterBottom>
              Common Values (Apply to All)
            </Typography>
            <Stack direction="row" spacing={2} alignItems="center">
              <TextField
                label="Common Firmware Version"
                value={commonFirmware}
                onChange={(e) => setCommonFirmware(e.target.value)}
                size="small"
                sx={{ flex: 1 }}
                placeholder="e.g., v2.1.3"
              />
              <FormControl size="small" sx={{ flex: 1 }}>
                <InputLabel>Common Component</InputLabel>
                <Select
                  value={commonComponent}
                  onChange={(e) => setCommonComponent(e.target.value)}
                  label="Common Component"
                  disabled={isLoadingComponents}
                >
                  {pcbComponents?.map((component) => (
                    <MenuItem key={component.id} value={component.id}>
                      {component.sku} - {component.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button
                variant="outlined"
                onClick={applyCommonValues}
                disabled={!commonFirmware || !commonComponent}
              >
                Apply to All
              </Button>
            </Stack>
          </Paper>

          {/* Batch Table */}
          <TableContainer sx={{ maxHeight: 400, mb: 2 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell width="150px">Serial Number *</TableCell>
                  <TableCell width="200px">Firmware Version *</TableCell>
                  <TableCell>Component *</TableCell>
                  <TableCell width="60px">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={row.id}
                    sx={{ backgroundColor: validationErrors[row.id] ? '#ffebee' : 'inherit' }}
                  >
                    <TableCell>
                      <TextField
                        value={row.serialNumber}
                        onChange={(e) => updateRow(row.id, 'serialNumber', e.target.value)}
                        size="small"
                        fullWidth
                        error={!!validationErrors[row.id]}
                        inputProps={{ maxLength: 6 }}
                      />
                    </TableCell>
                    <TableCell>
                      <TextField
                        value={row.firmwareVersion}
                        onChange={(e) => updateRow(row.id, 'firmwareVersion', e.target.value)}
                        size="small"
                        fullWidth
                        error={!!validationErrors[row.id]}
                      />
                    </TableCell>
                    <TableCell>
                      <FormControl size="small" fullWidth error={!!validationErrors[row.id]}>
                        <Select
                          value={row.componentId}
                          onChange={(e) => updateRow(row.id, 'componentId', e.target.value)}
                        >
                          {pcbComponents?.map((component) => (
                            <MenuItem key={component.id} value={component.id}>
                              {component.sku}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </TableCell>
                    <TableCell>
                      <IconButton size="small" onClick={() => removeRow(row.id)} color="error">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {Object.keys(validationErrors).length > 0 && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {Object.values(validationErrors)[0]}
            </Alert>
          )}

          <Stack direction="row" spacing={2} justifyContent="space-between" alignItems="center">
            <Box>
              <Button startIcon={<AddIcon />} onClick={addRow} disabled={rows.length >= 100}>
                Add Row
              </Button>
              <Chip label={`${rows.length} / 100 PCBs`} sx={{ ml: 2 }} size="small" />
            </Box>

            <Button
              variant="contained"
              size="large"
              startIcon={
                bulkCreateMutation.isLoading ? <CircularProgress size={20} /> : <FlashOnIcon />
              }
              onClick={handleSubmit}
              disabled={
                rows.length === 0 || bulkCreateMutation.isLoading
              }
            >
              Flash Batch
            </Button>
          </Stack>

          {bulkCreateMutation.isLoading && (
            <Box sx={{ mt: 2 }}>
              <LinearProgress />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                Processing {rows.length} PCBs...
              </Typography>
            </Box>
          )}
        </>
      )}
    </Paper>
  );
};
