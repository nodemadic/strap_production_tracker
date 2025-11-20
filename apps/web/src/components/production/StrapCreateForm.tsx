/**
 * Strap Create Form Component
 * Story 4.2: Strap Creation and Initialization - AC #1, #3
 */

import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Typography,
  CircularProgress,
  Alert,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { StrapCreateSchema } from '@strap-tracker/shared/schemas/strap.schema';
import { StrapCreate, StrapPriority, StrapSize, Workflow } from '@strap-tracker/shared/types';
import { useKanbanStore } from '../../stores/kanbanStore';

interface StrapCreateFormProps {
  workflows: Workflow[];
  onSuccess?: (strapUid: string) => void;
  onCancel?: () => void;
}

export const StrapCreateForm: React.FC<StrapCreateFormProps> = ({
  workflows,
  onSuccess,
  onCancel,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);

  const createStrap = useKanbanStore(state => state.createStrap);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<StrapCreate>({
    resolver: zodResolver(StrapCreateSchema),
    defaultValues: {
      workflowId: '',
      priority: StrapPriority.Normal,
      orderId: undefined,
      notes: undefined,
      size: undefined, // Story 4.5.3: Optional size field
    },
  });

  const workflowId = watch('workflowId');

  // Update selected workflow when workflowId changes
  useEffect(() => {
    const workflow = workflows.find(w => w.id === workflowId);
    setSelectedWorkflow(workflow || null);
  }, [workflowId, workflows]);

  const onSubmit = async (data: StrapCreate) => {
    setIsCreating(true);
    setError(null);

    try {
      const strap = await createStrap(data);
      setIsCreating(false);
      onSuccess?.(strap.uid);
    } catch (err: any) {
      setError(err.message || 'Failed to create strap');
      setIsCreating(false);
    }
  };

  const activeWorkflows = workflows.filter(w => w.isActive);

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom>
        Create New Strap
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <FormControl fullWidth sx={{ mb: 2 }} error={!!errors.workflowId}>
        <InputLabel id="workflow-label">Workflow *</InputLabel>
        <Controller
          name="workflowId"
          control={control}
          render={({ field }) => (
            <Select
              {...field}
              labelId="workflow-label"
              id="workflow-select"
              label="Workflow *"
              disabled={isCreating}
              inputProps={{
                'aria-label': 'Workflow',
                name: 'workflowId'
              }}
            >
              {activeWorkflows.map(workflow => (
                <MenuItem key={workflow.id} value={workflow.id}>
                  {workflow.name} (v{workflow.version})
                </MenuItem>
              ))}
            </Select>
          )}
        />
        {errors.workflowId && (
          <Typography variant="caption" color="error">
            {errors.workflowId.message}
          </Typography>
        )}
      </FormControl>

      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel id="priority-label">Priority</InputLabel>
        <Controller
          name="priority"
          control={control}
          render={({ field }) => (
            <Select
              {...field}
              labelId="priority-label"
              id="priority-select"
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

      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel id="size-label">Size</InputLabel>
        <Controller
          name="size"
          control={control}
          render={({ field }) => (
            <Select
              {...field}
              labelId="size-label"
              id="size-select"
              label="Size"
              disabled={isCreating}
              inputProps={{
                'aria-label': 'Size',
                name: 'size'
              }}
            >
              <MenuItem value={StrapSize.S}>Small (S)</MenuItem>
              <MenuItem value={StrapSize.M}>Medium (M)</MenuItem>
              <MenuItem value={StrapSize.L}>Large (L)</MenuItem>
              <MenuItem value={StrapSize.NA}>N/A</MenuItem>
            </Select>
          )}
        />
      </FormControl>

      <Controller
        name="notes"
        control={control}
        render={({ field }: { field: any }) => (
          <TextField
            {...field}
            label="Production Notes"
            multiline
            rows={3}
            fullWidth
            sx={{ mb: 2 }}
            disabled={isCreating}
            error={!!errors.notes}
            helperText={errors.notes?.message}
          />
        )}
      />

      {selectedWorkflow && selectedWorkflow.steps.length > 0 && (
        <Box sx={{ mb: 2, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
          <Typography variant="subtitle2" gutterBottom>
            Step 0 Components:
          </Typography>
          {selectedWorkflow.steps[0].requiredComponents.map((comp: any, idx: number) => (
            <Typography key={idx} variant="body2">
              • {comp.quantity}x Component ID: {comp.componentId}
            </Typography>
          ))}
        </Box>
      )}

      <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
        {onCancel && (
          <Button onClick={onCancel} disabled={isCreating}>
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          variant="contained"
          disabled={isCreating || !workflowId}
          startIcon={isCreating && <CircularProgress size={20} />}
        >
          {isCreating ? 'Creating...' : 'Create Strap'}
        </Button>
      </Box>
    </Box>
  );
};
