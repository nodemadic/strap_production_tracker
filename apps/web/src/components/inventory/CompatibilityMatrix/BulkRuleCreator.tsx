import { useState, useMemo } from 'react';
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
  Switch,
  Stack,
  Alert,
  CircularProgress,
  Autocomplete,
  Box,
  Typography,
  Divider,
  Chip,
  LinearProgress,
  Paper,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Select,
  InputLabel,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import PreviewIcon from '@mui/icons-material/Preview';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { compatibilityService } from '@/services/api/compatibilityService';
import { componentService } from '@/services/api/componentService';
import { ComponentCategory } from '@shared/types';
import type { BulkCompatibilityCreate, Component } from '@shared/types';

/**
 * Validation schema for bulk rule creation
 */
const bulkRuleSchema = z.object({
  category: z.string().min(1, 'Please select a category'),
  subCategory: z.string().optional(),
  targetComponentIds: z.array(z.string()).min(1, 'Please select at least one target component'),
  isCompatible: z.boolean().default(false),
  notes: z.string().optional(),
  effectiveDate: z.date().nullable().optional(),
  expiryDate: z.date().nullable().optional(),
});

type BulkRuleFormData = z.infer<typeof bulkRuleSchema>;

const CATEGORY_OPTIONS: ComponentCategory[] = [
  ComponentCategory.Enclosure,
  ComponentCategory.PCB,
  ComponentCategory.Fiber,
  ComponentCategory.Material,
  ComponentCategory.Other,
];

interface BulkRuleCreatorProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Bulk Rule Creator Component
 * Story 2.4: Component Compatibility Matrix - Task 9
 * AC #3: Bulk create compatibility rules for categories
 */
