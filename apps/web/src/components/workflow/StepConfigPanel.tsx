/**
 * Step Configuration Panel Component
 * Story 3.2: Task 9 - Step Configuration Panel
 * Form for editing step properties, resource consumption, and validation rules
 */

import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  Stack,
  Divider,
  MenuItem,
  InputAdornment,
} from '@mui/material';
import { Add, Delete } from '@mui/icons-material';
import type { WorkflowStep } from '@shared/types/workflow';
import { useWorkflowStore } from '@/stores/workflowStore';

interface StepConfigPanelProps {
  stepId: string | null;
}

interface StepFormData {
  name: string;
  type: WorkflowStep['type'];
  instructions?: string;
  estimatedDuration: number;
  requiredComponents: {
    componentId: string;
    quantity: number;
    consumeOnComplete: boolean;
  }[];
}

/**
 * StepConfigPanel - Configuration form for workflow steps
 */
export const StepConfigPanel: React.FC<StepConfigPanelProps> = ({ stepId }) => {
  const { steps, updateStep } = useWorkflowStore();
  const step = stepId ? steps.get(stepId) : null;

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<StepFormData>({
    defaultValues: {
      name: '',
      type: 'Manual',
      instructions: '',
      estimatedDuration: 0,
      requiredComponents: [],
    },
  });

  const requiredComponents = watch('requiredComponents');

  // Load step data into form
  useEffect(() => {
    if (step) {
      reset({
        name: step.name,
        type: step.type,
        instructions: step.instructions || '',
        estimatedDuration: step.estimatedDuration,
        requiredComponents: step.requiredComponents || [],
      });
    }
  }, [step, reset]);

  const onSubmit = (data: StepFormData) => {
    if (!stepId) return;

    updateStep(stepId, {
      name: data.name,
      type: data.type,
      instructions: data.instructions,
      estimatedDuration: data.estimatedDuration,
      requiredComponents: data.requiredComponents,
    });
  };

  const handleAddComponent = () => {
    const newComponents = [
      ...requiredComponents,
      { componentId: '', quantity: 1, consumeOnComplete: true },
    ];
    setValue('requiredComponents', newComponents, { shouldDirty: true });
  };

  const handleRemoveComponent = (index: number) => {
    const newComponents = requiredComponents.filter((_, i) => i !== index);
    setValue('requiredComponents', newComponents, { shouldDirty: true });
  };

  if (!step) {
    return (
      <Paper sx={{ p: 2, height: '600px', overflow: 'auto' }}>
        <Typography variant="h6" mb={2}>
          Step Configuration
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Select a step to configure
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 2, height: '600px', overflow: 'auto' }}>
      <Typography variant="h6" mb={2}>
        Step Configuration
      </Typography>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Stack spacing={3}>
          {/* Step Name */}
          <Controller
            name="name"
            control={control}
            rules={{ required: 'Name is required' }}
            render={({ field }) => (
              <TextField
                {...field}
                label="Step Name"
                fullWidth
                required
                error={!!errors.name}
                helperText={errors.name?.message}
              />
            )}
          />

          {/* Step Type */}
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Step Type"
                select
                fullWidth
                required
              >
                <MenuItem value="Manual">Manual Action</MenuItem>
                <MenuItem value="ResourceConsumption">Resource Consumption</MenuItem>
                <MenuItem value="QualityGate">Quality Gate</MenuItem>
                <MenuItem value="PCBAssignment">PCB Assignment</MenuItem>
              </TextField>
            )}
          />

          {/* Instructions */}
          <Controller
            name="instructions"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Instructions"
                fullWidth
                multiline
                rows={3}
                placeholder="Enter step instructions for technicians..."
              />
            )}
          />

          {/* Estimated Duration */}
          <Controller
            name="estimatedDuration"
            control={control}
            rules={{ min: { value: 0, message: 'Duration must be positive' } }}
            render={({ field }) => (
              <TextField
                {...field}
                label="Estimated Duration"
                type="number"
                fullWidth
                InputProps={{
                  endAdornment: <InputAdornment position="end">seconds</InputAdornment>,
                }}
                error={!!errors.estimatedDuration}
                helperText={errors.estimatedDuration?.message}
              />
            )}
          />

          <Divider />

          {/* Required Components Section */}
          <Box>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="subtitle2">Required Components</Typography>
              <Button
                size="small"
                startIcon={<Add />}
                onClick={handleAddComponent}
                variant="outlined"
              >
                Add Component
              </Button>
            </Box>

            <Stack spacing={2}>
              {requiredComponents.map((_, index) => (
                <Box key={index} sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                  <Box display="flex" alignItems="flex-start" gap={1}>
                    <Box flex={1}>
                      <Stack spacing={2}>
                        {/* Component ID (SKU or Name) */}
                        <Controller
                          name={`requiredComponents.${index}.componentId`}
                          control={control}
                          rules={{ required: 'Component ID is required' }}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Component ID/SKU"
                              size="small"
                              fullWidth
                              error={!!errors.requiredComponents?.[index]?.componentId}
                              helperText={
                                errors.requiredComponents?.[index]?.componentId?.message
                              }
                              placeholder="e.g., ENC-001, PCB-RESP-V2"
                            />
                          )}
                        />

                        {/* Quantity */}
                        <Controller
                          name={`requiredComponents.${index}.quantity`}
                          control={control}
                          rules={{
                            required: 'Quantity is required',
                            min: { value: 1, message: 'Quantity must be at least 1' },
                          }}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Quantity"
                              type="number"
                              size="small"
                              fullWidth
                              error={!!errors.requiredComponents?.[index]?.quantity}
                              helperText={errors.requiredComponents?.[index]?.quantity?.message}
                            />
                          )}
                        />

                        {/* Consume on Complete Toggle */}
                        <Controller
                          name={`requiredComponents.${index}.consumeOnComplete`}
                          control={control}
                          render={({ field }) => (
                            <TextField
                              {...field}
                              label="Consume Inventory"
                              select
                              size="small"
                              fullWidth
                              value={field.value ? 'true' : 'false'}
                              onChange={(e) => field.onChange(e.target.value === 'true')}
                            >
                              <MenuItem value="true">Yes - Consume on step completion</MenuItem>
                              <MenuItem value="false">No - Track only</MenuItem>
                            </TextField>
                          )}
                        />
                      </Stack>
                    </Box>

                    {/* Delete Button */}
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleRemoveComponent(index)}
                    >
                      <Delete />
                    </IconButton>
                  </Box>
                </Box>
              ))}
            </Stack>

            {requiredComponents.length === 0 && (
              <Typography variant="caption" color="text.secondary">
                No components configured. Click "Add Component" to specify required resources.
              </Typography>
            )}
          </Box>

          <Divider />

          {/* Save Button */}
          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={!isDirty}
          >
            Save Changes
          </Button>
        </Stack>
      </form>
    </Paper>
  );
};

export default StepConfigPanel;
