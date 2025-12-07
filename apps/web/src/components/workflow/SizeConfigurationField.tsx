/**
 * Size Configuration Field Component
 * Allows configuration of available sizes for a workflow
 */

import React, { useState, useEffect } from 'react';
import {
  Box,
  FormControl,
  FormLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  TextField,
  Chip,
  IconButton,
  Typography,
  Paper,
  FormHelperText,
} from '@mui/material';
import { Add as AddIcon, Close as CloseIcon } from '@mui/icons-material';
import { SizeOption, SizeConfiguration } from '@shared/types/workflow';

interface SizeConfigurationFieldProps {
  value?: SizeConfiguration;
  onChange: (config: SizeConfiguration) => void;
  label?: string;
  helperText?: string;
  error?: boolean;
  disabled?: boolean;
}

export const SizeConfigurationField: React.FC<SizeConfigurationFieldProps> = ({
  value,
  onChange,
  label = 'Size Configuration',
  helperText = 'Choose how sizes are tracked for straps in this workflow',
  error = false,
  disabled = false,
}) => {
  const [option, setOption] = useState<typeof SizeOption[keyof typeof SizeOption]>(
    value?.option || SizeOption.Standard
  );
  const [customSizes, setCustomSizes] = useState<string[]>(
    value?.customSizes || []
  );
  const [newSize, setNewSize] = useState('');

  useEffect(() => {
    if (value) {
      setOption(value.option);
      setCustomSizes(value.customSizes || []);
    }
  }, [value]);

  const handleOptionChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newOption = event.target.value as typeof SizeOption[keyof typeof SizeOption];
    setOption(newOption);

    // Clear custom sizes if not using custom option
    const newCustomSizes = newOption === SizeOption.Custom ? customSizes : undefined;

    onChange({
      option: newOption,
      customSizes: newCustomSizes,
    });
  };

  const handleAddCustomSize = () => {
    if (newSize.trim() && !customSizes.includes(newSize.trim())) {
      const updatedSizes = [...customSizes, newSize.trim()];
      setCustomSizes(updatedSizes);
      setNewSize('');

      onChange({
        option: SizeOption.Custom,
        customSizes: updatedSizes,
      });
    }
  };

  const handleRemoveCustomSize = (sizeToRemove: string) => {
    const updatedSizes = customSizes.filter(size => size !== sizeToRemove);
    setCustomSizes(updatedSizes);

    onChange({
      option: SizeOption.Custom,
      customSizes: updatedSizes,
    });
  };

  const getSizePreview = (opt: typeof SizeOption[keyof typeof SizeOption]): string => {
    switch (opt) {
      case SizeOption.NoSizes:
        return 'One Size';
      case SizeOption.Standard:
        return 'S, M, L';
      case SizeOption.Extended:
        return 'XS, S, M, L, XL';
      case SizeOption.Custom:
        return customSizes.length > 0 ? customSizes.join(', ') : 'Define custom sizes...';
      default:
        return '';
    }
  };

  return (
    <FormControl component="fieldset" error={error} disabled={disabled}>
      <FormLabel component="legend">{label}</FormLabel>
      {helperText && <FormHelperText>{helperText}</FormHelperText>}

      <RadioGroup value={option} onChange={handleOptionChange} sx={{ mt: 2 }}>
        <FormControlLabel
          value={SizeOption.NoSizes}
          control={<Radio />}
          label={
            <Box>
              <Typography variant="body1">No Sizes (One Size Fits All)</Typography>
              <Typography variant="caption" color="text.secondary">
                Products don't have size variations
              </Typography>
            </Box>
          }
        />

        <FormControlLabel
          value={SizeOption.Standard}
          control={<Radio />}
          label={
            <Box>
              <Typography variant="body1">Standard Sizes</Typography>
              <Typography variant="caption" color="text.secondary">
                {getSizePreview(SizeOption.Standard)}
              </Typography>
            </Box>
          }
        />

        <FormControlLabel
          value={SizeOption.Extended}
          control={<Radio />}
          label={
            <Box>
              <Typography variant="body1">Extended Sizes</Typography>
              <Typography variant="caption" color="text.secondary">
                {getSizePreview(SizeOption.Extended)}
              </Typography>
            </Box>
          }
        />

        <FormControlLabel
          value={SizeOption.Custom}
          control={<Radio />}
          label={
            <Box>
              <Typography variant="body1">Custom Sizes</Typography>
              <Typography variant="caption" color="text.secondary">
                Define your own size options
              </Typography>
            </Box>
          }
        />
      </RadioGroup>

      {option === SizeOption.Custom && (
        <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
          <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <TextField
              size="small"
              placeholder="Enter size (e.g., XXL, 2XL)"
              value={newSize}
              onChange={(e) => setNewSize(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomSize();
                }
              }}
              disabled={disabled}
            />
            <IconButton
              onClick={handleAddCustomSize}
              disabled={disabled || !newSize.trim()}
              color="primary"
            >
              <AddIcon />
            </IconButton>
          </Box>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {customSizes.map((size) => (
              <Chip
                key={size}
                label={size}
                onDelete={disabled ? undefined : () => handleRemoveCustomSize(size)}
                deleteIcon={<CloseIcon />}
                variant="outlined"
              />
            ))}
            {customSizes.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                No custom sizes defined
              </Typography>
            )}
          </Box>
        </Paper>
      )}

      <Box sx={{ mt: 2, p: 1.5, bgcolor: 'background.default', borderRadius: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Preview:
        </Typography>
        <Typography variant="body2" fontWeight="medium">
          {getSizePreview(option)}
        </Typography>
      </Box>
    </FormControl>
  );
};