/**
 * Cancel Order Dialog Component
 * Story 5.1: Order Entry and Management - AC #6
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  CircularProgress,
  Alert,
  Box,
} from '@mui/material';
import { Warning as WarningIcon } from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CancelOrderSchema } from '@shared/schemas';
import type { CancelOrderInput } from '@shared/schemas';
import type { Order } from '@shared/types';
import { useOrderStore } from '@/stores/orderStore';

interface CancelOrderDialogProps {
  open: boolean;
  order: Order | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const CancelOrderDialog: React.FC<CancelOrderDialogProps> = ({
  open,
  order,
  onClose,
  onSuccess,
}) => {
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { cancelOrder } = useOrderStore();

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CancelOrderInput>({
    resolver: zodResolver(CancelOrderSchema),
    defaultValues: {
      reason: '',
    },
  });

  const onSubmit = async (data: CancelOrderInput) => {
    if (!order) return;

    setIsCancelling(true);
    setError(null);

    try {
      await cancelOrder(order.id, data.reason);
      setIsCancelling(false);
      onSuccess?.();
      handleClose();
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        err.message ||
        'Failed to cancel order';
      setError(errorMessage);
      setIsCancelling(false);
    }
  };

  const handleClose = () => {
    reset();
    setError(null);
    onClose();
  };

  if (!order) return null;

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <WarningIcon color="error" sx={{ mr: 1 }} />
          Cancel Order {order.orderNumber}
        </Box>
      </DialogTitle>
      <DialogContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ mt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Alert severity="warning" sx={{ mb: 3 }}>
            <Typography variant="body2">
              <strong>Warning:</strong> Cancelling this order will:
            </Typography>
            <ul style={{ marginTop: 8, marginBottom: 0 }}>
              <li>Release all allocated inventory</li>
              <li>Set allocated straps' orderId to null</li>
              <li>Update order status to "Cancelled"</li>
              <li>Create an audit trail entry</li>
            </ul>
            <Typography variant="body2" sx={{ mt: 1 }}>
              This action cannot be undone.
            </Typography>
          </Alert>

          <Controller
            name="reason"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Cancellation Reason"
                fullWidth
                required
                multiline
                rows={4}
                error={!!errors.reason}
                helperText={errors.reason?.message}
                disabled={isCancelling}
                placeholder="Please provide a reason for cancelling this order..."
              />
            )}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isCancelling}>
          Keep Order
        </Button>
        <Button
          onClick={handleSubmit(onSubmit)}
          variant="contained"
          color="error"
          disabled={isCancelling}
        >
          {isCancelling ? (
            <CircularProgress size={24} />
          ) : (
            'Cancel Order'
          )}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
