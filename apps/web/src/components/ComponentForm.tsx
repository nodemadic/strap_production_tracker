import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import { ComponentCategory } from '@shared/types';
import type { Component, CreateComponentDTO, UpdateComponentDTO } from '@shared/types';
import { useCreateComponent, useUpdateComponent } from '@/hooks/useComponents';

/**
 * Validation schema for component form
 */
const componentSchema = z.object({
  sku: z.string().min(1, 'SKU is required').max(100, 'SKU must be less than 100 characters'),
  name: z.string().min(1, 'Name is required').max(255, 'Name must be less than 255 characters'),
  category: z.nativeEnum(ComponentCategory, { errorMap: () => ({ message: 'Category is required' }) }),
  subCategory: z.string().max(100, 'Sub-category must be less than 100 characters').optional(),
  description: z.string().optional(),
  unitOfMeasure: z.string().min(1, 'Unit of measure is required'),
  reorderThreshold: z.coerce.number().min(0, 'Reorder threshold must be 0 or greater'),
  currentStock: z.coerce.number().min(0, 'Current stock must be 0 or greater').optional(),
  unitCost: z.coerce.number().min(0, 'Unit cost must be 0 or greater').optional(),
});

type ComponentFormData = z.infer<typeof componentSchema>;

interface ComponentFormProps {
  component?: Component;
  mode: 'create' | 'edit';
}

/**
 * Component Form for creating and editing components
 * Story 2.1: Component Type Management
 */
