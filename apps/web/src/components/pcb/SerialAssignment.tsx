import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Box,
  Button,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  FormHelperText,
  Typography,
  Paper,
  Stack,
  CircularProgress,
  Alert,
  Chip,
} from '@mui/material';
import FlashOnIcon from '@mui/icons-material/FlashOn';
import { useNextSerial, useCreatePCB } from '@/hooks/usePCB';
import { useComponentsByCategory } from '@/hooks/useComponents';

/**
 * Validation schema for PCB serial assignment form
 */
const serialAssignmentSchema = z.object({
  serialNumber: z
    .string()
    .regex(/^[0-9]{6}$/, 'Serial must be exactly 6 digits (e.g., 000042)'),
  firmwareVersion: z.string().min(1, 'Firmware version is required'),
  componentId: z.string().uuid('Please select a valid PCB component'),
});

type SerialAssignmentFormData = z.infer<typeof serialAssignmentSchema>;

interface SerialAssignmentProps {
  onSuccess?: (pcb: any) => void;
}

/**
 * SerialAssignment Component - Single PCB registration form
 * Story 2.2: PCB Serial Number Assignment System
 */
export const SerialAssignment = ({ onSuccess }: SerialAssignmentProps) => {
  const [useManualSerial, setUseManualSerial] = useState(false);

  // Fetch next available serial number
  const { data: nextSerialData, isLoading: isLoadingSerial, error: serialError } = useNextSerial();

  // Fetch PCB components for dropdown
  const { data: pcbComponents, isLoading: isLoadingComponents } = useComponentsByCategory('PCB');

  // Create PCB mutation
  const createPCBMutation = useCreatePCB();

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setValue,
    watch,
  } = useForm<SerialAssignmentFormData>({
    resolver: zodResolver(serialAssignmentSchema),
    defaultValues: {
      serialNumber: '',
      firmwareVersion: '',
      componentId: '',
    },
  });

  // Auto-populate serial number when fetched
  useEffect(() => {
    if (nextSerialData?.serialNumber && !useManualSerial) {
      setValue('serialNumber', nextSerialData.serialNumber);
    }
  }, [nextSerialData, setValue, useManualSerial]);

  const onSubmit = async (data: SerialAssignmentFormData) => {
    try {
      const pcb = await createPCBMutation.mutateAsync(data);

      // Reset form and fetch new serial number
      reset();
      setUseManualSerial(false);

      // Call success callback
      if (onSuccess) {
        onSuccess(pcb);
      }
    } catch (error: any) {
      console.error('Failed to create PCB:', error);
    }
  };

  const handleManualSerialToggle = () => {
    setUseManualSerial(!useManualSerial);
    if (!useManualSerial) {
      setValue('serialNumber', '');
    } else if (nextSerialData?.serialNumber) {
      setValue('serialNumber', nextSerialData.serialNumber);
    }
  };

  const isLoading = isLoadingSerial || isLoadingComponents;
  const error = serialError || createPCBMutation.error;

  return (
    <Paper sx={{ p: 3, maxWidth: 600, margin: '0 auto' }}>
      <Typography variant="h5" gutterBottom>
        PCB Serial Number Assignment
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Flash and register a new PCB with a unique serial number
      </Typography>

      {serialError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Failed to load next serial number
        </Alert>
      )}

      {createPCBMutation.error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {(createPCBMutation.error as any)?.response?.data?.error?.message || 'Failed to register PCB'}
        </Alert>
      )}

      {createPCBMutation.isSuccess && (
        <Alert severity="success" sx={{ mb: 3 }}>
          Successfully registered PCB {watch('serialNumber')}!
        </Alert>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>
        <Stack spacing={3}>
          {/* Serial Number */}
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="subtitle2">Serial Number</Typography>
              {!useManualSerial && nextSerialData && (
                <Chip label="Auto-suggested" size="small" color="primary" variant="outlined" />
              )}
            </Stack>
            <Controller
              name="serialNumber"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Serial Number"
                  fullWidth
                  error={!!errors.serialNumber}
                  helperText={
                    errors.serialNumber?.message ||
                    'Format: 6 digits, zero-padded (e.g., 000042)'
                  }
                  disabled={isLoadingSerial || (!useManualSerial && !!nextSerialData)}
                  placeholder="000001"
                  InputProps={{
                    endAdornment: isLoadingSerial ? <CircularProgress size={20} /> : null,
                  }}
                />
              )}
            />
            <Button
              size="small"
              onClick={handleManualSerialToggle}
              sx={{ mt: 1 }}
              disabled={isLoadingSerial}
            >
              {useManualSerial ? 'Use Auto-Suggested Serial' : 'Enter Manual Serial'}
            </Button>
          </Box>

          {/* Firmware Version */}
          <Controller
            name="firmwareVersion"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Firmware Version *"
                fullWidth
                error={!!errors.firmwareVersion}
                helperText={errors.firmwareVersion?.message}
                placeholder="e.g., v2.1.3"
              />
            )}
          />

          {/* Component Selection */}
          <Controller
            name="componentId"
            control={control}
            render={({ field }) => (
              <FormControl fullWidth error={!!errors.componentId}>
                <InputLabel id="component-select-label">Component</InputLabel>
                <Select
                  {...field}
                  labelId="component-select-label"
                  label="Component"
                  disabled={isLoadingComponents}
                >
                  {isLoadingComponents && (
                    <MenuItem value="">
                      <em>Loading components...</em>
                    </MenuItem>
                  )}
                  {!isLoadingComponents && (!pcbComponents || pcbComponents.length === 0) && (
                    <MenuItem value="">
                      <em>No PCB components found</em>
                    </MenuItem>
                  )}
                  {pcbComponents?.map((component) => (
                    <MenuItem key={component.id} value={component.id}>
                      {component.sku} - {component.name}
                    </MenuItem>
                  ))}
                </Select>
                {errors.componentId && (
                  <FormHelperText>{errors.componentId.message}</FormHelperText>
                )}
                {!isLoadingComponents && (!pcbComponents || pcbComponents.length === 0) && (
                  <FormHelperText>
                    No PCB components available. Please create a PCB component first.
                  </FormHelperText>
                )}
              </FormControl>
            )}
          />

          {/* Submit Button */}
          <Button
            type="submit"
            variant="contained"
            size="large"
            startIcon={
              createPCBMutation.isLoading ? <CircularProgress size={20} /> : <FlashOnIcon />
            }
            disabled={isLoading || isSubmitting || createPCBMutation.isLoading}
            fullWidth
          >
            Flash & Register PCB
          </Button>
        </Stack>
      </form>
    </Paper>
  );
};
