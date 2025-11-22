import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
  Stack,
  Alert,
  CircularProgress,
  Autocomplete,
  Box,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { compatibilityService } from '@/services/api/compatibilityService';
import { componentService } from '@/services/api/componentService';
import type {
  CompatibilityRule,
  CreateCompatibilityRuleDTO,
  UpdateCompatibilityRuleDTO,
  Component,
} from '@shared/types';

/**
 * Validation schema for compatibility rule form
 * AC #2: Default state is incompatible (fail-safe)
 */
const ruleSchema = z
  .object({
    componentAId: z.string().uuid('Please select the first component'),
    componentBId: z.string().uuid('Please select the second component'),
    isCompatible: z.boolean().default(false), // AC #2: Fail-safe default
    notes: z.string().optional(),
    effectiveDate: z.date().nullable().optional(),
    expiryDate: z.date().nullable().optional(),
  })
  .refine(
    (data) => {
      // Ensure components are different
      return data.componentAId !== data.componentBId;
    },
    {
      message: 'Components must be different',
      path: ['componentBId'],
    }
  )
  .refine(
    (data) => {
      // If both dates are set, expiry must be after effective
      if (data.effectiveDate && data.expiryDate) {
        return data.expiryDate > data.effectiveDate;
      }
      return true;
    },
    {
      message: 'Expiry date must be after effective date',
      path: ['expiryDate'],
    }
  );

type RuleFormData = z.infer<typeof ruleSchema>;

interface RuleEditorProps {
  open: boolean;
  onClose: () => void;
  rule?: CompatibilityRule; // If provided, edit mode
  defaultComponentA?: Component; // Pre-select component A
  defaultComponentB?: Component; // Pre-select component B
}

/**
 * Compatibility Rule Editor Component
 * Story 2.4: Component Compatibility Matrix - Task 8
 * AC #1, #2, #3, #6: Create/edit compatibility rules with validation
 */
