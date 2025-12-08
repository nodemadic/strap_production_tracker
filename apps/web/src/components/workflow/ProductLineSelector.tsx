/**
 * Product Line Selector Component
 * Allows selection of a product line for a workflow
 * Sizes are inherited from the selected product line
 */

import React, { useEffect, useState } from 'react';
import {
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
  CircularProgress,
  Alert,
  Chip,
  FormHelperText,
} from '@mui/material';
import { productLineService } from '@/services/api/productLineService';
import type { ProductLineResponse } from '@shared/types';

interface ProductLineSelectorProps {
  value?: string; // productLineId
  onChange: (productLineId: string, productLine: ProductLineResponse) => void;
  label?: string;
  helperText?: string;
  error?: boolean;
  disabled?: boolean;
}

export const ProductLineSelector: React.FC<ProductLineSelectorProps> = ({
  value,
  onChange,
  label = 'Product Line',
  helperText = 'Select the product line for this workflow. Sizes will be inherited from the product line.',
  error = false,
  disabled = false,
}) => {
  const [productLines, setProductLines] = useState<ProductLineResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedProductLine, setSelectedProductLine] = useState<ProductLineResponse | null>(null);

  // Fetch product lines on mount
  useEffect(() => {
    const fetchProductLines = async () => {
      try {
        setLoading(true);
        setFetchError(null);
        const response = await productLineService.getProductLines({ isActive: true });
        setProductLines(response.data);

        // If a value is provided, find the corresponding product line
        if (value) {
          const found = response.data.find(pl => pl.id === value);
          if (found) {
            setSelectedProductLine(found);
          }
        }
      } catch (err: any) {
        setFetchError(err.message || 'Failed to load product lines');
      } finally {
        setLoading(false);
      }
    };

    fetchProductLines();
  }, []);

  // Update selected product line when value changes
  useEffect(() => {
    if (value && productLines.length > 0) {
      const found = productLines.find(pl => pl.id === value);
      if (found) {
        setSelectedProductLine(found);
      }
    } else if (!value) {
      setSelectedProductLine(null);
    }
  }, [value, productLines]);

  const handleChange = (event: any) => {
    const productLineId = event.target.value as string;
    const productLine = productLines.find(pl => pl.id === productLineId);
    if (productLine) {
      setSelectedProductLine(productLine);
      onChange(productLineId, productLine);
    }
  };

  const getSizesDisplay = (productLine: ProductLineResponse): string => {
    if (productLine.sizeOption === 'ONE_SIZE') {
      return 'One Size';
    }
    if (productLine.availableSizes && productLine.availableSizes.length > 0) {
      return productLine.availableSizes.join(', ');
    }
    return 'S, M, L'; // Default standard sizes
  };

  if (loading) {
    return (
      <Box display="flex" alignItems="center" gap={2} py={2}>
        <CircularProgress size={20} />
        <Typography variant="body2" color="text.secondary">
          Loading product lines...
        </Typography>
      </Box>
    );
  }

  if (fetchError) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {fetchError}
      </Alert>
    );
  }

  return (
    <Box>
      <FormControl fullWidth error={error} disabled={disabled}>
        <InputLabel id="product-line-select-label">{label}</InputLabel>
        <Select
          labelId="product-line-select-label"
          id="product-line-select"
          value={value || ''}
          label={label}
          onChange={handleChange}
        >
          {productLines.map((productLine) => (
            <MenuItem key={productLine.id} value={productLine.id}>
              <Box>
                <Typography variant="body1">{productLine.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  Code: {productLine.code} | Sizes: {getSizesDisplay(productLine)}
                </Typography>
              </Box>
            </MenuItem>
          ))}
        </Select>
        {helperText && <FormHelperText>{helperText}</FormHelperText>}
      </FormControl>

      {/* Display inherited sizes from selected product line */}
      {selectedProductLine && (
        <Box sx={{ mt: 2, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
          <Typography variant="subtitle2" gutterBottom>
            Inherited Size Configuration
          </Typography>
          <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
            <Typography variant="body2" color="text.secondary">
              Sizes:
            </Typography>
            {selectedProductLine.sizeOption === 'ONE_SIZE' ? (
              <Chip label="One Size" size="small" variant="outlined" />
            ) : (
              (selectedProductLine.availableSizes || ['S', 'M', 'L']).map((size) => (
                <Chip key={size} label={size} size="small" variant="outlined" />
              ))
            )}
          </Box>
          {selectedProductLine.description && (
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
              {selectedProductLine.description}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
};
