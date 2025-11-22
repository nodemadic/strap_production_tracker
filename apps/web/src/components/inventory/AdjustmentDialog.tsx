import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Box,
  Typography,
  Alert,
  CircularProgress,
  Stack,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAdjustInventory } from '@/hooks/useInventory';
import type { Component } from '@shared/types';
import { AdjustmentType } from '@shared/types';

/**
 * Zod schema for adjustment form validation
 */
const adjustmentSchema = z.object({
  adjustmentType: z.enum(['Increment', 'Decrement', 'Recount', 'Consumption']),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be positive'),
  reason: z
    .string()
    .min(1, 'Reason is required')
    .max(500, 'Reason must not exceed 500 characters'),
});

type AdjustmentFormData = z.infer<typeof adjustmentSchema>;

interface AdjustmentDialogProps {
  open: boolean;
  component: Component;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * Manual Adjustment Dialog Component
 * Story 2.3: Inventory Tracking and Adjustments
 */
export const AdjustmentDialog = ({
  open,
  component,
  onClose,
  onSuccess,
}: AdjustmentDialogProps) => {
  const [error, setError] = useState<string | null>(null);
  const adjustInventoryMutation = useAdjustInventory();

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
    reset,
  } = useForm<AdjustmentFormData>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: {
      adjustmentType: 'Increment',
      quantity: 0,
      reason: '',
    },
  });

  const adjustmentType = watch('adjustmentType');
  const quantity = watch('quantity');

  // Calculate new stock level preview
  const calculateNewStock = (): number => {
    const current = component.currentStock;
    switch (adjustmentType) {
      case 'Increment':
        return current + quantity;
      case 'Decrement':
      case 'Consumption':
        return current - quantity;
      case 'Recount':
        return quantity;
      default:
        return current;
    }
  };

  const newStock = calculateNewStock();
  const isNegative = newStock < 0;

  const onSubmit = async (data: AdjustmentFormData) => {
    try {
      setError(null);
      await adjustInventoryMutation.mutateAsync({
        componentId: component.id,
        data,
      });
      reset();
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to adjust inventory');
    }
  };

  const handleClose = () => {
    reset();
    setError(null);
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Adjust Inventory - {component.name}</DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent>
          <Stack spacing={3}>
            {/* Current Stock Display */}
            <Box
              sx={{
                p: 2,
                bgcolor: 'background.default',
                borderRadius: 1,
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="body2" color="text.secondary">
                Current Stock
              </Typography>
              <Typography variant="h5" fontWeight="bold">
                {component.currentStock} {component.unitOfMeasure}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                SKU: {component.sku}
              </Typography>
            </Box>

            {/* Adjustment Type */}
            <Controller
              name="adjustmentType"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth error={!!errors.adjustmentType}>
                  <InputLabel>Adjustment Type</InputLabel>
                  <Select {...field} label="Adjustment Type">
                    <MenuItem value="Increment">Increment (Add Stock)</MenuItem>
                    <MenuItem value="Decrement">Decrement (Remove Stock)</MenuItem>
                    <MenuItem value="Recount">Recount (Set Exact Amount)</MenuItem>
                    <MenuItem value="Consumption">Consumption (Used in Production)</MenuItem>
                  </Select>
                  {errors.adjustmentType && (
                    <Typography variant="caption" color="error">
                      {errors.adjustmentType.message}
                    </Typography>
                  )}
                </FormControl>
              )}
            />

            {/* Quantity */}
            <Controller
              name="quantity"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label={adjustmentType === 'Recount' ? 'New Stock Level' : 'Quantity'}
                  type="number"
                  fullWidth
                  error={!!errors.quantity}
                  helperText={errors.quantity?.message}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  InputProps={{
                    endAdornment: component.unitOfMeasure,
                  }}
                />
              )}
            />

            {/* Reason */}
            <Controller
              name="reason"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Reason"
                  multiline
                  rows={3}
                  fullWidth
                  error={!!errors.reason}
                  helperText={errors.reason?.message || 'Explain why this adjustment is being made'}
                  placeholder="e.g., Received shipment, damaged units removed, physical count correction..."
                />
              )}
            />

            {/* New Stock Preview */}
            {quantity > 0 && (
              <Box
                sx={{
                  p: 2,
                  bgcolor: isNegative ? 'error.light' : 'success.light',
                  borderRadius: 1,
                  border: '1px solid',
                  borderColor: isNegative ? 'error.main' : 'success.main',
                }}
              >
                <Typography variant="body2" color={isNegative ? 'error.dark' : 'success.dark'}>
                  New Stock Level
                </Typography>
                <Typography
                  variant="h5"
                  fontWeight="bold"
                  color={isNegative ? 'error.dark' : 'success.dark'}
                >
                  {newStock} {component.unitOfMeasure}
                </Typography>
                {isNegative && (
                  <Typography variant="caption" color="error.dark">
                    Warning: This will result in negative stock!
                  </Typography>
                )}
                {newStock <= component.reorderThreshold && !isNegative && (
                  <Typography variant="caption" color="warning.dark">
                    Warning: New stock is below reorder threshold ({component.reorderThreshold})
                  </Typography>
                )}
              </Box>
            )}

            {/* Error Alert */}
            {error && (
              <Alert severity="error" onClose={() => setError(null)}>
                {error}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={adjustInventoryMutation.isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={adjustInventoryMutation.isLoading || isNegative}
            startIcon={adjustInventoryMutation.isLoading && <CircularProgress size={20} />}
          >
            {adjustInventoryMutation.isLoading ? 'Adjusting...' : 'Confirm Adjustment'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
