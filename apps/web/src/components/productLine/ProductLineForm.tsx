/**
 * Product Line Form Component
 * Story 5.4: Product Line Management
 *
 * Reusable form for creating and editing product lines
 */

import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  Typography,
  Chip,
  IconButton,
  Paper,
  Alert,
  CircularProgress,
} from '@mui/material';
import { Add as AddIcon, Close as CloseIcon } from '@mui/icons-material';
import type {
  CreateProductLineRequest,
  UpdateProductLineRequest,
  ProductLineDetailResponse,
  ProductLineSizeOption,
} from '@shared/types';

// Local alias for clarity
type SizeOption = ProductLineSizeOption;

interface ProductLineFormProps {
  initialData?: ProductLineDetailResponse;
  onSubmit: (data: CreateProductLineRequest | UpdateProductLineRequest) => Promise<void>;
  isSubmitting: boolean;
  error?: string | null;
  mode: 'create' | 'edit';
}

export const ProductLineForm: React.FC<ProductLineFormProps> = ({
  initialData,
  onSubmit,
  isSubmitting,
  error,
  mode,
}) => {
  // Form state
  const [name, setName] = useState(initialData?.name || '');
  const [code, setCode] = useState(initialData?.code || '');
  const [sizeOption, setSizeOption] = useState<SizeOption>(
    initialData?.sizeOption || 'STANDARD'
  );
  const [availableSizes, setAvailableSizes] = useState<string[]>(
    initialData?.availableSizes || ['S', 'M', 'L']
  );
  const [description, setDescription] = useState(initialData?.description || '');
  const [newSize, setNewSize] = useState('');

  // Validation errors
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // Reset form when initialData changes
  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setCode(initialData.code);
      setSizeOption(initialData.sizeOption);
      setAvailableSizes(initialData.availableSizes || []);
      setDescription(initialData.description || '');
    }
  }, [initialData]);

  // Validate form
  const validate = (): boolean => {
    const errors: Record<string, string> = {};

    if (!name.trim()) {
      errors.name = 'Name is required';
    } else if (name.length > 255) {
      errors.name = 'Name cannot exceed 255 characters';
    }

    if (!code.trim()) {
      errors.code = 'Code is required';
    } else if (code.length > 10) {
      errors.code = 'Code cannot exceed 10 characters';
    } else if (!/^[A-Za-z0-9]+$/.test(code)) {
      errors.code = 'Code must be alphanumeric';
    }

    if (sizeOption === 'STANDARD' && availableSizes.length === 0) {
      errors.availableSizes = 'At least one size is required for standard sizing';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    const data: CreateProductLineRequest | UpdateProductLineRequest = {
      name: name.trim(),
      code: code.toUpperCase().trim(),
      sizeOption,
      availableSizes: sizeOption === 'STANDARD' ? availableSizes : undefined,
      description: description.trim() || undefined,
    };

    await onSubmit(data);
  };

  // Add new size
  const handleAddSize = () => {
    const size = newSize.trim().toUpperCase();
    if (size && !availableSizes.includes(size)) {
      setAvailableSizes([...availableSizes, size]);
      setNewSize('');
    }
  };

  // Remove size
  const handleRemoveSize = (sizeToRemove: string) => {
    setAvailableSizes(availableSizes.filter((s) => s !== sizeToRemove));
  };

  // Common sizes for quick add
  const commonSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

  return (
    <Paper sx={{ p: 3 }}>
      <form onSubmit={handleSubmit}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Error display */}
          {error && (
            <Alert severity="error">{error}</Alert>
          )}

          {/* Name field */}
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={!!validationErrors.name}
            helperText={validationErrors.name || 'e.g., "Respiration", "Blast"'}
            required
            fullWidth
            disabled={isSubmitting}
          />

          {/* Code field */}
          <TextField
            label="Code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            error={!!validationErrors.code}
            helperText={
              validationErrors.code ||
              'Unique 1-10 character alphanumeric code (e.g., "RESP", "BLST")'
            }
            required
            fullWidth
            disabled={isSubmitting || mode === 'edit'}
            inputProps={{ maxLength: 10, style: { textTransform: 'uppercase' } }}
          />

          {/* Size option */}
          <FormControl fullWidth error={!!validationErrors.sizeOption}>
            <InputLabel>Size Option</InputLabel>
            <Select
              value={sizeOption}
              onChange={(e) => setSizeOption(e.target.value as SizeOption)}
              label="Size Option"
              disabled={isSubmitting}
            >
              <MenuItem value="STANDARD">Standard (Multiple Sizes)</MenuItem>
              <MenuItem value="ONE_SIZE">One Size</MenuItem>
            </Select>
            <FormHelperText>
              {sizeOption === 'STANDARD'
                ? 'Products will be tracked by individual sizes'
                : 'Products will be tracked as a single unit'}
            </FormHelperText>
          </FormControl>

          {/* Available sizes (only shown for STANDARD) */}
          {sizeOption === 'STANDARD' && (
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Available Sizes *
              </Typography>

              {/* Current sizes */}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                {availableSizes.map((size) => (
                  <Chip
                    key={size}
                    label={size}
                    onDelete={() => handleRemoveSize(size)}
                    deleteIcon={<CloseIcon fontSize="small" />}
                    color="primary"
                    variant="outlined"
                  />
                ))}
                {availableSizes.length === 0 && (
                  <Typography color="text.secondary" variant="body2">
                    No sizes added
                  </Typography>
                )}
              </Box>

              {/* Quick add common sizes */}
              <Box sx={{ mb: 2 }}>
                <Typography variant="caption" color="text.secondary" gutterBottom>
                  Quick add:
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                  {commonSizes
                    .filter((s) => !availableSizes.includes(s))
                    .map((size) => (
                      <Chip
                        key={size}
                        label={size}
                        size="small"
                        onClick={() => setAvailableSizes([...availableSizes, size])}
                        sx={{ cursor: 'pointer' }}
                      />
                    ))}
                </Box>
              </Box>

              {/* Custom size input */}
              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField
                  label="Custom size"
                  value={newSize}
                  onChange={(e) => setNewSize(e.target.value)}
                  size="small"
                  placeholder="e.g., XS, 2XL"
                  disabled={isSubmitting}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSize();
                    }
                  }}
                />
                <IconButton
                  onClick={handleAddSize}
                  disabled={!newSize.trim() || isSubmitting}
                  color="primary"
                >
                  <AddIcon />
                </IconButton>
              </Box>

              {validationErrors.availableSizes && (
                <FormHelperText error>
                  {validationErrors.availableSizes}
                </FormHelperText>
              )}
            </Box>
          )}

          {/* Description */}
          <TextField
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            multiline
            rows={3}
            fullWidth
            disabled={isSubmitting}
            helperText="Optional description for this product line"
          />

          {/* Submit button */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button
              type="submit"
              variant="contained"
              disabled={isSubmitting}
              startIcon={isSubmitting && <CircularProgress size={16} />}
            >
              {isSubmitting
                ? 'Saving...'
                : mode === 'create'
                ? 'Create Product Line'
                : 'Save Changes'}
            </Button>
          </Box>
        </Box>
      </form>
    </Paper>
  );
};

export default ProductLineForm;