export const BulkRuleCreator = ({ open, onClose }: BulkRuleCreatorProps) => {
  const queryClient = useQueryClient();
  const [showPreview, setShowPreview] = useState(false);

  // Fetch all components
  const { data: componentsData } = useQuery({
    queryKey: ['components'],
    queryFn: () => componentService.getComponents({ limit: 1000 }),
  });

  const allComponents = componentsData?.components || [];

  // Form setup
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    watch,
  } = useForm<BulkRuleFormData>({
    resolver: zodResolver(bulkRuleSchema),
    defaultValues: {
      category: '',
      subCategory: '',
      targetComponentIds: [],
      isCompatible: false,
      notes: '',
      effectiveDate: null,
      expiryDate: null,
    },
  });

  // Watch form values for preview
  const category = watch('category');
  const subCategory = watch('subCategory');
  const targetComponentIds = watch('targetComponentIds');
  const isCompatible = watch('isCompatible');

  // Filter components by category
  const categoryComponents = useMemo(() => {
    if (!category) return [];

    let filtered = allComponents.filter((c) => c.category === category);

    if (subCategory) {
      filtered = filtered.filter((c) => c.subCategory === subCategory);
    }

    return filtered;
  }, [allComponents, category, subCategory]);

  // Get unique sub-categories for selected category
  const subCategoryOptions = useMemo(() => {
    if (!category) return [];

    const subCats = allComponents
      .filter((c) => c.category === category && c.subCategory)
      .map((c) => c.subCategory as string);

    return Array.from(new Set(subCats)).sort();
  }, [allComponents, category]);

  // Calculate preview pairs
  const previewPairs = useMemo(() => {
    const targets = allComponents.filter((c) => targetComponentIds.includes(c.id));
    const pairs: Array<{ source: Component; target: Component }> = [];

    categoryComponents.forEach((source) => {
      targets.forEach((target) => {
        // Don't create self-pairs
        if (source.id !== target.id) {
          pairs.push({ source, target });
        }
      });
    });

    return pairs;
  }, [categoryComponents, targetComponentIds, allComponents]);

  // Bulk create mutation
  const bulkCreateMutation = useMutation({
    mutationFn: (data: BulkCompatibilityCreate) => compatibilityService.bulkCreateRules(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['compatibility-matrix'] });
      queryClient.invalidateQueries({ queryKey: ['compatibility-rules'] });
      reset();
      onClose();
    },
  });

  const onSubmit = async (data: BulkRuleFormData) => {
    try {
      const bulkData: BulkCompatibilityCreate = {
        categoryFilter: {
          category: data.category as ComponentCategory,
          subCategory: data.subCategory || undefined,
        },
        targetComponentIds: data.targetComponentIds,
        isCompatible: data.isCompatible,
        notes: data.notes || undefined,
        effectiveDate: data.effectiveDate || undefined,
        expiryDate: data.expiryDate || undefined,
      };

      await bulkCreateMutation.mutateAsync(bulkData);
    } catch (error: any) {
      console.error('Failed to create bulk compatibility rules:', error);
    }
  };

  const handleCancel = () => {
    reset();
    setShowPreview(false);
    onClose();
  };

  const handlePreview = () => {
    setShowPreview(true);
  };

  const isLoading = bulkCreateMutation.isPending;
  const error = bulkCreateMutation.error;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Bulk Create Compatibility Rules</DialogTitle>

      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {(error as any)?.response?.data?.error?.message ||
              'Failed to create bulk compatibility rules'}
          </Alert>
        )}

        {bulkCreateMutation.isSuccess && (
          <Alert severity="success" sx={{ mb: 3 }}>
            Successfully created {bulkCreateMutation.data?.createdCount || 0} compatibility rules!
          </Alert>
        )}

        <form id="bulk-rule-form" onSubmit={handleSubmit(onSubmit)}>
          <Stack spacing={3} sx={{ mt: 2 }}>
            {/* Category Filter */}
            <FormControl fullWidth error={!!errors.category}>
              <InputLabel>Source Category *</InputLabel>
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <Select {...field} label="Source Category *">
                    {CATEGORY_OPTIONS.map((cat) => (
                      <MenuItem key={cat} value={cat}>
                        {cat}
                      </MenuItem>
                    ))}
                  </Select>
                )}
              />
              {errors.category && (
                <Typography variant="caption" color="error" sx={{ mt: 0.5 }}>
                  {errors.category.message}
                </Typography>
              )}
            </FormControl>

            {/* Sub-Category Filter (Optional) */}
            {subCategoryOptions.length > 0 && (
              <FormControl fullWidth>
                <InputLabel>Sub-Category (Optional)</InputLabel>
                <Controller
                  name="subCategory"
                  control={control}
                  render={({ field }) => (
                    <Select {...field} label="Sub-Category (Optional)">
                      <MenuItem value="">All Sub-Categories</MenuItem>
                      {subCategoryOptions.map((subCat) => (
                        <MenuItem key={subCat} value={subCat}>
                          {subCat}
                        </MenuItem>
                      ))}
                    </Select>
                  )}
                />
              </FormControl>
            )}

            {/* Show filtered component count */}
            {category && (
              <Alert severity="info">
                Found {categoryComponents.length} components in{' '}
                {subCategory ? `${category} > ${subCategory}` : category}
              </Alert>
            )}

            {/* Target Components Selection */}
            <Controller
              name="targetComponentIds"
              control={control}
              render={({ field }) => (
                <Autocomplete
                  {...field}
                  multiple
                  options={allComponents}
                  getOptionLabel={(option) =>
                    typeof option === 'string'
                      ? allComponents.find((c) => c.id === option)?.name || ''
                      : `${option.name} (${option.sku})`
                  }
                  value={allComponents.filter((c) => field.value?.includes(c.id) ?? false)}
                  onChange={(_e, value) => field.onChange(value.map((v) => v.id))}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Target Components"
                      error={!!errors.targetComponentIds}
                      helperText={
                        errors.targetComponentIds?.message ||
                        'Select components to create rules with'
                      }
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
                  renderTags={(value, getTagProps) =>
                    value.map((option, index) => (
                      <Chip
                        {...getTagProps({ index })}
                        key={option.id}
                        label={option.sku}
                        size="small"
                      />
                    ))
                  }
                />
              )}
            />

            <Divider />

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
                          {field.value ? 'Mark as Compatible' : 'Mark as Incompatible'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {field.value
                            ? 'All pairs will be marked as compatible'
                            : 'All pairs will be marked as incompatible (default fail-safe)'}
                        </Typography>
                      </Box>
                    }
                  />
                )}
              />
            </FormControl>

            {/* Notes */}
            <Controller
              name="notes"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Notes (Applied to all rules)"
                  multiline
                  rows={2}
                  placeholder="Add any notes about these compatibility rules..."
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
                    errors.effectiveDate?.message || 'Optional: When these rules become active'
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
                  helperText={errors.expiryDate?.message || 'Optional: When these rules expire'}
                />
              )}
            />

            {/* Preview Section */}
            {showPreview && previewPairs.length > 0 && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Preview: {previewPairs.length} Rule{previewPairs.length !== 1 ? 's' : ''} Will Be
                  Created
                </Typography>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Status: {isCompatible ? '✓ Compatible' : '✗ Incompatible'}
                </Typography>
                <List dense sx={{ maxHeight: 200, overflow: 'auto' }}>
                  {previewPairs.slice(0, 20).map((pair, idx) => (
                    <ListItem key={idx}>
                      <ListItemText
                        primary={`${pair.source.sku} ↔ ${pair.target.sku}`}
                        secondary={`${pair.source.name} ↔ ${pair.target.name}`}
                      />
                    </ListItem>
                  ))}
                  {previewPairs.length > 20 && (
                    <ListItem>
                      <ListItemText
                        secondary={`... and ${previewPairs.length - 20} more pairs`}
                      />
                    </ListItem>
                  )}
                </List>
              </Paper>
            )}

            {!showPreview && category && targetComponentIds.length > 0 && (
              <Button
                variant="outlined"
                startIcon={<PreviewIcon />}
                onClick={handlePreview}
                fullWidth
              >
                Preview {previewPairs.length} Rule{previewPairs.length !== 1 ? 's' : ''}
              </Button>
            )}
          </Stack>
        </form>

        {isLoading && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress />
            <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 1 }}>
              Creating compatibility rules...
            </Typography>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleCancel} startIcon={<CancelIcon />} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="bulk-rule-form"
          variant="contained"
          startIcon={isLoading ? <CircularProgress size={20} /> : <SaveIcon />}
          disabled={isLoading || isSubmitting || previewPairs.length === 0}
        >
          Create {previewPairs.length} Rule{previewPairs.length !== 1 ? 's' : ''}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
