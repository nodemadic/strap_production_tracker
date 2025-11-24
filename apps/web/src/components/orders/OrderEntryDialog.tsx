/**
 * Order Entry Dialog Component
 * Story 5.1: Order Entry and Management - AC #1, #3, #4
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
import { CreateOrderSchema } from '@shared/schemas';
import type { CreateOrderDTO, OrderItem, Workflow } from '@shared/types';
import { orderService } from '@/services/api/orderService';
import { workflowService } from '@/services/api/workflowService';

interface OrderEntryDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (order: any) => void;
}

export const OrderEntryDialog: React.FC<OrderEntryDialogProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availabilityWarning, setAvailabilityWarning] = useState<string | null>(null);
  const [leadTimeInfo, setLeadTimeInfo] = useState<string | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [productLines, setProductLines] = useState<string[]>([]);
  const [loadingProductLines, setLoadingProductLines] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CreateOrderDTO>({
    resolver: zodResolver(CreateOrderSchema),
    defaultValues: {
      customer: {
        name: '',
        email: '',
        company: '',
      },
      items: [
        {
          productType: '',
          specifications: {},
          quantity: 1,
          allocatedQuantity: 0,
        },
      ],
      requestedDelivery: new Date(),
      notes: '',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchItems = watch('items');

  // Load product lines from published workflows when dialog opens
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
          // Extract unique product lines from published workflows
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

  // Check inventory availability when items change
  useEffect(() => {
    const checkAvailability = async () => {
      const validItems = watchItems.filter(
        (item) => item.productType && item.quantity > 0
      );

      if (validItems.length === 0) {
        setAvailabilityWarning(null);
        setLeadTimeInfo(null);
        return;
      }

      setCheckingAvailability(true);

      try {
        // Check inventory availability (AC #3)
        const availability = await orderService.checkInventoryAvailability(
          validItems.map((item) => ({
            productType: item.productType,
            quantity: item.quantity,
          }))
        );

        if (!availability.available && availability.missingItems.length > 0) {
          const missingList = availability.missingItems
            .map(
              (item) =>
                `${item.productType}: Need ${item.requested}, Available ${item.available} (Short ${item.shortfall})`
            )
            .join('; ');
          setAvailabilityWarning(`Insufficient inventory: ${missingList}`);
        } else {
          setAvailabilityWarning(null);
        }

        // Calculate lead time (AC #4)
        const leadTime = await orderService.calculateLeadTime(
          validItems.map((item) => ({
            productType: item.productType,
            quantity: item.quantity,
          }))
        );

        const deliveryDate = new Date(leadTime.estimatedDeliveryDate);
        const formattedDate = deliveryDate.toLocaleDateString();
        setLeadTimeInfo(
          `Estimated delivery: ${formattedDate} (${leadTime.productionTimeline.estimatedProductionDays} production days)`
        );
      } catch (err: any) {
        console.error('Failed to check availability:', err);
        setAvailabilityWarning(null);
        setLeadTimeInfo(null);
      } finally {
        setCheckingAvailability(false);
      }
    };

    // Debounce the availability check
    const timeoutId = setTimeout(checkAvailability, 500);
    return () => clearTimeout(timeoutId);
  }, [watchItems]);

  const onSubmit = async (data: CreateOrderDTO) => {
    setIsCreating(true);
    setError(null);

    try {
      const order = await orderService.createOrder(data);
      setIsCreating(false);
      onSuccess?.(order);
      handleClose();
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        err.message ||
        'Failed to create order';
      setError(errorMessage);
      setIsCreating(false);
    }
  };

  const handleClose = () => {
    reset();
    setError(null);
    setAvailabilityWarning(null);
    setLeadTimeInfo(null);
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

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>Create New Order</DialogTitle>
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
                    disabled={isCreating}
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
                    disabled={isCreating}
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
                    disabled={isCreating}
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
              disabled={isCreating}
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
                    disabled={isCreating}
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
                        <InputLabel id={`product-type-label-${index}`}>
                          Product Line
                        </InputLabel>
                        <Select
                          {...field}
                          labelId={`product-type-label-${index}`}
                          label="Product Line"
                          disabled={isCreating || loadingProductLines}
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
                        disabled={isCreating}
                      />
                    )}
                  />
                </Grid>
              </Grid>
            </Box>
          ))}

          {/* Inventory Availability Feedback (AC #3) */}
          {checkingAvailability && (
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <CircularProgress size={20} sx={{ mr: 1 }} />
              <Typography variant="body2" color="text.secondary">
                Checking inventory availability...
              </Typography>
            </Box>
          )}

          {availabilityWarning && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {availabilityWarning}
            </Alert>
          )}

          {/* Lead Time Information (AC #4) */}
          {leadTimeInfo && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {leadTimeInfo}
            </Alert>
          )}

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
                    required
                    InputLabelProps={{ shrink: true }}
                    error={!!errors.requestedDelivery}
                    helperText={errors.requestedDelivery?.message}
                    disabled={isCreating}
                    value={
                      field.value instanceof Date
                        ? field.value.toISOString().split('T')[0]
                        : field.value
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
                    disabled={isCreating}
                  />
                )}
              />
            </Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isCreating}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit(onSubmit)}
          variant="contained"
          disabled={isCreating}
        >
          {isCreating ? <CircularProgress size={24} /> : 'Create Order'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
