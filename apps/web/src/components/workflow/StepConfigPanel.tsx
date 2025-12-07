/**
 * Step Configuration Panel Component
 * Story 3.2: Task 9 - Step Configuration Panel
 * Form for editing step properties, resource consumption, and validation rules
 */

import React, { useEffect, useState } from 'react';
import { useForm, Controller, SubmitHandler } from 'react-hook-form';
import {
  Paper,
  Typography,
  TextField,
  Button,
  Stack,
  MenuItem,
  InputAdornment,
  Tabs,
  Tab,
} from '@mui/material';
import { Settings, Inventory } from '@mui/icons-material';
import { StepType } from '@shared/types/workflow';
import type { RequiredComponent, ConditionalConsumption } from '@shared/types/workflow';
import type { Component } from '@shared/types';
import { useWorkflowStore } from '@/stores/workflowStore';
import { ResourceConsumptionConfig } from './ResourceConsumptionConfig';
import { componentService } from '@/services/api/componentService';

interface StepConfigPanelProps {
  stepId: string | null;
}

interface StepFormData {
  name: string;
  type: StepType;
  instructions?: string;
  estimatedDuration: number;
  requiredComponents: RequiredComponent[];
  conditionalComponents?: ConditionalConsumption[];
}

/**
 * StepConfigPanel - Configuration form for workflow steps
 */
export const StepConfigPanel: React.FC<StepConfigPanelProps> = ({ stepId }) => {
  const { steps, updateStep } = useWorkflowStore();
  const step = stepId ? steps.get(stepId) : null;

  const [activeTab, setActiveTab] = useState(0);
  const [availableComponents, setAvailableComponents] = useState<Component[]>([]);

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
      type: StepType.Manual,
      instructions: '',
      estimatedDuration: 0,
      requiredComponents: [],
      conditionalComponents: [],
    },
  });

  const requiredComponents = watch('requiredComponents');
  const conditionalComponents = watch('conditionalComponents') || [];

  // Fetch available components from API
  useEffect(() => {
    const fetchComponents = async () => {
      try {
        const response = await componentService.getComponents({ includeInactive: false });
        setAvailableComponents(response.components);
      } catch (error) {
        console.error('Failed to fetch components:', error);
        // Fallback to empty array if fetch fails
        setAvailableComponents([]);
      }
    };

    fetchComponents();
  }, []);

  // Load step data into form
  useEffect(() => {
    if (step) {
      reset({
        name: step.name,
        type: step.type,
        instructions: step.instructions || '',
        estimatedDuration: step.estimatedDuration,
        requiredComponents: step.requiredComponents || [],
        conditionalComponents: step.conditionalComponents || [],
      });
    }
  }, [step, reset]);

  const onSubmit: SubmitHandler<StepFormData> = (data) => {
    if (!stepId) return;

    updateStep(stepId, {
      name: data.name,
      type: data.type,
      instructions: data.instructions,
      estimatedDuration: data.estimatedDuration,
      requiredComponents: data.requiredComponents,
      conditionalComponents: data.conditionalComponents,
    });
  };

  const handleResourceConsumptionChange = (
    required: RequiredComponent[],
    conditional: ConditionalConsumption[]
  ) => {
    setValue('requiredComponents', required, { shouldDirty: true });
    setValue('conditionalComponents', conditional, { shouldDirty: true });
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

      {/* Tabs for Basic vs Resource Consumption */}
      <Tabs value={activeTab} onChange={(_, newValue) => setActiveTab(newValue)} sx={{ mb: 2 }}>
        <Tab icon={<Settings />} label="Basic" iconPosition="start" />
        <Tab icon={<Inventory />} label="Resources" iconPosition="start" />
      </Tabs>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Stack spacing={3}>
          {/* Tab 0: Basic Configuration */}
          {activeTab === 0 && (
            <>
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
                    <MenuItem value={StepType.Manual}>Manual Action</MenuItem>
                    <MenuItem value={StepType.ResourceConsumption}>Resource Consumption</MenuItem>
                    <MenuItem value={StepType.QualityGate}>Quality Gate</MenuItem>
                    <MenuItem value={StepType.PCBAssignment}>PCB Assignment</MenuItem>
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
            </>
          )}

          {/* Tab 1: Resource Consumption Configuration */}
          {activeTab === 1 && (
            <ResourceConsumptionConfig
              requiredComponents={requiredComponents}
              conditionalComponents={conditionalComponents}
              onChange={handleResourceConsumptionChange}
              availableComponents={availableComponents.map(c => ({ id: c.id, name: c.name, sku: c.sku }))}
            />
          )}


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