export const RuleEditor = ({
  open,
  onClose,
  rule,
  defaultComponentA,
  defaultComponentB,
}: RuleEditorProps) => {
  const queryClient = useQueryClient();
  const isEditMode = !!rule;

  // Fetch components for dropdown
  const { data: componentsData } = useQuery({
    queryKey: ['components'],
    queryFn: () => componentService.getComponents({ limit: 1000 }),
  });

  const components = componentsData?.components || [];

  // Form setup
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    watch,
  } = useForm<RuleFormData>({
    resolver: zodResolver(ruleSchema),
    defaultValues: {
      componentAId: rule?.componentAId || defaultComponentA?.id || '',
      componentBId: rule?.componentBId || defaultComponentB?.id || '',
      isCompatible: rule?.isCompatible ?? false, // AC #2: Default to incompatible
      notes: rule?.notes || '',
      effectiveDate: rule?.effectiveDate ? new Date(rule.effectiveDate) : null,
      expiryDate: rule?.expiryDate ? new Date(rule.expiryDate) : null,
    },
  });

  // Watch component selections for validation
  const componentAId = watch('componentAId');
  const componentBId = watch('componentBId');

  // Update form when rule prop changes
  useEffect(() => {
    if (rule) {
      reset({
        componentAId: rule.componentAId,
        componentBId: rule.componentBId,
        isCompatible: rule.isCompatible,
        notes: rule.notes || '',
        effectiveDate: rule.effectiveDate ? new Date(rule.effectiveDate) : null,
        expiryDate: rule.expiryDate ? new Date(rule.expiryDate) : null,
      });
    } else {
      reset({
        componentAId: defaultComponentA?.id || '',
        componentBId: defaultComponentB?.id || '',
        isCompatible: false,
        notes: '',
        effectiveDate: null,
        expiryDate: null,
      });
    }
  }, [rule, defaultComponentA, defaultComponentB, reset]);

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: CreateCompatibilityRuleDTO) => compatibilityService.createRule(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['compatibility-matrix'] });
      queryClient.invalidateQueries({ queryKey: ['compatibility-rules'] });
      onClose();
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCompatibilityRuleDTO }) =>
      compatibilityService.updateRule(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['compatibility-matrix'] });
      queryClient.invalidateQueries({ queryKey: ['compatibility-rules'] });
      onClose();
    },
  });

  const onSubmit = async (data: RuleFormData) => {
    try {
      if (isEditMode && rule) {
        const updateData: UpdateCompatibilityRuleDTO = {
          isCompatible: data.isCompatible,
          notes: data.notes || undefined,
          effectiveDate: data.effectiveDate || undefined,
          expiryDate: data.expiryDate || undefined,
        };
        await updateMutation.mutateAsync({ id: rule.id, data: updateData });
      } else {
        const createData: CreateCompatibilityRuleDTO = {
          componentAId: data.componentAId,
          componentBId: data.componentBId,
          isCompatible: data.isCompatible,
          notes: data.notes || undefined,
          effectiveDate: data.effectiveDate || undefined,
          expiryDate: data.expiryDate || undefined,
        };
        await createMutation.mutateAsync(createData);
      }
    } catch (error: any) {
      console.error('Failed to save compatibility rule:', error);
    }
  };

  const handleCancel = () => {
    reset();
    onClose();
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;
  const error = createMutation.error || updateMutation.error;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        {isEditMode ? 'Edit Compatibility Rule' : 'Create Compatibility Rule'}
      </DialogTitle>

      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {(error as any)?.response?.data?.error?.message || 'Failed to save compatibility rule'}
          </Alert>
        )}

        <form id="rule-form" onSubmit={handleSubmit(onSubmit)}>
          <Stack spacing={3} sx={{ mt: 2 }}>
            {/* Component A Selection */}
            <Controller
              name="componentAId"
              control={control}
              render={({ field }) => (
                <Autocomplete
                  {...field}
                  options={components}
                  getOptionLabel={(option) =>
                    typeof option === 'string'
                      ? components.find((c) => c.id === option)?.name || ''
                      : `${option.name} (${option.sku})`
                  }
                  value={components.find((c) => c.id === field.value) || null}
                  onChange={(_e, value) => field.onChange(value?.id || '')}
                  disabled={isEditMode} // Can't change components in edit mode
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Component A"
                      error={!!errors.componentAId}
                      helperText={errors.componentAId?.message}
                      required
                    />
                  )}
                  renderOption={(props, option) => (
                    <li {...props} key={option.id}>
                      <Box>
                        <Typography variant="body2">{option.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          SKU: {option.sku} | Category: {option.category}
                        </Typography>
                      </Box>
                    </li>
                  )}
                />
              )}
            />

            {/* Component B Selection */}
            <Controller
              name="componentBId"
              control={control}
              render={({ field }) => (
                <Autocomplete
                  {...field}
                  options={components.filter((c) => c.id !== componentAId)} // Exclude selected component A
                  getOptionLabel={(option) =>
                    typeof option === 'string'
                      ? components.find((c) => c.id === option)?.name || ''
                      : `${option.name} (${option.sku})`
                  }
                  value={components.find((c) => c.id === field.value) || null}
                  onChange={(_e, value) => field.onChange(value?.id || '')}
                  disabled={isEditMode} // Can't change components in edit mode
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Component B"
                      error={!!errors.componentBId}
                      helperText={errors.componentBId?.message}
                      required
                    />
                  )}
                  renderOption={(props, option) => (
                    <li {...props} key={option.id}>
                      <Box>
                        <Typography variant="body2">{option.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          SKU: {option.sku} | Category: {option.category}
                        </Typography>
                      </Box>
                    </li>
                  )}
                />
              )}
            />

            {/* Compatibility Toggle */}
            <FormControl error={!!errors.isCompatible}>
              <Controller
                name="isCompatible"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={<Switch {...field} checked={field.value} color="success" />}
                    label={
                      <Box>
                        <Typography variant="body1">
                          {field.value ? 'Compatible' : 'Incompatible'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {field.value
                            ? 'These components can be used together'
                            : 'These components are NOT compatible (default fail-safe)'}
                        </Typography>
                      </Box>
                    }
                  />
                )}
              />
              {errors.isCompatible && (
                <FormHelperText>{errors.isCompatible.message}</FormHelperText>
              )}
            </FormControl>

            {/* Notes */}
            <Controller
              name="notes"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Notes"
                  multiline
                  rows={3}
                  placeholder="Add any notes about this compatibility rule..."
                  error={!!errors.notes}
                  helperText={errors.notes?.message}
                />
              )}
            />

            {/* Effective Date */}
            <Controller
              name="effectiveDate"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Effective Date"
                  type="date"
                  value={field.value ? field.value.toISOString().split('T')[0] : ''}
                  onChange={(e) => {
                    const date = e.target.value ? new Date(e.target.value) : null;
                    field.onChange(date);
                  }}
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.effectiveDate}
                  helperText={
                    errors.effectiveDate?.message ||
                    'Optional: When this rule becomes active (leave empty for immediate effect)'
                  }
                />
              )}
            />

            {/* Expiry Date */}
            <Controller
              name="expiryDate"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Expiry Date"
                  type="date"
                  value={field.value ? field.value.toISOString().split('T')[0] : ''}
                  onChange={(e) => {
                    const date = e.target.value ? new Date(e.target.value) : null;
                    field.onChange(date);
                  }}
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.expiryDate}
                  helperText={
                    errors.expiryDate?.message ||
                    'Optional: When this rule expires (leave empty for no expiration)'
                  }
                />
              )}
            />
          </Stack>
        </form>
      </DialogContent>

      <DialogActions>
        <Button onClick={handleCancel} startIcon={<CancelIcon />} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="rule-form"
          variant="contained"
          startIcon={isLoading ? <CircularProgress size={20} /> : <SaveIcon />}
          disabled={isLoading || isSubmitting}
        >
          {isEditMode ? 'Update Rule' : 'Create Rule'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
