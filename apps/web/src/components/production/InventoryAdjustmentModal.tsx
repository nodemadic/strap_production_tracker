import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Box,
  Typography,
  Alert,
  CircularProgress,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { StandingInventory } from '@strap-tracker/shared/types';
import { updateStandingInventorySchema } from '@strap-tracker/shared/schemas/standing-inventory.schema';
import { standingInventoryService } from '@/services/api/standingInventoryService';
import { useToast } from '@/hooks/useToast';

/**
 * Story 4.5.4: Inventory Adjustment Modal Component
 * AC #8: Engineers see "Edit" button on inventory items; clicking opens modal dialog for count adjustment
 * AC #10: Modal dialog allows setting current count and target count with save/cancel actions
 */

interface InventoryAdjustmentModalProps {
  open: boolean;
  inventory: StandingInventory;
  onClose: () => void;
  onSave: () => void;
}

interface FormData {
  currentCount: number;
  targetCount: number;
  reason?: string;
}

const InventoryAdjustmentModal: React.FC<InventoryAdjustmentModalProps> = ({
  open,
  inventory,
  onClose,
  onSave,
}) => {
  const { showSuccess, showError } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
    reset,
  } = useForm<FormData>({
    resolver: zodResolver(updateStandingInventorySchema),
    defaultValues: {
      currentCount: inventory.currentCount,
      targetCount: inventory.targetCount,
      reason: '',
    },
  });

  // Reset form when modal opens with new inventory data
  useEffect(() => {
    if (open) {
      reset({
        currentCount: inventory.currentCount,
        targetCount: inventory.targetCount,
        reason: '',
      });
    }
  }, [open, inventory, reset]);

  // Mutation for updating inventory counts
  const updateMutation = useMutation({
    mutationFn: async (data: FormData) => {
      return standingInventoryService.updateCounts(
        inventory.id,
        data.currentCount,
        data.targetCount,
        data.reason
      );
    },
    onSuccess: () => {
      showSuccess('Standing inventory updated successfully');
      onSave();
    },
    onError: (error: any) => {
      showError(error.message || 'Failed to update standing inventory');
      setIsSubmitting(false);
    },
  });

  const onSubmit = async (data: FormData) => {
    // Only submit if something changed
    if (data.currentCount === inventory.currentCount && data.targetCount === inventory.targetCount) {
      onClose();
      return;
    }

    setIsSubmitting(true);
    await updateMutation.mutateAsync(data);
    setIsSubmitting(false);
  };

  const handleCancel = () => {
    reset();
    onClose();
  };

  // Calculate what the new percentage would be
  const previewPercentage = (currentCount: number, targetCount: number) => {
    if (targetCount <= 0) return 0;
    return Math.min((currentCount / targetCount) * 100, 100);
  };

  return (
    <Dialog open={open} onClose={handleCancel} maxWidth="sm" fullWidth>
      <DialogTitle>
        Adjust Standing Inventory
        <Typography variant="body2" color="text.secondary">
          {inventory.productLine}
          {inventory.size && ` - Size ${inventory.size}`}
        </Typography>
      </DialogTitle>

      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Current Count Input */}
            <Controller
              name="currentCount"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Current Count"
                  type="number"
                  fullWidth
                  error={!!errors.currentCount}
                  helperText={errors.currentCount?.message}
                  InputProps={{
                    inputProps: { min: 0 },
                  }}
                  onChange={(e) => field.onChange(parseInt(e.target.value, 10) || 0)}
                />
              )}
            />

            {/* Target Count Input */}
            <Controller
              name="targetCount"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Target Count"
                  type="number"
                  fullWidth
                  error={!!errors.targetCount}
                  helperText={errors.targetCount?.message}
                  InputProps={{
                    inputProps: { min: 1 },
                  }}
                  onChange={(e) => field.onChange(parseInt(e.target.value, 10) || 1)}
                />
              )}
            />

            {/* Reason for Adjustment (Optional) */}
            <Controller
              name="reason"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Reason for Adjustment (Optional)"
                  multiline
                  rows={2}
                  fullWidth
                  error={!!errors.reason}
                  helperText={errors.reason?.message}
                />
              )}
            />

            {/* Show preview of changes if values are different */}
            {isDirty && (
              <Alert severity="info" sx={{ mt: 1 }}>
                <Typography variant="body2">
                  Changes:
                  {control._formValues.currentCount !== inventory.currentCount && (
                    <Box component="span" sx={{ display: 'block' }}>
                      Current: {inventory.currentCount} → {control._formValues.currentCount}
                    </Box>
                  )}
                  {control._formValues.targetCount !== inventory.targetCount && (
                    <Box component="span" sx={{ display: 'block' }}>
                      Target: {inventory.targetCount} → {control._formValues.targetCount}
                    </Box>
                  )}
                  <Box component="span" sx={{ display: 'block', mt: 1 }}>
                    Completion: {previewPercentage(inventory.currentCount, inventory.targetCount).toFixed(0)}% →{' '}
                    {previewPercentage(control._formValues.currentCount, control._formValues.targetCount).toFixed(0)}%
                  </Box>
                </Typography>
              </Alert>
            )}
          </Box>
        </DialogContent>

        <DialogActions>
          <Button onClick={handleCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={isSubmitting || !isDirty}
            startIcon={isSubmitting && <CircularProgress size={20} />}
          >
            Save Changes
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default InventoryAdjustmentModal;