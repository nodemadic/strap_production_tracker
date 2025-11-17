/**
 * Batch Strap Create Dialog Component
 * Story 4.2: Strap Creation and Initialization - AC #4, #5
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
  CircularProgress,
  Alert,
  Box,
  LinearProgress,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { StrapCreateBatchSchema } from '@strap-tracker/shared/schemas/strap.schema';
import { StrapCreateBatch, StrapPriority } from '@strap-tracker/shared/types';
import * as strapService from '../../services/api/strapService';

interface BatchStrapCreateDialogProps {
  open: boolean;
  workflowId: string;
  workflowName: string;
  onClose: () => void;
  onSuccess?: (result: { successful: string[]; totalCreated: number }) => void;
}

export const BatchStrapCreateDialog: React.FC<BatchStrapCreateDialogProps> = ({
  open,
  workflowId,
  workflowName,
  onClose,
  onSuccess,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ successful: string[]; failed: any[]; totalCreated: number } | null>(null);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
    reset,
  } = useForm<StrapCreateBatch>({
    resolver: zodResolver(StrapCreateBatchSchema),
    defaultValues: {
      workflowId,
      quantity: 1,
      priority: StrapPriority.Normal,
      notes: undefined,
    },
  });

  const quantity = watch('quantity');

  const onSubmit = async (data: StrapCreateBatch) => {
    setIsCreating(true);
    setError(null);
    setResult(null);

    try {
      const batchResult = await strapService.createBatch(
        data.workflowId,
        data.quantity,
        {
          priority: data.priority,
          orderId: data.orderId,
          notes: data.notes,
        }
      );

      setResult(batchResult);
      setIsCreating(false);

      if (batchResult.failed.length === 0) {
        onSuccess?.(batchResult);
        setTimeout(() => {
          handleClose();
        }, 2000);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create batch');
      setIsCreating(false);
    }
  };

  const handleClose = () => {
    reset();
    setError(null);
    setResult(null);
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Create Batch Straps</DialogTitle>
      <DialogContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ mt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {result && (
            <Alert
              severity={result.failed.length > 0 ? 'warning' : 'success'}
              sx={{ mb: 2 }}
            >
              <Typography variant="body2">
                Successfully created {result.totalCreated} of {quantity} straps
              </Typography>
              {result.failed.length > 0 && (
                <Typography variant="caption" color="error">
                  {result.failed.length} failed
                </Typography>
              )}
            </Alert>
          )}

          <Typography variant="body2" gutterBottom>
            Workflow: <strong>{workflowName}</strong>
          </Typography>

          <Controller
            name="quantity"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Quantity *"
                type="number"
                fullWidth
                sx={{ mt: 2, mb: 2 }}
                disabled={isCreating}
                error={!!errors.quantity}
                helperText={errors.quantity?.message || 'Enter number of straps (1-100)'}
                inputProps={{ min: 1, max: 100 }}
              />
            )}
          />

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel id="batch-priority-label">Priority</InputLabel>
            <Controller
              name="priority"
              control={control}
              render={({ field }) => (
                <Select
                  {...field}
                  labelId="batch-priority-label"
                  id="batch-priority-select"
                  label="Priority"
                  disabled={isCreating}
                >
                  <MenuItem value={StrapPriority.Normal}>Normal</MenuItem>
                  <MenuItem value={StrapPriority.High}>High</MenuItem>
                  <MenuItem value={StrapPriority.Urgent}>Urgent</MenuItem>
                </Select>
              )}
            />
          </FormControl>

          <Controller
            name="notes"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Production Notes"
                multiline
                rows={3}
                fullWidth
                disabled={isCreating}
                error={!!errors.notes}
                helperText={errors.notes?.message}
              />
            )}
          />

          {isCreating && (
            <Box sx={{ mt: 2 }}>
              <LinearProgress />
              <Typography variant="caption" sx={{ mt: 1, display: 'block', textAlign: 'center' }}>
                Creating {quantity} straps...
              </Typography>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isCreating}>
          {result && result.failed.length === 0 ? 'Close' : 'Cancel'}
        </Button>
        <Button
          onClick={handleSubmit(onSubmit)}
          variant="contained"
          disabled={isCreating || !!result}
          startIcon={isCreating && <CircularProgress size={20} />}
        >
          {isCreating ? 'Creating...' : 'Create Batch'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
