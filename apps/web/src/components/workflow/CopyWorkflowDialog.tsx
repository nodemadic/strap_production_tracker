/**
 * Copy Workflow Dialog Component
 * Story 5.5: Workflow Versioning and Copying
 * AC #4, #5 - Copy workflow with user-provided name and optional product line
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  Alert,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
} from '@mui/material';
import {
  Close as CloseIcon,
  ContentCopy as CopyIcon,
} from '@mui/icons-material';
import { useProductLines } from '@/hooks/useProductLines';
import * as workflowService from '@/services/api/workflowService';
import type { Workflow } from '@shared/types/workflow';

interface CopyWorkflowDialogProps {
  workflow: Workflow | null;
  open: boolean;
  onClose: () => void;
  onSuccess?: (newWorkflow: Workflow) => void;
}

export const CopyWorkflowDialog: React.FC<CopyWorkflowDialogProps> = ({
  workflow,
  open,
  onClose,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [productLineId, setProductLineId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: productLinesData, isLoading: productLinesLoading } = useProductLines({
    isActive: true,
  });

  const productLines = productLinesData?.data || [];

  const handleOpen = () => {
    if (workflow) {
      setName(`${workflow.name} - Copy`);
      setProductLineId('');
      setError(null);
    }
  };

  React.useEffect(() => {
    if (open) {
      handleOpen();
    }
  }, [open, workflow]);

  const handleCopy = async () => {
    if (!workflow || !name.trim()) {
      setError('Please enter a name for the new workflow');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const newWorkflow = await workflowService.copyWorkflow(workflow.id, {
        name: name.trim(),
        productLineId: productLineId || undefined,
      });

      onSuccess?.(newWorkflow);
      onClose();
    } catch (err: any) {
      if (err.response?.data?.code === 'WORKFLOW_NAME_EXISTS') {
        setError(`A workflow named "${name.trim()}" already exists. Please choose a different name.`);
      } else {
        setError(err.response?.data?.message || err.message || 'Failed to copy workflow');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setName('');
      setProductLineId('');
      setError(null);
      onClose();
    }
  };

  if (!workflow) return null;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CopyIcon />
            <Typography variant="h6">Copy Workflow</Typography>
          </Box>
          <IconButton onClick={handleClose} size="small" disabled={loading}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <Box sx={{ mb: 3 }}>
          <Alert severity="info" sx={{ mb: 2 }}>
            This will create a new workflow based on <strong>{workflow.name} v{workflow.version}</strong>.
            All steps, resource consumption rules, and configuration will be copied.
          </Alert>
        </Box>

        <TextField
          autoFocus
          fullWidth
          label="New Workflow Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          margin="normal"
          required
          disabled={loading}
          helperText="Enter a unique name for the copied workflow"
        />

        <FormControl fullWidth margin="normal">
          <InputLabel id="product-line-select-label">Product Line (Optional)</InputLabel>
          <Select
            labelId="product-line-select-label"
            value={productLineId}
            label="Product Line (Optional)"
            onChange={(e) => setProductLineId(e.target.value)}
            disabled={loading || productLinesLoading}
          >
            <MenuItem value="">
              <em>Keep original product line</em>
            </MenuItem>
            {productLines.map((pl) => (
              <MenuItem key={pl.id} value={pl.id}>
                {pl.name} ({pl.code})
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            What will be copied:
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2 }}>
            <Typography component="li" variant="body2" color="text.secondary">
              All workflow steps with their configurations
            </Typography>
            <Typography component="li" variant="body2" color="text.secondary">
              Resource consumption rules per step
            </Typography>
            <Typography component="li" variant="body2" color="text.secondary">
              Size configuration settings
            </Typography>
            <Typography component="li" variant="body2" color="text.secondary">
              Documentation content
            </Typography>
            <Typography component="li" variant="body2" color="text.secondary">
              All tags
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            The new workflow will start as <strong>Draft v1</strong>.
          </Typography>
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handleCopy}
          variant="contained"
          disabled={loading || !name.trim()}
          startIcon={loading ? <CircularProgress size={16} /> : <CopyIcon />}
        >
          {loading ? 'Copying...' : 'Copy Workflow'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CopyWorkflowDialog;
