/**
 * Resource Allocation Check Component
 * Story 3.3: Task 11 - Bulk Resource Allocation Check UI
 * Validates resource availability for batch production
 */

import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  CircularProgress,
  Stack,
  Chip,
} from '@mui/material';
import { CheckCircle, Warning, PlayArrow } from '@mui/icons-material';
import { validateResources } from '@/services/api/workflowService';
import type { ValidateResourcesResponse } from '@shared/types/workflow';

interface ResourceAllocationCheckProps {
  workflowId: string;
}

/**
 * ResourceAllocationCheck - Check resource availability for batch production
 */
export const ResourceAllocationCheck: React.FC<ResourceAllocationCheckProps> = ({
  workflowId,
}) => {
  const [batchSize, setBatchSize] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [validation, setValidation] = useState<ValidateResourcesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheckResources = async () => {
    if (!workflowId || batchSize < 1) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await validateResources(workflowId, { batchSize });
      setValidation(result);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to validate resources');
      setValidation(null);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        Bulk Resource Allocation Check
      </Typography>

      <Typography variant="body2" color="text.secondary" paragraph>
        Verify if sufficient inventory exists for batch production
      </Typography>

      {/* Input Controls */}
      <Stack direction="row" spacing={2} mb={3} alignItems="center">
        <TextField
          label="Batch Size"
          type="number"
          value={batchSize}
          onChange={(e) => setBatchSize(parseInt(e.target.value) || 1)}
          size="small"
          sx={{ width: 150 }}
          inputProps={{ min: 1 }}
        />
        <Button
          variant="contained"
          startIcon={isLoading ? <CircularProgress size={16} /> : <PlayArrow />}
          onClick={handleCheckResources}
          disabled={isLoading || batchSize < 1}
        >
          Check Resources
        </Button>
      </Stack>

      {/* Error Display */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Validation Results */}
      {validation && (
        <Box>
          {/* Status Summary */}
          <Stack direction="row" spacing={2} mb={2}>
            <Chip
              icon={validation.available ? <CheckCircle /> : <Warning />}
              label={
                validation.available
                  ? `Can produce ${batchSize} unit(s)`
                  : 'Insufficient Resources'
              }
              color={validation.available ? 'success' : 'error'}
            />
            <Chip
              label={`Max Batch: ${validation.maxBatchSize} unit(s)`}
              variant="outlined"
              color={validation.maxBatchSize >= batchSize ? 'success' : 'warning'}
            />
          </Stack>

          {/* Warning for insufficient resources */}
          {!validation.available && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              <Typography variant="body2">
                Cannot produce {batchSize} unit(s). Maximum possible with current
                inventory: <strong>{validation.maxBatchSize}</strong>
              </Typography>
            </Alert>
          )}

          {/* Component Details Table */}
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Component ID</TableCell>
                  <TableCell align="right">Required</TableCell>
                  <TableCell align="right">Available</TableCell>
                  <TableCell align="right">Shortfall</TableCell>
                  <TableCell align="center">Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {validation.components.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography variant="body2" color="text.secondary">
                        No components configured for this workflow
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {validation.components.map((component, index) => {
                  const isSufficient = component.shortfall === 0;
                  return (
                    <TableRow
                      key={index}
                      sx={{
                        backgroundColor: isSufficient ? 'inherit' : 'error.light',
                        '&:hover': {
                          backgroundColor: isSufficient
                            ? 'action.hover'
                            : 'error.main',
                        },
                      }}
                    >
                      <TableCell>
                        <Typography variant="body2" fontWeight="medium">
                          {component.componentId}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2">
                          {component.required}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography
                          variant="body2"
                          color={isSufficient ? 'success.main' : 'error.main'}
                          fontWeight="medium"
                        >
                          {component.available}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Typography
                          variant="body2"
                          color={isSufficient ? 'text.secondary' : 'error.main'}
                          fontWeight={isSufficient ? 'normal' : 'bold'}
                        >
                          {component.shortfall > 0 ? component.shortfall : '-'}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        {isSufficient ? (
                          <CheckCircle color="success" fontSize="small" />
                        ) : (
                          <Warning color="error" fontSize="small" />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Summary */}
          {validation.components.length > 0 && (
            <Box mt={2}>
              <Typography variant="body2" color="text.secondary">
                Total components checked: {validation.components.length}
                {validation.components.some((c) => c.shortfall > 0) && (
                  <>
                    {' '}
                    | <strong style={{ color: '#d32f2f' }}>
                      {validation.components.filter((c) => c.shortfall > 0).length}
                    </strong>{' '}
                    with shortfall
                  </>
                )}
              </Typography>
            </Box>
          )}
        </Box>
      )}

      {/* Initial State */}
      {!validation && !error && !isLoading && (
        <Alert severity="info">
          Enter a batch size and click "Check Resources" to validate inventory
          availability.
        </Alert>
      )}
    </Paper>
  );
};

export default ResourceAllocationCheck;
