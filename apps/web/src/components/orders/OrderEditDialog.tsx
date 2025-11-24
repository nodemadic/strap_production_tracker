/**
 * Order Edit Dialog Component
 * Story 5.1: Order Entry and Management - AC #5
 */

import React, { useState, useEffect } from 'react';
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
  IconButton,
  Divider,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon } from '@mui/icons-material';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UpdateOrderSchema } from '@shared/schemas';
import type { UpdateOrderDTO, Order, Workflow } from '@shared/types';
import { useOrderStore } from '@/stores/orderStore';
import { workflowService } from '@/services/api/workflowService';

interface OrderEditDialogProps {
  open: boolean;
  order: Order | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const OrderEditDialog: React.FC<OrderEditDialogProps> = ({
  open,
  order,
  onClose,
  onSuccess,
}) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [productLines, setProductLines] = useState<string[]>([]);
  const [loadingProductLines, setLoadingProductLines] = useState(false);
  const { updateOrder } = useOrderStore();

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateOrderDTO>({
    resolver: zodResolver(UpdateOrderSchema),
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  // Load product lines when dialog opens
  useEffect(() => {
    if (open) {
      const loadProductLines = async () => {
        setLoadingProductLines(true);
        try {
          const workflows = await workflowService.getWorkflows({
            status: 'Published',
            page: 1,
            limit: 100
          });
          // getWorkflows returns Workflow[] directly
          const uniqueProductLines = Array.from(
            new Set(workflows.map((w: Workflow) => w.productLine))
          ).sort();
          setProductLines(uniqueProductLines);
        } catch (err) {
          console.error('Failed to load product lines:', err);
          setProductLines([]);
        } finally {
          setLoadingProductLines(false);
        }
      };
      loadProductLines();
    }
  }, [open]);

  // Pre-populate form when order changes
  useEffect(() => {
    if (order && open) {
      reset({
        customer: order.customer,
        items: order.items,
        requestedDelivery: order.requestedDelivery
          ? new Date(order.requestedDelivery)
          : undefined,
        notes: order.notes || undefined,
      });
    }
  }, [order, open, reset]);

  const onSubmit = async (data: UpdateOrderDTO) => {
    if (!order) return;

    setIsUpdating(true);
    setError(null);

    try {
      await updateOrder(order.id, data);
      setIsUpdating(false);
      onSuccess?.();
      handleClose();
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        err.message ||
        'Failed to update order';
      setError(errorMessage);
      setIsUpdating(false);
    }
  };

  const handleClose = () => {
    reset();
    setError(null);
    onClose();
  };

  const handleAddItem = () => {
    append({
      productType: '',
      specifications: {},
      quantity: 1,
      allocatedQuantity: 0,
    });
  };

  const handleRemoveItem = (index: number) => {
    if (fields.length > 1) {
      remove(index);
    }
  };

  if (!order) return null;

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>Edit Order {order.orderNumber}</DialogTitle>
      <DialogContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ mt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {/* Customer Information Section */}
          <Typography variant="h6" gutterBottom>
            Customer Information
          </Typography>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="customer.name"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Customer Name"
                    fullWidth
                    required
                    error={!!errors.customer?.name}
                    helperText={errors.customer?.name?.message}
                    disabled={isUpdating}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                name="customer.email"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Email"
                    type="email"
                    fullWidth
                    required
                    error={!!errors.customer?.email}
                    helperText={errors.customer?.email?.message}
                    disabled={isUpdating}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12}>
              <Controller
                name="customer.company"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Company (Optional)"
                    fullWidth
                    error={!!errors.customer?.company}
                    helperText={errors.customer?.company?.message}
                    disabled={isUpdating}
                  />
                )}
              />
            </Grid>
          </Grid>

          <Divider sx={{ mb: 3 }} />

          {/* Order Items Section */}
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 2,
            }}
          >
            <Typography variant="h6">Order Items</Typography>
            <Button
              startIcon={<AddIcon />}
              onClick={handleAddItem}
              variant="outlined"
              size="small"
              disabled={isUpdating}
            >
              Add Item
            </Button>
          </Box>

          {fields.map((field, index) => (
            <Box
              key={field.id}
              sx={{
                mb: 2,
                p: 2,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 2,
                }}
              >
                <Typography variant="subtitle2">Item {index + 1}</Typography>
                {fields.length > 1 && (
                  <IconButton
                    size="small"
                    onClick={() => handleRemoveItem(index)}
                    disabled={isUpdating}
                    color="error"
                  >
                    <DeleteIcon />
                  </IconButton>
                )}
              </Box>

              <Grid container spacing={2}>
                <Grid item xs={12} sm={8}>
                  <Controller
                    name={`items.${index}.productType`}
                    control={control}
                    render={({ field }) => (
                      <FormControl fullWidth required error={!!errors.items?.[index]?.productType}>
                        <InputLabel id={`edit-product-type-label-${index}`}>
                          Product Line
                        </InputLabel>
                        <Select
                          {...field}
                          labelId={`edit-product-type-label-${index}`}
                          label="Product Line"
                          disabled={isUpdating || loadingProductLines}
                        >
                          {loadingProductLines ? (
                            <MenuItem value="">
                              <em>Loading...</em>
                            </MenuItem>
                          ) : productLines.length === 0 ? (
                            <MenuItem value="">
                              <em>No published workflows</em>
                            </MenuItem>
                          ) : (
                            productLines.map((productLine) => (
                              <MenuItem key={productLine} value={productLine}>
                                {productLine}
                              </MenuItem>
                            ))
                          )}
                        </Select>
                        {errors.items?.[index]?.productType && (
                          <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>
                            {errors.items?.[index]?.productType?.message}
                          </Typography>
                        )}
                      </FormControl>
                    )}
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Controller
                    name={`items.${index}.quantity`}
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        label="Quantity"
                        type="number"
                        fullWidth
                        required
                        inputProps={{ min: 1 }}
                        error={!!errors.items?.[index]?.quantity}
                        helperText={errors.items?.[index]?.quantity?.message}
                        disabled={isUpdating}
                      />
                    )}
                  />
                </Grid>
              </Grid>
            </Box>
          ))}

          <Divider sx={{ mb: 3 }} />

          {/* Delivery and Notes Section */}
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <Controller
                name="requestedDelivery"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Requested Delivery Date"
                    type="date"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.requestedDelivery}
                    helperText={errors.requestedDelivery?.message}
                    disabled={isUpdating}
                    value={
                      field.value instanceof Date
                        ? field.value.toISOString().split('T')[0]
                        : field.value || ''
                    }
                    onChange={(e) => field.onChange(new Date(e.target.value))}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12}>
              <Controller
                name="notes"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Notes (Optional)"
                    fullWidth
                    multiline
                    rows={3}
                    error={!!errors.notes}
                    helperText={errors.notes?.message}
                    disabled={isUpdating}
                  />
                )}
              />
            </Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isUpdating}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit(onSubmit)}
          variant="contained"
          disabled={isUpdating}
        >
          {isUpdating ? <CircularProgress size={24} /> : 'Update Order'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