export const ComponentForm = ({ component, mode }: ComponentFormProps) => {
  const navigate = useNavigate();
  const createMutation = useCreateComponent();
  const updateMutation = useUpdateComponent();

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ComponentFormData>({
    resolver: zodResolver(componentSchema),
    defaultValues: {
      sku: component?.sku || '',
      name: component?.name || '',
      category: component?.category || ComponentCategory.Other,
      subCategory: component?.subCategory || '',
      description: component?.description || '',
      unitOfMeasure: component?.unitOfMeasure || 'ea',
      reorderThreshold: component?.reorderThreshold || 10,
      currentStock: component?.currentStock || 0,
      unitCost: component?.unitCost || undefined,
    },
  });

  // Update form when component prop changes
  useEffect(() => {
    if (component) {
      reset({
        sku: component.sku,
        name: component.name,
        category: component.category,
        subCategory: component.subCategory || '',
        description: component.description || '',
        unitOfMeasure: component.unitOfMeasure,
        reorderThreshold: component.reorderThreshold,
        currentStock: component.currentStock,
        unitCost: component.unitCost || undefined,
      });
    }
  }, [component, reset]);

  const onSubmit = async (data: ComponentFormData) => {
    try {
      if (mode === 'create') {
        const createData: CreateComponentDTO = {
          sku: data.sku,
          name: data.name,
          category: data.category,
          subCategory: data.subCategory || undefined,
          description: data.description || undefined,
          unitOfMeasure: data.unitOfMeasure,
          reorderThreshold: data.reorderThreshold,
          currentStock: data.currentStock,
          unitCost: data.unitCost,
        };
        await createMutation.mutateAsync(createData);
      } else if (component) {
        const updateData: UpdateComponentDTO = {
          name: data.name,
          category: data.category,
          subCategory: data.subCategory || undefined,
          description: data.description || undefined,
          unitOfMeasure: data.unitOfMeasure,
          reorderThreshold: data.reorderThreshold,
          currentStock: data.currentStock,
          unitCost: data.unitCost,
        };
        await updateMutation.mutateAsync({ id: component.id, data: updateData });
      }
      navigate('/components');
    } catch (error: any) {
      console.error('Failed to save component:', error);
    }
  };

  const handleCancel = () => {
    navigate('/components');
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;
  const error = createMutation.error || updateMutation.error;

  return (
    <Box p={3}>
      <Typography variant="h4" gutterBottom>
        {mode === 'create' ? 'Create New Component' : 'Edit Component'}
      </Typography>

      <Paper sx={{ p: 3, mt: 3, maxWidth: 800 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {(error as any)?.response?.data?.error?.message || 'Failed to save component'}
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)}>
          <Stack spacing={3}>
            {/* SKU */}
            <Controller
              name="sku"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="SKU *"
                  fullWidth
                  error={!!errors.sku}
                  helperText={errors.sku?.message}
                  disabled={mode === 'edit'} // SKU cannot be changed
                  placeholder="e.g., ENC-001"
                />
              )}
            />

            {/* Name */}
            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Name *"
                  fullWidth
                  error={!!errors.name}
                  helperText={errors.name?.message}
                  placeholder="e.g., Metal Enclosure Type A"
                />
              )}
            />

            {/* Category */}
            <Controller
              name="category"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth error={!!errors.category}>
                  <InputLabel>Category *</InputLabel>
                  <Select {...field} label="Category *">
                    <MenuItem value={ComponentCategory.Enclosure}>Enclosure</MenuItem>
                    <MenuItem value={ComponentCategory.PCB}>PCB</MenuItem>
                    <MenuItem value={ComponentCategory.Fiber}>Fiber</MenuItem>
                    <MenuItem value={ComponentCategory.Material}>Material</MenuItem>
                    <MenuItem value={ComponentCategory.Other}>Other</MenuItem>
                  </Select>
                  {errors.category && (
                    <FormHelperText>{errors.category.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />

            {/* Sub-Category */}
            <Controller
              name="subCategory"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Sub-Category"
                  fullWidth
                  error={!!errors.subCategory}
                  helperText={errors.subCategory?.message}
                  placeholder="e.g., Metal Case, Plastic Housing"
                />
              )}
            />

            {/* Description */}
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Description"
                  fullWidth
                  multiline
                  rows={3}
                  error={!!errors.description}
                  helperText={errors.description?.message}
                  placeholder="Optional description of the component"
                />
              )}
            />

            {/* Unit of Measure */}
            <Controller
              name="unitOfMeasure"
              control={control}
              render={({ field }) => (
                <FormControl fullWidth error={!!errors.unitOfMeasure}>
                  <InputLabel>Unit of Measure *</InputLabel>
                  <Select {...field} label="Unit of Measure *">
                    <MenuItem value="ea">Each (ea)</MenuItem>
                    <MenuItem value="m">Meter (m)</MenuItem>
                    <MenuItem value="ft">Feet (ft)</MenuItem>
                    <MenuItem value="kg">Kilogram (kg)</MenuItem>
                    <MenuItem value="lb">Pound (lb)</MenuItem>
                    <MenuItem value="roll">Roll</MenuItem>
                    <MenuItem value="box">Box</MenuItem>
                  </Select>
                  {errors.unitOfMeasure && (
                    <FormHelperText>{errors.unitOfMeasure.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />

            {/* Current Stock */}
            <Controller
              name="currentStock"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Current Stock"
                  type="number"
                  fullWidth
                  error={!!errors.currentStock}
                  helperText={errors.currentStock?.message}
                  inputProps={{ min: 0, step: 1 }}
                />
              )}
            />

            {/* Reorder Threshold */}
            <Controller
              name="reorderThreshold"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Reorder Threshold *"
                  type="number"
                  fullWidth
                  error={!!errors.reorderThreshold}
                  helperText={
                    errors.reorderThreshold?.message ||
                    'Alert when stock falls below this level'
                  }
                  inputProps={{ min: 0, step: 1 }}
                />
              )}
            />

            {/* Unit Cost */}
            <Controller
              name="unitCost"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Unit Cost"
                  type="number"
                  fullWidth
                  error={!!errors.unitCost}
                  helperText={errors.unitCost?.message}
                  inputProps={{ min: 0, step: 0.01 }}
                  placeholder="0.00"
                />
              )}
            />

            {/* Action Buttons */}
            <Stack direction="row" spacing={2} justifyContent="flex-end">
              <Button
                variant="outlined"
                startIcon={<CancelIcon />}
                onClick={handleCancel}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                startIcon={isLoading ? <CircularProgress size={20} /> : <SaveIcon />}
                disabled={isLoading || isSubmitting}
              >
                {mode === 'create' ? 'Create Component' : 'Save Changes'}
              </Button>
            </Stack>
          </Stack>
        </form>
      </Paper>
    </Box>
  );
};
