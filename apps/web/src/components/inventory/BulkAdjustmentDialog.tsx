import { useState, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Alert,
  CircularProgress,
  Stack,
  Paper,
  Chip,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from '@mui/material';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { useBulkAdjustInventory } from '@/hooks/useInventory';
import type { Component, AdjustmentType } from '@shared/types';
import type { BulkAdjustmentItem } from '@/services/api/inventoryService';

interface BulkAdjustmentDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  components?: Component[];
}

interface AdjustmentRow {
  id: string; // Temporary ID for UI
  componentId: string;
  componentName?: string;
  sku?: string;
  adjustmentType: AdjustmentType;
  quantity: number;
  reason: string;
  validationError?: string;
}

/**
 * Bulk Adjustment Dialog Component
 * Story 2.3: Inventory Tracking and Adjustments - Task 11
 */
export const BulkAdjustmentDialog = ({
  open,
  onClose,
  onSuccess,
  components = [],
}: BulkAdjustmentDialogProps) => {
  const [adjustments, setAdjustments] = useState<AdjustmentRow[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [csvError, setCsvError] = useState<string | null>(null);
  const bulkAdjustMutation = useBulkAdjustInventory();

  // Add a new empty row
  const handleAddRow = () => {
    setAdjustments((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        componentId: '',
        adjustmentType: 'Increment',
        quantity: 0,
        reason: '',
      },
    ]);
  };

  // Remove a row
  const handleRemoveRow = (id: string) => {
    setAdjustments((prev) => prev.filter((row) => row.id !== id));
  };

  // Update a row field
  const handleUpdateRow = (id: string, field: keyof AdjustmentRow, value: any) => {
    setAdjustments((prev) =>
      prev.map((row) => {
        if (row.id === id) {
          const updated = { ...row, [field]: value };

          // If componentId changed, update component details
          if (field === 'componentId') {
            const component = components.find((c) => c.id === value);
            if (component) {
              updated.componentName = component.name;
              updated.sku = component.sku;
            }
          }

          // Validate
          updated.validationError = validateAdjustment(updated);

          return updated;
        }
        return row;
      })
    );
  };

  // Validate a single adjustment
  const validateAdjustment = (row: AdjustmentRow): string | undefined => {
    if (!row.componentId) return 'Component is required';
    if (!row.adjustmentType) return 'Adjustment type is required';
    if (row.quantity <= 0) return 'Quantity must be positive';
    if (!row.reason || row.reason.trim().length === 0) return 'Reason is required';
    return undefined;
  };

  // Parse CSV file
  const handleFileUpload = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setCsvError(null);
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          const lines = text.split('\n').filter((line) => line.trim());

          // Expected CSV format: SKU, AdjustmentType, Quantity, Reason
          if (lines.length < 2) {
            setCsvError('CSV file must have at least a header row and one data row');
            return;
          }

          const parsedAdjustments: AdjustmentRow[] = [];

          // Skip header (line 0) and parse data rows
          for (let i = 1; i < lines.length; i++) {
            const columns = lines[i].split(',').map((col) => col.trim());

            if (columns.length < 4) {
              setCsvError(`Row ${i + 1}: Invalid format. Expected: SKU,AdjustmentType,Quantity,Reason`);
              return;
            }

            const [sku, adjustmentType, quantityStr, ...reasonParts] = columns;
            const reason = reasonParts.join(',').trim(); // Rejoin reason in case it had commas

            // Find component by SKU
            const component = components.find((c) => c.sku === sku);
            if (!component) {
              setCsvError(`Row ${i + 1}: Component with SKU "${sku}" not found`);
              return;
            }

            // Validate adjustment type
            const validTypes: AdjustmentType[] = ['Increment', 'Decrement', 'Recount', 'Consumption'];
            if (!validTypes.includes(adjustmentType as AdjustmentType)) {
              setCsvError(`Row ${i + 1}: Invalid adjustment type "${adjustmentType}". Must be one of: ${validTypes.join(', ')}`);
              return;
            }

            const quantity = parseFloat(quantityStr);
            if (isNaN(quantity) || quantity <= 0) {
              setCsvError(`Row ${i + 1}: Invalid quantity "${quantityStr}". Must be a positive number`);
              return;
            }

            const row: AdjustmentRow = {
              id: `csv-${i}`,
              componentId: component.id,
              componentName: component.name,
              sku: component.sku,
              adjustmentType: adjustmentType as AdjustmentType,
              quantity,
              reason,
            };

            row.validationError = validateAdjustment(row);
            parsedAdjustments.push(row);
          }

          setAdjustments(parsedAdjustments);
        } catch (error: any) {
          setCsvError(`Failed to parse CSV: ${error.message}`);
        }
      };

      reader.readAsText(file);
    },
    [components]
  );

  // Submit bulk adjustment
  const handleSubmit = async () => {
    // Validate all rows
    const hasErrors = adjustments.some((row) => row.validationError);
    if (hasErrors) {
      return;
    }

    const items: BulkAdjustmentItem[] = adjustments.map((row) => ({
      componentId: row.componentId,
      adjustmentType: row.adjustmentType,
      quantity: row.quantity,
      reason: row.reason,
    }));

    try {
      const response = await bulkAdjustMutation.mutateAsync(items);
      setResults(response.results);
      setSubmitted(true);
    } catch (error: any) {
      // Error handled by mutation
    }
  };

  const handleClose = () => {
    setAdjustments([]);
    setResults([]);
    setSubmitted(false);
    setCsvError(null);
    onClose();
  };

  const handleDone = () => {
    onSuccess();
    handleClose();
  };

  const hasValidationErrors = adjustments.some((row) => row.validationError);
  const successCount = results.filter((r) => r.success).length;
  const errorCount = results.filter((r) => !r.success).length;

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="lg" fullWidth>
      <DialogTitle>Bulk Inventory Adjustment</DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          {!submitted ? (
            <>
              {/* CSV Upload Section */}
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Button
                    variant="outlined"
                    component="label"
                    startIcon={<UploadFileIcon />}
                  >
                    Upload CSV
                    <input
                      type="file"
                      accept=".csv"
                      hidden
                      onChange={handleFileUpload}
                    />
                  </Button>
                  <Typography variant="body2" color="text.secondary">
                    CSV Format: SKU, AdjustmentType, Quantity, Reason
                  </Typography>
                </Stack>
                {csvError && (
                  <Alert severity="error" sx={{ mt: 2 }}>
                    {csvError}
                  </Alert>
                )}
              </Paper>

              {/* Manual Entry Section */}
              <Box>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <Typography variant="h6">Manual Entry</Typography>
                  <Button startIcon={<AddIcon />} onClick={handleAddRow}>
                    Add Row
                  </Button>
                </Box>

                {/* Adjustments Table */}
                <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 400 }}>
                  <Table stickyHeader size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Component</TableCell>
                        <TableCell>Type</TableCell>
                        <TableCell>Quantity</TableCell>
                        <TableCell>Reason</TableCell>
                        <TableCell width={50}></TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {adjustments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} align="center">
                            <Typography variant="body2" color="text.secondary">
                              No adjustments added. Click "Add Row" or upload a CSV file.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        adjustments.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell>
                              <FormControl fullWidth size="small" error={!!row.validationError && !row.componentId}>
                                <Select
                                  value={row.componentId}
                                  onChange={(e) => handleUpdateRow(row.id, 'componentId', e.target.value)}
                                  displayEmpty
                                >
                                  <MenuItem value="">
                                    <em>Select Component</em>
                                  </MenuItem>
                                  {components.map((comp) => (
                                    <MenuItem key={comp.id} value={comp.id}>
                                      {comp.name} ({comp.sku})
                                    </MenuItem>
                                  ))}
                                </Select>
                              </FormControl>
                            </TableCell>
                            <TableCell>
                              <FormControl fullWidth size="small">
                                <Select
                                  value={row.adjustmentType}
                                  onChange={(e) => handleUpdateRow(row.id, 'adjustmentType', e.target.value)}
                                >
                                  <MenuItem value="Increment">Increment</MenuItem>
                                  <MenuItem value="Decrement">Decrement</MenuItem>
                                  <MenuItem value="Recount">Recount</MenuItem>
                                  <MenuItem value="Consumption">Consumption</MenuItem>
                                </Select>
                              </FormControl>
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                type="number"
                                value={row.quantity}
                                onChange={(e) => handleUpdateRow(row.id, 'quantity', Number(e.target.value))}
                                error={!!row.validationError && row.quantity <= 0}
                                sx={{ width: 100 }}
                              />
                            </TableCell>
                            <TableCell>
                              <TextField
                                size="small"
                                fullWidth
                                value={row.reason}
                                onChange={(e) => handleUpdateRow(row.id, 'reason', e.target.value)}
                                error={!!row.validationError && !row.reason}
                                placeholder="Reason for adjustment..."
                              />
                            </TableCell>
                            <TableCell>
                              <IconButton size="small" onClick={() => handleRemoveRow(row.id)}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>

                {/* Validation Errors Summary */}
                {hasValidationErrors && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    {adjustments.filter((r) => r.validationError).length} row(s) have validation errors. Please fix them before submitting.
                  </Alert>
                )}
              </Box>

              {/* Preview Summary */}
              {adjustments.length > 0 && !hasValidationErrors && (
                <Alert severity="info">
                  Ready to process {adjustments.length} adjustment(s)
                </Alert>
              )}
            </>
          ) : (
            <>
              {/* Results Display */}
              <Box>
                <Typography variant="h6" gutterBottom>
                  Bulk Adjustment Results
                </Typography>
                <Stack direction="row" spacing={2} mb={2}>
                  <Chip label={`${successCount} Successful`} color="success" />
                  {errorCount > 0 && <Chip label={`${errorCount} Failed`} color="error" />}
                </Stack>

                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Status</TableCell>
                        <TableCell>Component</TableCell>
                        <TableCell>Message</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {results.map((result, index) => {
                        const adjustment = adjustments[index];
                        return (
                          <TableRow key={index}>
                            <TableCell>
                              <Chip
                                label={result.success ? 'Success' : 'Failed'}
                                color={result.success ? 'success' : 'error'}
                                size="small"
                              />
                            </TableCell>
                            <TableCell>
                              {adjustment?.componentName || result.componentId}
                            </TableCell>
                            <TableCell>
                              {result.success
                                ? 'Adjustment applied successfully'
                                : result.error || 'Unknown error'}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {!submitted ? (
          <>
            <Button onClick={handleClose}>Cancel</Button>
            <Button
              variant="contained"
              onClick={handleSubmit}
              disabled={
                adjustments.length === 0 ||
                hasValidationErrors ||
                bulkAdjustMutation.isLoading
              }
              startIcon={bulkAdjustMutation.isLoading && <CircularProgress size={20} />}
            >
              {bulkAdjustMutation.isLoading ? 'Processing...' : `Submit ${adjustments.length} Adjustment(s)`}
            </Button>
          </>
        ) : (
          <Button variant="contained" onClick={handleDone}>
            Done
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};
