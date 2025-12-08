/**
 * Scrap Strap Dialog Component
 * Story 4.6: Scrap and Salvage Operations - AC #1, #2, #4
 *
 * Two-step dialog for scrapping straps with component salvage options.
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Typography,
  Box,
  Alert,
  Divider,
  Stack,
} from '@mui/material';
import {
  Warning as WarningIcon,
  Memory as MemoryIcon,
  Inventory as InventoryIcon,
} from '@mui/icons-material';
import { ScrapReason, Component, ComponentCategory } from '@strap-tracker/shared/types';

interface ScrapStrapDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: ScrapFormData) => void;
  strapUid: string;
  pcbSerialNumber?: string;
  components: Array<{ component: Component; quantity: number }>;
}

export interface ScrapFormData {
  reason: ScrapReason;
  salvagePCB: boolean;
  salvageComponents: string[];
  notes: string;
}

type DialogStep = 'form' | 'confirmation';

// Map enum values to friendly labels
const SCRAP_REASON_LABELS: Record<ScrapReason, string> = {
  [ScrapReason.DefectiveComponent]: 'Defective Component',
  [ScrapReason.AssemblyError]: 'Assembly Error',
  [ScrapReason.QualityFailure]: 'Quality Failure',
  [ScrapReason.Damaged]: 'Damaged',
  [ScrapReason.IncorrectParts]: 'Incorrect Parts',
  [ScrapReason.FiberIssue]: 'Fiber Issue',
  [ScrapReason.PCBFailure]: 'PCB Failure',
  [ScrapReason.Other]: 'Other',
};

export const ScrapStrapDialog: React.FC<ScrapStrapDialogProps> = ({
  open,
  onClose,
  onSubmit,
  strapUid,
  pcbSerialNumber,
  components,
}) => {
  const [step, setStep] = useState<DialogStep>('form');
  const [reason, setReason] = useState<ScrapReason | ''>('');
  const [salvagePCB, setSalvagePCB] = useState(!!pcbSerialNumber);
  const [salvageComponents, setSalvageComponents] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setStep('form');
      setReason('');
      setSalvagePCB(!!pcbSerialNumber);
      setSalvageComponents([]);
      setNotes('');
      setError(null);
    }
  }, [open, pcbSerialNumber]);

  // Filter salvageable components based on component recovery logic
  const salvageableComponents = components.filter(({ component }) => {
    // PCBs are handled separately
    if (component.category === ComponentCategory.PCB) return false;

    // Materials are never salvageable
    if (component.category === ComponentCategory.Material) return false;

    // Check explicit salvageable flag
    if (component.metadata?.isSalvageable !== undefined) {
      return component.metadata.isSalvageable;
    }

    // Fallback to reusable flag
    if (component.metadata?.isReusable !== undefined) {
      return component.metadata.isReusable;
    }

    // Default: Enclosures and Fibers are salvageable
    return [ComponentCategory.Enclosure, ComponentCategory.Fiber].includes(component.category);
  });

  // Group salvageable components by category
  const componentsByCategory = salvageableComponents.reduce((acc, item) => {
    const category = item.component.category;
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(item);
    return acc;
  }, {} as Record<string, typeof salvageableComponents>);

  const handleContinue = () => {
    if (!reason) {
      setError('Scrap reason is required');
      return;
    }

    setError(null);
    setStep('confirmation');
  };

  const handleBack = () => {
    setStep('form');
  };

  const handleSubmit = () => {
    if (!reason) {
      setError('Scrap reason is required');
      return;
    }

    onSubmit({
      reason: reason as ScrapReason,
      salvagePCB,
      salvageComponents,
      notes: notes.trim(),
    });
    onClose();
  };

  const handleComponentToggle = (componentId: string) => {
    setSalvageComponents((prev) =>
      prev.includes(componentId)
        ? prev.filter((id) => id !== componentId)
        : [...prev, componentId]
    );
  };

  const getSalvagedComponentNames = () => {
    return components
      .filter(({ component }) => salvageComponents.includes(component.id))
      .map(({ component }) => component.name);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="scrap-strap-dialog-title"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* STEP 1: Form */}
      {step === 'form' && (
        <>
          <DialogTitle id="scrap-strap-dialog-title">
            Scrap Strap{' '}
            <Typography component="span" variant="subtitle1" color="text.secondary">
              {strapUid}
            </Typography>
          </DialogTitle>
          <DialogContent>
            <Stack spacing={3} sx={{ mt: 1 }}>
              {/* Scrap Reason Dropdown */}
              <FormControl fullWidth required error={!!error}>
                <InputLabel id="scrap-reason-label">Scrap Reason</InputLabel>
                <Select
                  labelId="scrap-reason-label"
                  id="scrap-reason"
                  value={reason}
                  label="Scrap Reason"
                  onChange={(e) => {
                    setReason(e.target.value as ScrapReason);
                    if (error) setError(null);
                  }}
                  autoFocus
                >
                  <MenuItem value="">
                    <em>Select reason...</em>
                  </MenuItem>
                  {Object.entries(SCRAP_REASON_LABELS).map(([value, label]) => (
                    <MenuItem key={value} value={value}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
                {error && (
                  <Typography variant="caption" color="error" sx={{ mt: 0.5 }}>
                    {error}
                  </Typography>
                )}
              </FormControl>

              {/* Component Recovery Section */}
              <Box>
                <Typography variant="subtitle2" gutterBottom sx={{ fontWeight: 'bold' }}>
                  Component Recovery
                </Typography>
                <Box
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1,
                    p: 2,
                    bgcolor: 'background.default',
                  }}
                >
                  {/* PCB Salvage Checkbox */}
                  {pcbSerialNumber && (
                    <>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={salvagePCB}
                            onChange={(e) => setSalvagePCB(e.target.checked)}
                            icon={<MemoryIcon />}
                            checkedIcon={<MemoryIcon />}
                          />
                        }
                        label={
                          <Typography sx={{ fontWeight: 'bold' }}>
                            Salvage PCB (Serial: {pcbSerialNumber})
                          </Typography>
                        }
                      />
                      {salvageableComponents.length > 0 && <Divider sx={{ my: 2 }} />}
                    </>
                  )}

                  {/* Other Salvageable Components */}
                  {salvageableComponents.length > 0 && (
                    <>
                      <Typography variant="body2" color="text.secondary" gutterBottom>
                        Other Components:
                      </Typography>
                      <FormGroup
                        sx={{
                          maxHeight: 200,
                          overflowY: 'auto',
                          pl: 1,
                        }}
                      >
                        {Object.entries(componentsByCategory).map(([category, items]) => (
                          <Box key={category}>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ fontWeight: 'bold', mt: 1, display: 'block' }}
                            >
                              {category}
                            </Typography>
                            {items.map(({ component, quantity }) => (
                              <FormControlLabel
                                key={component.id}
                                control={
                                  <Checkbox
                                    checked={salvageComponents.includes(component.id)}
                                    onChange={() => handleComponentToggle(component.id)}
                                    size="small"
                                  />
                                }
                                label={
                                  <Typography variant="body2">
                                    {component.name} - {component.description || component.sku} (
                                    {quantity}x)
                                  </Typography>
                                }
                              />
                            ))}
                          </Box>
                        ))}
                      </FormGroup>
                    </>
                  )}

                  {!pcbSerialNumber && salvageableComponents.length === 0 && (
                    <Typography variant="body2" color="text.secondary">
                      No salvageable components available
                    </Typography>
                  )}
                </Box>
              </Box>

              {/* Notes Field */}
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Additional Notes (Optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any additional details about this scrap..."
                inputProps={{
                  maxLength: 500,
                }}
                helperText={`${notes.length}/500 characters`}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose} color="secondary">
              Cancel
            </Button>
            <Button onClick={handleContinue} variant="contained" color="warning">
              Continue →
            </Button>
          </DialogActions>
        </>
      )}

      {/* STEP 2: Confirmation */}
      {step === 'confirmation' && (
        <>
          <DialogTitle id="scrap-strap-dialog-title">Confirm Scrap Operation</DialogTitle>
          <DialogContent>
            <Stack spacing={2}>
              <Alert severity="warning" icon={<WarningIcon />}>
                This action will scrap the strap
              </Alert>

              <Box>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Strap UID:</strong>
                </Typography>
                <Typography variant="body1">{strapUid}</Typography>
              </Box>

              <Box>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  <strong>Reason:</strong>
                </Typography>
                <Typography variant="body1">
                  {reason ? SCRAP_REASON_LABELS[reason as ScrapReason] : ''}
                </Typography>
              </Box>

              {(salvagePCB || salvageComponents.length > 0) && (
                <Box>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Salvaging:</strong>
                  </Typography>
                  <Stack spacing={0.5}>
                    {salvagePCB && pcbSerialNumber && (
                      <Typography variant="body2">
                        <MemoryIcon sx={{ fontSize: 14, verticalAlign: 'middle', mr: 0.5 }} />
                        PCB (Serial {pcbSerialNumber})
                      </Typography>
                    )}
                    {getSalvagedComponentNames().map((name) => (
                      <Typography key={name} variant="body2">
                        <InventoryIcon sx={{ fontSize: 14, verticalAlign: 'middle', mr: 0.5 }} />
                        {name}
                      </Typography>
                    ))}
                  </Stack>
                </Box>
              )}

              {notes && (
                <Box>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    <strong>Notes:</strong>
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {notes}
                  </Typography>
                </Box>
              )}

              <Alert severity="info">
                This action cannot be undone after 24 hours.
              </Alert>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleBack} color="secondary">
              ← Back
            </Button>
            <Button onClick={handleSubmit} variant="contained" color="error">
              Scrap Strap
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
};

export default ScrapStrapDialog;
