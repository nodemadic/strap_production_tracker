import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Stack,
  Alert,
  CircularProgress,
  Typography,
  Paper,
  Box,
  Divider,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateSnapshot, useInventoryLevels } from '@/hooks/useInventory';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

/**
 * Zod schema for snapshot form validation
 */
const snapshotSchema = z.object({
  name: z
    .string()
    .min(1, 'Snapshot name is required')
    .max(100, 'Snapshot name must not exceed 100 characters'),
  description: z
    .string()
    .max(500, 'Description must not exceed 500 characters')
    .optional(),
});

type SnapshotFormData = z.infer<typeof snapshotSchema>;

interface SnapshotDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * Snapshot/Checkpoint Dialog Component
 * Story 2.3: Inventory Tracking and Adjustments - Task 12
 */
export const SnapshotDialog = ({
  open,
  onClose,
  onSuccess,
}: SnapshotDialogProps) => {
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const createSnapshotMutation = useCreateSnapshot();
  const { data: inventoryLevels } = useInventoryLevels();

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<SnapshotFormData>({
    resolver: zodResolver(snapshotSchema),
    defaultValues: {
      name: '',
      description: '',
    },
  });

  const onSubmit = async (data: SnapshotFormData) => {
    try {
      setError(null);
      await createSnapshotMutation.mutateAsync(data);
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to create snapshot');
    }
  };

  const handleClose = () => {
    reset();
    setSuccess(false);
    setError(null);
    onClose();
  };

  const handleDone = () => {
    onSuccess();
    handleClose();
  };

  // Calculate inventory summary
  const totalComponents = inventoryLevels?.length || 0;
  const totalUnits = inventoryLevels?.reduce((sum, c) => sum + c.currentStock, 0) || 0;
  const lowStockCount = inventoryLevels?.filter((c) => c.currentStock <= c.reorderThreshold).length || 0;

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>Create Inventory Snapshot</DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent>
          <Stack spacing={3}>
            {!success ? (
              <>
                <Typography variant="body2" color="text.secondary">
                  Create a snapshot of the current inventory levels for record-keeping and
                  reconciliation purposes (e.g., month-end, year-end, audit).
                </Typography>

                {/* Snapshot Name */}
                <Controller
                  name="name"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Snapshot Name"
                      placeholder="e.g., January 2025 Month-End"
                      fullWidth
                      required
                      error={!!errors.name}
                      helperText={errors.name?.message}
                      autoFocus
                    />
                  )}
                />

                {/* Description */}
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Description (Optional)"
                      placeholder="e.g., Monthly reconciliation before financial close"
                      multiline
                      rows={3}
                      fullWidth
                      error={!!errors.description}
                      helperText={errors.description?.message}
                    />
                  )}
                />

                <Divider />

                {/* Current Inventory Summary */}
                <Paper variant="outlined" sx={{ p: 2, bgcolor: 'background.default' }}>
                  <Typography variant="subtitle2" gutterBottom>
                    Current Inventory Summary
                  </Typography>
                  <Box sx={{ mt: 1 }}>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                      <Typography variant="body2" color="text.secondary">
                        Total Components:
                      </Typography>
                      <Typography variant="body2" fontWeight="medium">
                        {totalComponents}
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                      <Typography variant="body2" color="text.secondary">
                        Total Units:
                      </Typography>
                      <Typography variant="body2" fontWeight="medium">
                        {totalUnits.toLocaleString()}
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2" color="text.secondary">
                        Low Stock Items:
                      </Typography>
                      <Typography
                        variant="body2"
                        fontWeight="medium"
                        color={lowStockCount > 0 ? 'warning.main' : 'text.primary'}
                      >
                        {lowStockCount}
                      </Typography>
                    </Stack>
                  </Box>
                </Paper>

                {/* Error Alert */}
                {error && (
                  <Alert severity="error" onClose={() => setError(null)}>
                    {error}
                  </Alert>
                )}
              </>
            ) : (
              <>
                {/* Success Message */}
                <Box textAlign="center" py={2}>
                  <CheckCircleIcon
                    sx={{ fontSize: 64, color: 'success.main', mb: 2 }}
                  />
                  <Typography variant="h6" gutterBottom>
                    Snapshot Created Successfully
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    The inventory snapshot has been saved and can be used for future
                    reconciliation and auditing purposes.
                  </Typography>
                </Box>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          {!success ? (
            <>
              <Button onClick={handleClose} disabled={createSnapshotMutation.isLoading}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={createSnapshotMutation.isLoading}
                startIcon={createSnapshotMutation.isLoading && <CircularProgress size={20} />}
              >
                {createSnapshotMutation.isLoading ? 'Creating...' : 'Create Snapshot'}
              </Button>
            </>
          ) : (
            <Button variant="contained" onClick={handleDone}>
              Done
            </Button>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
};
