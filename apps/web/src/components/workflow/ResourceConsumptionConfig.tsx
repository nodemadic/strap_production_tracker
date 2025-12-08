/**
 * Resource Consumption Configuration Component
 * Story 3.3: Task 9 - Resource Consumption Configuration
 * Allows configuration of resource consumption with size-based conditional logic
 */

import React from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  Stack,
  MenuItem,
  FormControlLabel,
  Switch,
  Alert,
} from '@mui/material';
import {
  Add,
  Delete,
} from '@mui/icons-material';
import type {
  RequiredComponent,
  ConditionalConsumption,
} from '@shared/types/workflow';

interface ResourceConsumptionConfigProps {
  requiredComponents: RequiredComponent[];
  conditionalComponents?: ConditionalConsumption[];
  onChange: (
    requiredComponents: RequiredComponent[],
    conditionalComponents: ConditionalConsumption[]
  ) => void;
  availableComponents: Array<{ id: string; name: string; sku: string }>;
  availableSizes?: string[];
}

/**
 * ResourceConsumptionConfig - Configure resource consumption with size-based conditionals
 */
export const ResourceConsumptionConfig: React.FC<ResourceConsumptionConfigProps> = ({
  requiredComponents,
  conditionalComponents = [],
  onChange,
  availableComponents,
  availableSizes = [],
}) => {
  // Handle required component changes
  const handleAddRequiredComponent = () => {
    const updated = [
      ...requiredComponents,
      { componentId: '', quantity: 1, consumeOnComplete: true },
    ];
    onChange(updated, conditionalComponents);
  };

  const handleRemoveRequiredComponent = (index: number) => {
    const updated = requiredComponents.filter((_, i) => i !== index);
    onChange(updated, conditionalComponents);
  };

  const handleUpdateRequiredComponent = (
    index: number,
    field: keyof RequiredComponent,
    value: any
  ) => {
    const updated = [...requiredComponents];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated, conditionalComponents);
  };

  // Handle size-based conditional component changes
  const handleAddSizeConditional = (size: string) => {
    // Check if a conditional for this size already exists
    const existingIndex = conditionalComponents.findIndex(
      cc => cc.condition === `size == '${size}'`
    );

    if (existingIndex === -1) {
      const updated = [
        ...conditionalComponents,
        {
          condition: `size == '${size}'`,
          componentId: '',
          quantity: 1,
          consumeOnComplete: true
        },
      ];
      onChange(requiredComponents, updated);
    }
  };

  const handleRemoveSizeConditional = (size: string) => {
    const updated = conditionalComponents.filter(
      cc => cc.condition !== `size == '${size}'`
    );
    onChange(requiredComponents, updated);
  };

  const handleUpdateSizeConditional = (
    size: string,
    field: keyof ConditionalConsumption,
    value: any
  ) => {
    const updated = conditionalComponents.map(cc => {
      if (cc.condition === `size == '${size}'`) {
        return { ...cc, [field]: value };
      }
      return cc;
    });
    onChange(requiredComponents, updated);
  };

  // Get the conditional component for a specific size
  const getSizeConditional = (size: string): ConditionalConsumption | undefined => {
    return conditionalComponents.find(cc => cc.condition === `size == '${size}'`);
  };

  // Check if a size has a conditional configured
  const hasSizeConditional = (size: string): boolean => {
    return conditionalComponents.some(cc => cc.condition === `size == '${size}'`);
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Resource Consumption Configuration
      </Typography>

      {/* Required Components Section */}
      <Paper sx={{ p: 2, mb: 2 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="subtitle1">Required Components</Typography>
          <Button
            startIcon={<Add />}
            onClick={handleAddRequiredComponent}
            size="small"
            variant="outlined"
          >
            Add Component
          </Button>
        </Box>

        <Stack spacing={2}>
          {requiredComponents.map((component, index) => (
            <Paper key={index} variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={2}>
                <TextField
                  select
                  label="Component"
                  value={component.componentId}
                  onChange={(e) =>
                    handleUpdateRequiredComponent(index, 'componentId', e.target.value)
                  }
                  fullWidth
                  size="small"
                >
                  {availableComponents.map((comp) => (
                    <MenuItem key={comp.id} value={comp.id}>
                      {comp.name} ({comp.sku})
                    </MenuItem>
                  ))}
                </TextField>

                <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
                  <TextField
                    label="Quantity"
                    type="number"
                    value={component.quantity}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value) || 0;
                      handleUpdateRequiredComponent(index, 'quantity', value);
                    }}
                    size="small"
                    sx={{ flexGrow: 1, minWidth: '120px' }}
                    inputProps={{ min: 0, step: 0.1 }}
                  />

                  <FormControlLabel
                    control={
                      <Switch
                        checked={component.consumeOnComplete}
                        onChange={(e) =>
                          handleUpdateRequiredComponent(
                            index,
                            'consumeOnComplete',
                            e.target.checked
                          )
                        }
                        size="small"
                      />
                    }
                    label="Consume"
                    sx={{ mr: 0 }}
                  />

                  <IconButton
                    onClick={() => handleRemoveRequiredComponent(index)}
                    color="error"
                    size="small"
                  >
                    <Delete />
                  </IconButton>
                </Box>
              </Stack>
            </Paper>
          ))}

          {requiredComponents.length === 0 && (
            <Typography variant="body2" color="text.secondary" textAlign="center">
              No required components configured. Click "Add Component" to get started.
            </Typography>
          )}
        </Stack>
      </Paper>

      {/* Size-Based Conditional Components Section */}
      <Paper sx={{ p: 2 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="subtitle1">Size-Based Components</Typography>
        </Box>

        {availableSizes.length === 0 ? (
          <Alert severity="info" sx={{ mb: 2 }}>
            No sizes available. Select a product line with sizes to configure size-based component consumption.
          </Alert>
        ) : (
          <Stack spacing={2}>
            {availableSizes.map((size) => {
              const conditional = getSizeConditional(size);
              const isConfigured = hasSizeConditional(size);

              return (
                <Paper key={size} variant="outlined" sx={{ p: 2 }}>
                  <Box display="flex" alignItems="center" gap={2} mb={isConfigured ? 2 : 0}>
                    <Typography
                      variant="subtitle2"
                      sx={{
                        minWidth: '80px',
                        fontWeight: 'medium',
                        color: isConfigured ? 'primary.main' : 'text.secondary'
                      }}
                    >
                      If Size = {size}
                    </Typography>

                    {!isConfigured ? (
                      <Button
                        size="small"
                        variant="text"
                        onClick={() => handleAddSizeConditional(size)}
                      >
                        + Add component for this size
                      </Button>
                    ) : (
                      <IconButton
                        onClick={() => handleRemoveSizeConditional(size)}
                        color="error"
                        size="small"
                        title="Remove size-specific component"
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    )}
                  </Box>

                  {isConfigured && conditional && (
                    <Box display="flex" gap={2} alignItems="center" flexWrap="wrap">
                      <TextField
                        select
                        label="Component"
                        value={conditional.componentId}
                        onChange={(e) =>
                          handleUpdateSizeConditional(size, 'componentId', e.target.value)
                        }
                        size="small"
                        sx={{ minWidth: 200, flexGrow: 1 }}
                      >
                        {availableComponents.map((comp) => (
                          <MenuItem key={comp.id} value={comp.id}>
                            {comp.name} ({comp.sku})
                          </MenuItem>
                        ))}
                      </TextField>

                      <TextField
                        label="Quantity"
                        type="number"
                        value={conditional.quantity}
                        onChange={(e) => {
                          const value = parseFloat(e.target.value) || 0;
                          handleUpdateSizeConditional(size, 'quantity', value);
                        }}
                        size="small"
                        sx={{ width: '100px' }}
                        inputProps={{ min: 0, step: 0.1 }}
                      />

                      <FormControlLabel
                        control={
                          <Switch
                            checked={conditional.consumeOnComplete}
                            onChange={(e) =>
                              handleUpdateSizeConditional(
                                size,
                                'consumeOnComplete',
                                e.target.checked
                              )
                            }
                            size="small"
                          />
                        }
                        label="Consume"
                        sx={{ mr: 0 }}
                      />
                    </Box>
                  )}
                </Paper>
              );
            })}
          </Stack>
        )}
      </Paper>
    </Box>
  );
};

export default ResourceConsumptionConfig;
