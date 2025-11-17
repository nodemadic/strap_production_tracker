/**
 * Consumption Preview Component
 * Story 3.3: Task 10 - Consumption Preview Panel
 * Displays total resource consumption preview with inventory warnings
 */

import React, { useEffect } from 'react';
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
  Chip,
  Alert,
  CircularProgress,
  Stack,
  Divider,
} from '@mui/material';
import {
  CheckCircle,
  Warning,
  Error as ErrorIcon,
} from '@mui/icons-material';
import { useWorkflowStore } from '@/stores/workflowStore';
import { previewConsumption } from '@/services/api/workflowService';
import type { PreviewConsumptionRequest } from '@shared/types/workflow';

interface ConsumptionPreviewProps {
  workflowId: string;
  parameters?: Record<string, any>;
  autoRefresh?: boolean;
}

/**
 * ConsumptionPreview - Shows total resource requirements and inventory status
 */
export const ConsumptionPreview: React.FC<ConsumptionPreviewProps> = ({
  workflowId,
  parameters = {},
  autoRefresh = false,
}) => {
  const {
    consumptionPreview,
    setConsumptionPreview,
    isLoadingConsumption,
    setLoadingConsumption,
  } = useWorkflowStore();

  // Fetch consumption preview
  const fetchPreview = async () => {
    if (!workflowId) return;

    setLoadingConsumption(true);
    try {
      const request: PreviewConsumptionRequest = {
        parameters: Object.keys(parameters).length > 0 ? parameters : undefined,
      };
      const preview = await previewConsumption(workflowId, request);
      setConsumptionPreview(preview);
    } catch (error: any) {
      console.error('Failed to fetch consumption preview:', error);
      setConsumptionPreview(null);
    } finally {
      setLoadingConsumption(false);
    }
  };

  // Fetch on mount and when parameters change
  useEffect(() => {
    fetchPreview();
  }, [workflowId, JSON.stringify(parameters)]);

  // Auto-refresh logic
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(fetchPreview, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, [autoRefresh, workflowId, JSON.stringify(parameters)]);

  if (isLoadingConsumption) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" p={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (!consumptionPreview) {
    return (
      <Alert severity="info">
        No consumption preview available. Configure resource consumption for workflow steps.
      </Alert>
    );
  }

  const { totalComponents, hasSufficientInventory, insufficientComponents } =
    consumptionPreview;

  return (
    <Box>
      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="h6" gutterBottom>
          Resource Consumption Preview
        </Typography>

        {/* Summary Status */}
        <Stack direction="row" spacing={2} mb={2}>
          <Chip
            icon={hasSufficientInventory ? <CheckCircle /> : <ErrorIcon />}
            label={
              hasSufficientInventory
                ? 'All Resources Available'
                : 'Insufficient Inventory'
            }
            color={hasSufficientInventory ? 'success' : 'error'}
          />
          <Chip
            label={`${totalComponents.length} Component${
              totalComponents.length !== 1 ? 's' : ''
            } Required`}
            variant="outlined"
          />
        </Stack>

        {/* Insufficient Inventory Warning */}
        {!hasSufficientInventory && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography variant="body2">
              <strong>Warning:</strong> Insufficient inventory for{' '}
              {insufficientComponents.length} component(s). Production cannot proceed
              without adequate stock.
            </Typography>
          </Alert>
        )}

        <Divider sx={{ my: 2 }} />

        {/* Component Breakdown Table */}
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Step</TableCell>
                <TableCell>Component</TableCell>
                <TableCell>SKU</TableCell>
                <TableCell align="right">Required</TableCell>
                <TableCell align="right">Available</TableCell>
                <TableCell align="center">Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {totalComponents.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No components configured for this workflow
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {totalComponents.map((component, index) => (
                <TableRow
                  key={index}
                  sx={{
                    backgroundColor: component.sufficient
                      ? 'inherit'
                      : 'error.light',
                    '&:hover': {
                      backgroundColor: component.sufficient
                        ? 'action.hover'
                        : 'error.main',
                    },
                  }}
                >
                  <TableCell>
                    <Typography variant="body2">
                      {component.stepIndex + 1}. {component.stepName}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight="medium">
                      {component.componentName}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {component.componentSku}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight="medium">
                      {component.plannedQuantity}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Typography
                      variant="body2"
                      color={component.sufficient ? 'success.main' : 'error.main'}
                      fontWeight="medium"
                    >
                      {component.availableStock}
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    {component.sufficient ? (
                      <CheckCircle color="success" fontSize="small" />
                    ) : (
                      <Warning color="error" fontSize="small" />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Summary */}
        {totalComponents.length > 0 && (
          <Box mt={2}>
            <Typography variant="body2" color="text.secondary">
              Total components required:{' '}
              <strong>
                {totalComponents.reduce((sum, c) => sum + c.plannedQuantity, 0)}
              </strong>{' '}
              units across {totalComponents.length} component type(s)
            </Typography>
          </Box>
        )}
      </Paper>
    </Box>
  );
};

export default ConsumptionPreview;
