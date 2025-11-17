/**
 * Consumption Override Dialog Component
 * Story 3.3: Task 12 - Consumption Override Interface
 * Allows overriding planned consumption with actual consumption during production
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Box,
  Alert,
  Stack,
} from '@mui/material';
import { Warning } from '@mui/icons-material';
import type { ConsumptionOverride, RequiredComponent } from '@shared/types/workflow';

interface ConsumptionOverrideDialogProps {
  open: boolean;
  onClose: () => void;
  plannedConsumption: RequiredComponent[];
  onSubmit: (overrides: ConsumptionOverride[]) => void;
  componentNames: Record<string, string>; // componentId -> component name
}

interface OverrideState {
  actualQuantity: number;
  reason: string;
}

/**
 * ConsumptionOverrideDialog - Override planned consumption during production
 */
export const ConsumptionOverrideDialog: React.FC<ConsumptionOverrideDialogProps> = ({
  open,
  onClose,
  plannedConsumption,
  onSubmit,
  componentNames,
}) => {
  const [overrides, setOverrides] = useState<Map<string, OverrideState>>(new Map());
  const [globalReason, setGlobalReason] = useState<string>('');

  const handleActualQuantityChange = (componentId: string, value: number) => {
    setOverrides((prev) => {
      const next = new Map(prev);
      const existing = next.get(componentId) || { actualQuantity: value, reason: '' };
      next.set(componentId, { ...existing, actualQuantity: value });
      return next;
    });
  };

  const handleReasonChange = (componentId: string, value: string) => {
    setOverrides((prev) => {
      const next = new Map(prev);
      const existing = next.get(componentId) || { actualQuantity: 0, reason: value };
      next.set(componentId, { ...existing, reason: value });
      return next;
    });
  };

  const handleSubmit = () => {
    const overrideList: ConsumptionOverride[] = [];

    plannedConsumption.forEach((component) => {
      const override = overrides.get(component.componentId);
      const plannedQty =
        typeof component.quantity === 'number' ? component.quantity : 0;
      const actualQty = override?.actualQuantity ?? plannedQty;

      // Only include if different from planned
      if (actualQty !== plannedQty) {
        overrideList.push({
          componentId: component.componentId,
          actualQuantity: actualQty,
          reason: override?.reason || globalReason || 'Manual override',
        });
      }
    });

    onSubmit(overrideList);
    handleClose();
  };

  const handleClose = () => {
    setOverrides(new Map());
    setGlobalReason('');
    onClose();
  };

  const hasChanges = Array.from(overrides.values()).some((override, index) => {
    const planned = plannedConsumption[index];
    const plannedQty = typeof planned.quantity === 'number' ? planned.quantity : 0;
    return override.actualQuantity !== plannedQty;
  });

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>Override Consumption</DialogTitle>

      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }}>
          <Typography variant="body2">
            Overriding consumption allows you to record actual quantities used during
            production. This is important for accurate inventory tracking and variance
            analysis.
          </Typography>
        </Alert>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Component</TableCell>
                <TableCell align="right">Planned</TableCell>
                <TableCell align="right">Actual</TableCell>
                <TableCell>Variance</TableCell>
                <TableCell>Reason (optional)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {plannedConsumption.map((component) => {
                const componentId = component.componentId;
                const plannedQty =
                  typeof component.quantity === 'number' ? component.quantity : 0;
                const override = overrides.get(componentId);
                const actualQty = override?.actualQuantity ?? plannedQty;
                const variance = actualQty - plannedQty;

                return (
                  <TableRow key={componentId}>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {componentNames[componentId] || componentId}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2">{plannedQty}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <TextField
                        type="number"
                        value={actualQty}
                        onChange={(e) =>
                          handleActualQuantityChange(
                            componentId,
                            parseFloat(e.target.value) || 0
                          )
                        }
                        size="small"
                        sx={{ width: 80 }}
                        inputProps={{ min: 0, step: 0.1 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Box display="flex" alignItems="center">
                        {variance !== 0 && <Warning fontSize="small" color="warning" />}
                        <Typography
                          variant="body2"
                          color={variance > 0 ? 'error' : 'success'}
                          fontWeight="medium"
                          ml={0.5}
                        >
                          {variance > 0 ? '+' : ''}
                          {variance.toFixed(1)}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <TextField
                        value={override?.reason || ''}
                        onChange={(e) => handleReasonChange(componentId, e.target.value)}
                        size="small"
                        placeholder="Why different?"
                        sx={{ minWidth: 150 }}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Global Reason */}
        <Box mt={2}>
          <TextField
            label="Global Reason (applies to all overrides without specific reason)"
            value={globalReason}
            onChange={(e) => setGlobalReason(e.target.value)}
            fullWidth
            multiline
            rows={2}
            placeholder="e.g., Material waste during cutting, Quality control reject"
          />
        </Box>

        {hasChanges && (
          <Alert severity="info" sx={{ mt: 2 }}>
            <Typography variant="body2">
              {Array.from(overrides.values()).filter((o, i) => {
                const planned = plannedConsumption[i];
                const plannedQty =
                  typeof planned.quantity === 'number' ? planned.quantity : 0;
                return o.actualQuantity !== plannedQty;
              }).length}{' '}
              component(s) will be overridden
            </Typography>
          </Alert>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={!hasChanges}>
          Apply Overrides
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConsumptionOverrideDialog;
