/**
 * Quality Check Confirmation Dialog
 * Story 4.5: Strap Completion and Inventory Entry
 * AC #2: Quality check confirmation before inventory entry
 */

import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControlLabel,
  Checkbox,
  Typography,
  Box,
  Divider,
  Alert,
} from '@mui/material';
import { Strap } from '@strap-tracker/shared/types';

interface QualityCheckDialogProps {
  strap: Strap;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onQuarantine: () => void;
}

interface QualityCheckItem {
  id: string;
  label: string;
  required: boolean;
}

// Default quality checklist items (would typically come from workflow configuration)
const DEFAULT_QUALITY_CHECKS: QualityCheckItem[] = [
  { id: 'visual_inspection', label: 'Visual inspection passed (no defects or damage)', required: true },
  { id: 'component_verification', label: 'All components properly installed and secured', required: true },
  { id: 'pcb_functionality', label: 'PCB functionality verified (if applicable)', required: true },
  { id: 'measurements', label: 'Physical measurements within tolerance', required: true },
  { id: 'documentation', label: 'All production documentation complete', required: true },
];

export default function QualityCheckDialog({
  strap,
  open,
  onClose,
  onConfirm,
  onQuarantine,
}: QualityCheckDialogProps) {
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());

  const handleCheckChange = (itemId: string) => {
    setCheckedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const handleClose = () => {
    setCheckedItems(new Set());
    onClose();
  };

  const handleConfirm = () => {
    onConfirm();
    setCheckedItems(new Set());
  };

  const handleQuarantine = () => {
    onQuarantine();
    setCheckedItems(new Set());
  };

  // Check if all required items are checked
  const allRequiredChecked = DEFAULT_QUALITY_CHECKS
    .filter(item => item.required)
    .every(item => checkedItems.has(item.id));

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="quality-check-dialog-title"
      aria-describedby="quality-check-dialog-description"
    >
      <DialogTitle id="quality-check-dialog-title">
        Quality Check Confirmation
      </DialogTitle>

      <DialogContent>
        <Typography id="quality-check-dialog-description" variant="body2" color="text.secondary" gutterBottom>
          Please verify all quality checks before completing production.
        </Typography>

        <Box sx={{ mt: 2, mb: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            <strong>Strap Details:</strong>
          </Typography>
          <Typography variant="body2">UID: {strap.uid}</Typography>
          <Typography variant="body2">
            Product Line: {strap.workflowSnapshot?.name || 'N/A'}
          </Typography>
          {strap.pcbId && (
            <Typography variant="body2">
              PCB Serial: {(strap as any).pcbSerialNumber || strap.pcbId}
            </Typography>
          )}
          <Typography variant="body2">
            Components: {strap.components.length} items
          </Typography>
        </Box>

        <Divider sx={{ my: 2 }} />

        <Typography variant="subtitle2" gutterBottom>
          <strong>Quality Checklist:</strong>
        </Typography>

        <Box sx={{ mt: 2 }}>
          {DEFAULT_QUALITY_CHECKS.map((item, index) => (
            <FormControlLabel
              key={item.id}
              control={
                <Checkbox
                  checked={checkedItems.has(item.id)}
                  onChange={() => handleCheckChange(item.id)}
                  inputProps={{
                    'aria-label': item.label,
                  }}
                  autoFocus={index === 0}
                />
              }
              label={
                <Typography variant="body2">
                  {item.label}
                  {item.required && (
                    <Typography component="span" color="error" sx={{ ml: 0.5 }}>
                      *
                    </Typography>
                  )}
                </Typography>
              }
              sx={{ display: 'block', mb: 1 }}
            />
          ))}
        </Box>

        {!allRequiredChecked && checkedItems.size > 0 && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            All required checks must be confirmed before completing production.
          </Alert>
        )}

        <Alert severity="info" sx={{ mt: 2 }}>
          If quality issues are found, use the "Quarantine" button to mark this strap for review.
        </Alert>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} color="inherit">
          Cancel
        </Button>
        <Button
          onClick={handleQuarantine}
          color="warning"
          variant="outlined"
        >
          Quarantine
        </Button>
        <Button
          onClick={handleConfirm}
          variant="contained"
          color="primary"
          disabled={!allRequiredChecked}
        >
          Complete Production
        </Button>
      </DialogActions>
    </Dialog>
  );
}
