/**
 * Quarantine Dialog Component
 * Story 4.5: Strap Completion and Inventory Entry
 * AC #7: Option to quarantine if quality issues found
 */

import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  Typography,
  Box,
  FormControlLabel,
  Checkbox,
  Alert,
} from '@mui/material';
import { Strap, QuarantineStrapRequest } from '@strap-tracker/shared/types';

interface QuarantineDialogProps {
  strap: Strap;
  open: boolean;
  onClose: () => void;
  onSubmit: (reason: QuarantineStrapRequest['reason'], issueDescription: string, salvagePcb: boolean) => void;
}

const QUARANTINE_REASONS: Array<{ value: QuarantineStrapRequest['reason']; label: string }> = [
  { value: 'Quality Issue', label: 'Quality Issue' },
  { value: 'Component Defect', label: 'Component Defect' },
  { value: 'PCB Failure', label: 'PCB Failure' },
  { value: 'Other', label: 'Other' },
];

export default function QuarantineDialog({
  strap,
  open,
  onClose,
  onSubmit,
}: QuarantineDialogProps) {
  const [reason, setReason] = useState<QuarantineStrapRequest['reason']>('Quality Issue');
  const [issueDescription, setIssueDescription] = useState('');
  const [salvagePcb, setSalvagePcb] = useState(false);

  const handleClose = () => {
    // Reset form
    setReason('Quality Issue');
    setIssueDescription('');
    setSalvagePcb(false);
    onClose();
  };

  const handleSubmit = () => {
    if (!reason || !issueDescription.trim()) {
      return;
    }
    onSubmit(reason, issueDescription.trim(), salvagePcb);
    handleClose();
  };

  const isValid = reason && issueDescription.trim().length > 0;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="quarantine-dialog-title"
      aria-describedby="quarantine-dialog-description"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle id="quarantine-dialog-title">
        Quarantine Strap
      </DialogTitle>

      <DialogContent>
        <Typography id="quarantine-dialog-description" variant="body2" color="text.secondary" gutterBottom>
          Mark this strap for quarantine due to quality issues.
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
        </Box>

        <Alert severity="warning" sx={{ mb: 3 }}>
          <strong>Warning:</strong> This strap will be marked as unavailable for orders and moved to quarantine inventory.
        </Alert>

        <TextField
          select
          label="Quarantine Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value as QuarantineStrapRequest['reason'])}
          fullWidth
          required
          sx={{ mb: 2 }}
          autoFocus
          inputProps={{
            'aria-label': 'Quarantine reason',
          }}
        >
          {QUARANTINE_REASONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          label="Issue Description"
          value={issueDescription}
          onChange={(e) => setIssueDescription(e.target.value)}
          fullWidth
          required
          multiline
          rows={4}
          placeholder="Provide detailed description of the quality issue..."
          inputProps={{
            maxLength: 1000,
            'aria-label': 'Issue description',
          }}
          helperText={`${issueDescription.length}/1000 characters`}
          sx={{ mb: 2 }}
        />

        {strap.pcbId && (
          <FormControlLabel
            control={
              <Checkbox
                checked={salvagePcb}
                onChange={(e) => setSalvagePcb(e.target.checked)}
                inputProps={{
                  'aria-label': 'Mark PCB for salvage',
                }}
              />
            }
            label={
              <Typography variant="body2">
                Mark PCB for salvage (PCB can be reused)
              </Typography>
            }
          />
        )}

        <Alert severity="info" sx={{ mt: 2 }}>
          Quarantined straps can be reviewed and potentially recovered by quality control team.
        </Alert>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} color="inherit">
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="warning"
          disabled={!isValid}
        >
          Quarantine Strap
        </Button>
      </DialogActions>
    </Dialog>
  );
}
