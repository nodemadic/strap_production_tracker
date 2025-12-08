/**
 * Manual Strap Entry Dialog Component
 * Story 4.5.3: Prototype Size System & Manual Kanban Entry - AC #5, #6, #7, #8, #9
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Typography,
  CircularProgress,
  Alert,
  Box,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { StrapCreateSchema } from '@shared/schemas/strap.schema';
import { StrapCreate, StrapPriority, StrapSize, Workflow } from '@shared/types';
import { useKanbanStore } from '../../stores/kanbanStore';

interface ManualStrapEntryDialogProps {
  open: boolean;
  workflow: Workflow | null;
  onClose: () => void;
  onSuccess?: (strapUid: string) => void;
}

export const ManualStrapEntryDialog: React.FC<ManualStrapEntryDialogProps> = ({
  open,
  workflow,
  onClose,
  onSuccess,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createStrap = useKanbanStore(state => state.createStrap);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StrapCreate>({
    resolver: zodResolver(StrapCreateSchema),
    defaultValues: {
      workflowId: workflow?.id || '',
      priority: StrapPriority.Normal,
      orderId: undefined,
      notes: undefined,
      size: undefined, // Story 4.5.3: Size field for manual entry
    },
  });

  const onSubmit = async (data: StrapCreate) => {
    setIsCreating(true);
    setError(null);

    try {
      const strap = await createStrap(data);
      setIsCreating(false);
      onSuccess?.(strap.uid);
      handleClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create strap');
      setIsCreating(false);
    }
  };

  const handleClose = () => {
    reset();
    setError(null);
    onClose();
  };

  if (!workflow) {
    return null;
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle>Create New Strap</DialogTitle>
      <DialogContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ mt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {/* Workflow Info Display */}
          <Box sx={{ mb: 3, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
            <Typography variant="subtitle2" gutterBottom>
              Workflow
            </Typography>
            <Typography variant="body1" fontWeight="medium">
              {workflow.name} (v{workflow.version})
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Product Line: <strong>{workflow.productLine}</strong>
            </Typography>
          </Box>

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel id="manual-size-label">Size</InputLabel>
            <Controller
              name="size"
              control={control}
              render={({ field }) => (
                <Select
                  {...field}
                  value={field.value || ''}
                  labelId="manual-size-label"
                  id="manual-size-select"
                  label="Size"
                  disabled={isCreating}
                  inputProps={{
                    'aria-label': 'Size',
                    name: 'size'
                  }}
                >
                  <MenuItem value="">None</MenuItem>
                  <MenuItem value={StrapSize.S}>Small (S)</MenuItem>
                  <MenuItem value={StrapSize.M}>Medium (M)</MenuItem>
                  <MenuItem value={StrapSize.L}>Large (L)</MenuItem>
                  <MenuItem value={StrapSize.NA}>N/A</MenuItem>
                </Select>
              )}
            />
          </FormControl>

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel id="manual-priority-label">Priority</InputLabel>
            <Controller
              name="priority"
              control={control}
              render={({ field }) => (
                <Select
                  {...field}
                  labelId="manual-priority-label"
                  id="manual-priority-select"
                  label="Priority"
                  disabled={isCreating}
                  inputProps={{
                    'aria-label': 'Priority',
                    name: 'priority'
                  }}
                >
                  <MenuItem value={StrapPriority.Normal}>Normal</MenuItem>
                  <MenuItem value={StrapPriority.High}>High</MenuItem>
                  <MenuItem value={StrapPriority.Urgent}>Urgent</MenuItem>
                </Select>
              )}
            />
          </FormControl>

          <Controller
            name="orderId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Order ID (Optional)"
                fullWidth
                sx={{ mb: 2 }}
                disabled={isCreating}
                error={!!errors.orderId}
                helperText={errors.orderId?.message}
              />
            )}
          />

          <Controller
            name="notes"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Production Notes (Optional)"
                multiline
                rows={3}
                fullWidth
                disabled={isCreating}
                error={!!errors.notes}
                helperText={errors.notes?.message}
              />
            )}
          />

          {workflow.steps.length > 0 && (
            <Box sx={{ mt: 2, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
              <Typography variant="subtitle2" gutterBottom>
                Initial Step: {workflow.steps[0].name}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                Required Components:
              </Typography>
              {(workflow.steps[0].requiredComponents || []).map((comp: any, idx: number) => (
                <Typography key={idx} variant="body2">
                  • {comp.quantity}x Component ID: {comp.componentId}
                </Typography>
              ))}
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isCreating}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit(onSubmit)}
          variant="contained"
          disabled={isCreating}
          startIcon={isCreating && <CircularProgress size={20} />}
        >
          {isCreating ? 'Creating...' : 'Create Strap'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
