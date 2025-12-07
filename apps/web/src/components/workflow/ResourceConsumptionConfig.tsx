/**
 * Resource Consumption Configuration Component
 * Story 3.3: Task 9 - Resource Consumption Configuration
 * Allows configuration of resource consumption with formulas and conditional logic
 */

import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  Stack,
  MenuItem,
  Alert,
  Tooltip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  FormControlLabel,
  Switch,
} from '@mui/material';
import {
  Add,
  Delete,
  ExpandMore,
  Functions,
  Info,
} from '@mui/icons-material';
import { Parser } from 'expr-eval';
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
}

/**
 * Validates a formula expression
 */
const validateFormula = (formula: string): { valid: boolean; error?: string } => {
  try {
    const parser = new Parser();
    parser.parse(formula);
    return { valid: true };
  } catch (error: any) {
    return { valid: false, error: error.message };
  }
};

/**
 * ResourceConsumptionConfig - Configure resource consumption with formulas and conditionals
 */
export const ResourceConsumptionConfig: React.FC<ResourceConsumptionConfigProps> = ({
  requiredComponents,
  conditionalComponents = [],
  onChange,
  availableComponents,
}) => {
  const [formulaErrors, setFormulaErrors] = useState<Map<string, string>>(new Map());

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

    // Validate formula if quantity is a string
    if (field === 'quantity' && typeof value === 'string') {
      const result = validateFormula(value);
      const key = `required-${index}`;
      if (!result.valid) {
        setFormulaErrors((prev) => new Map(prev).set(key, result.error!));
      } else {
        setFormulaErrors((prev) => {
          const next = new Map(prev);
          next.delete(key);
          return next;
        });
      }
    }

    onChange(updated, conditionalComponents);
  };

  // Handle conditional component changes
  const handleAddConditionalComponent = () => {
    const updated = [
      ...conditionalComponents,
      { condition: '', componentId: '', quantity: 1, consumeOnComplete: true },
    ];
    onChange(requiredComponents, updated);
  };

  const handleRemoveConditionalComponent = (index: number) => {
    const updated = conditionalComponents.filter((_, i) => i !== index);
    onChange(requiredComponents, updated);
  };

  const handleUpdateConditionalComponent = (
    index: number,
    field: keyof ConditionalConsumption,
    value: any
  ) => {
    const updated = [...conditionalComponents];
    updated[index] = { ...updated[index], [field]: value };

    // Validate condition
    if (field === 'condition') {
      const result = validateFormula(value);
      const key = `conditional-${index}`;
      if (!result.valid) {
        setFormulaErrors((prev) => new Map(prev).set(key, result.error!));
      } else {
        setFormulaErrors((prev) => {
          const next = new Map(prev);
          next.delete(key);
          return next;
        });
      }
    }

    // Validate quantity formula if string
    if (field === 'quantity' && typeof value === 'string') {
      const result = validateFormula(value);
      const key = `conditional-qty-${index}`;
      if (!result.valid) {
        setFormulaErrors((prev) => new Map(prev).set(key, result.error!));
      } else {
        setFormulaErrors((prev) => {
          const next = new Map(prev);
          next.delete(key);
          return next;
        });
      }
    }

    onChange(requiredComponents, updated);
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Resource Consumption Configuration
      </Typography>

      {/* Formula Help */}
      <Alert severity="info" sx={{ mb: 2 }}>
        <Typography variant="body2">
          <strong>Formula Examples:</strong> <code>quantity * 2</code>,{' '}
          <code>length * 0.5</code>, <code>max(quantity, 10)</code>,{' '}
          <code>step[0].output.pieces + 5</code>
        </Typography>
      </Alert>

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
                    value={component.quantity}
                    onChange={(e) => {
                      const value = e.target.value;
                      // Try to parse as number, otherwise keep as string (formula)
                      const parsed = Number(value);
                      handleUpdateRequiredComponent(
                        index,
                        'quantity',
                        isNaN(parsed) ? value : parsed
                      );
                    }}
                    size="small"
                    sx={{ flexGrow: 1, minWidth: '120px' }}
                    error={formulaErrors.has(`required-${index}`)}
                    helperText={formulaErrors.get(`required-${index}`)}
                    InputProps={{
                      endAdornment: typeof component.quantity === 'string' && (
                        <Tooltip title="Formula detected">
                          <Functions fontSize="small" color="primary" />
                        </Tooltip>
                      ),
                    }}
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

      {/* Conditional Components Section */}
      <Paper sx={{ p: 2 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Box display="flex" alignItems="center" gap={1}>
            <Typography variant="subtitle1">Conditional Components</Typography>
            <Tooltip title="Components consumed only when a condition is met">
              <Info fontSize="small" color="action" />
            </Tooltip>
          </Box>
          <Button
            startIcon={<Add />}
            onClick={handleAddConditionalComponent}
            size="small"
            variant="outlined"
          >
            Add Conditional
          </Button>
        </Box>

        <Stack spacing={2}>
          {conditionalComponents.map((conditional, index) => (
            <Accordion key={index}>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography>
                  Condition {index + 1}:{' '}
                  {conditional.condition || <em>Not configured</em>}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={2}>
                  <TextField
                    label="Condition Expression"
                    value={conditional.condition}
                    onChange={(e) =>
                      handleUpdateConditionalComponent(index, 'condition', e.target.value)
                    }
                    fullWidth
                    size="small"
                    placeholder='e.g., productLine == "Respiration" or quantity > 10'
                    error={formulaErrors.has(`conditional-${index}`)}
                    helperText={
                      formulaErrors.get(`conditional-${index}`) ||
                      'Boolean expression that determines if component should be consumed'
                    }
                  />

                  <Box display="flex" gap={2}>
                    <TextField
                      select
                      label="Component"
                      value={conditional.componentId}
                      onChange={(e) =>
                        handleUpdateConditionalComponent(
                          index,
                          'componentId',
                          e.target.value
                        )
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

                    <TextField
                      label="Quantity"
                      value={conditional.quantity}
                      onChange={(e) => {
                        const value = e.target.value;
                        const parsed = Number(value);
                        handleUpdateConditionalComponent(
                          index,
                          'quantity',
                          isNaN(parsed) ? value : parsed
                        );
                      }}
                      size="small"
                      sx={{ minWidth: 150 }}
                      error={formulaErrors.has(`conditional-qty-${index}`)}
                      helperText={formulaErrors.get(`conditional-qty-${index}`)}
                      InputProps={{
                        endAdornment: typeof conditional.quantity === 'string' && (
                          <Tooltip title="Formula detected">
                            <Functions fontSize="small" color="primary" />
                          </Tooltip>
                        ),
                      }}
                    />

                    <IconButton
                      onClick={() => handleRemoveConditionalComponent(index)}
                      color="error"
                      size="small"
                    >
                      <Delete />
                    </IconButton>
                  </Box>
                </Stack>
              </AccordionDetails>
            </Accordion>
          ))}

          {conditionalComponents.length === 0 && (
            <Typography variant="body2" color="text.secondary" textAlign="center">
              No conditional components configured. Click "Add Conditional" to get started.
            </Typography>
          )}
        </Stack>
      </Paper>

      {/* Formula Validation Summary */}
      {formulaErrors.size > 0 && (
        <Alert severity="error" sx={{ mt: 2 }}>
          <Typography variant="body2">
            <strong>Formula Errors:</strong> Please fix {formulaErrors.size} formula
            error(s) above.
          </Typography>
        </Alert>
      )}
    </Box>
  );
};

export default ResourceConsumptionConfig;
