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
  Chip,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  CheckCircle as CheckCircleIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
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

  // Per-item availability tracking (AC #3 - Clickpath 1.1 #7)
  const [itemAvailability, setItemAvailability] = useState<Map<number, {
    available: boolean;
    requested: number;
    availableQty: number;
    shortfall: number;
  }>>(new Map());

  // Per-product-line workflow metadata (sizes and components)
  const [productLineMetadata, setProductLineMetadata] = useState<Map<string, {
    availableSizes: string[];
    requiredComponents: { id: string; name: string }[];
  }>>(new Map());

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
          specifications: { size: '' },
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
          const uniqueProductLines = Array.from(
            new Set(workflows.map((w: Workflow) => w.productLine))
          ).sort();
          setProductLines(uniqueProductLines);

          // Extract metadata for each product line
          const metadata = new Map<string, {
            availableSizes: string[];
            requiredComponents: { id: string; name: string }[];
          }>();

          uniqueProductLines.forEach(productLine => {
            const productLineWorkflows = workflows.filter(w => w.productLine === productLine);

            // Extract available sizes
            const sizes = new Set<string>();
            productLineWorkflows.forEach(workflow => {
              if (workflow.sizeConfiguration) {
                const { option, customSizes } = workflow.sizeConfiguration;
                if (option === 'STANDARD') {
                  sizes.add('S');
                  sizes.add('M');
                  sizes.add('L');
                } else if (option === 'EXTENDED') {
                  sizes.add('XS');
                  sizes.add('S');
                  sizes.add('M');
                  sizes.add('L');
                  sizes.add('XL');
                } else if (option === 'CUSTOM' && customSizes) {
                  customSizes.forEach(size => sizes.add(size));
                } else if (option === 'NO_SIZES') {
                  sizes.add('N/A');
                }
              }
            });

            // Extract required components (all unique components across all workflows in this product line)
            const componentMap = new Map<string, string>();
            productLineWorkflows.forEach(workflow => {
              workflow.steps.forEach(step => {
                step.requiredComponents?.forEach(comp => {
                  if (!componentMap.has(comp.componentId)) {
                    componentMap.set(comp.componentId, comp.componentId);
                  }
                });
              });
            });

            metadata.set(productLine, {
              availableSizes: Array.from(sizes).sort(),
              requiredComponents: Array.from(componentMap.entries()).map(([id]) => ({ id, name: id })),
            });
          });

          setProductLineMetadata(metadata);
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
        setItemAvailability(new Map());
        return;
      }

      setCheckingAvailability(true);

      try {
        // Check inventory availability for each item individually (AC #3 - Clickpath 1.1 #7)
        const newItemAvailability = new Map<number, {
          available: boolean;
          requested: number;
          availableQty: number;
          shortfall: number;
        }>();

        // Check each item individually to get per-item status
        await Promise.all(
          watchItems.map(async (item, index) => {
            if (!item.productType || item.quantity <= 0) {
              return;
            }

            // Skip availability check if size is not selected yet
            if (!item.specifications?.size) {
              return;
            }

            try {
              console.log(`[OrderEntry] Checking availability for item ${index}:`, {
                productType: item.productType,
                specifications: item.specifications,
                quantity: item.quantity,
              });

              const availability = await orderService.checkInventoryAvailability([
                {
                  productType: item.productType,
                  specifications: item.specifications,
                  quantity: item.quantity,
                }
              ]);

              console.log(`[OrderEntry] Availability response for item ${index}:`, availability);

              const itemData = availability.missingItems.find(
                (missing) => missing.productType === item.productType
              );

              console.log(`[OrderEntry] Item data for item ${index}:`, itemData);

              if (itemData) {
                // Item has insufficient inventory
                newItemAvailability.set(index, {
                  available: false,
                  requested: itemData.requested,
                  availableQty: itemData.available,
                  shortfall: itemData.shortfall,
                });
              } else {
                // Item is fully available
                newItemAvailability.set(index, {
                  available: true,
                  requested: item.quantity,
                  availableQty: item.quantity,
                  shortfall: 0,
                });
              }
            } catch (err) {
              console.error(`Failed to check availability for item ${index}:`, err);
            }
          })
        );

        console.log('[OrderEntry] Final itemAvailability map:', newItemAvailability);
        setItemAvailability(newItemAvailability);

        // Check overall availability for warning message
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
      specifications: { size: '' },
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
                    name={`items.${index}.specifications.size`}
                    control={control}
                    render={({ field }) => {
                      const productType = watchItems[index]?.productType;
                      const availableSizes = productType && productLineMetadata.has(productType)
                        ? productLineMetadata.get(productType)!.availableSizes
                        : [];

                      return (
                        <FormControl fullWidth required error={!!errors.items?.[index]?.specifications?.size}>
                          <InputLabel id={`size-label-${index}`}>Size</InputLabel>
                          <Select
                            {...field}
                            labelId={`size-label-${index}`}
                            label="Size"
                            disabled={isCreating || !productType || availableSizes.length === 0}
                          >
                            {availableSizes.length === 0 ? (
                              <MenuItem value="">
                                <em>Select product line first</em>
                              </MenuItem>
                            ) : (
                              availableSizes.map((size) => (
                                <MenuItem key={size} value={size}>
                                  {size}
                                </MenuItem>
                              ))
                            )}
                          </Select>
                          {errors.items?.[index]?.specifications?.size && (
                            <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>
                              {errors.items?.[index]?.specifications?.size?.message}
                            </Typography>
                          )}
                        </FormControl>
                      );
                    }}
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

                {/* Display required components info */}
                {watchItems[index]?.productType && productLineMetadata.has(watchItems[index].productType) && (
                  <Grid item xs={12}>
                    <Typography variant="caption" color="text.secondary">
                      Required components: {productLineMetadata.get(watchItems[index].productType)!.requiredComponents.map(c => c.name).join(', ') || 'None'}
                    </Typography>
                  </Grid>
                )}

                {/* Per-item availability indicator (AC #3 - Clickpath 1.1 #7) */}
                {itemAvailability.has(index) && (
                  <Grid item xs={12}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {itemAvailability.get(index)!.available ? (
                        <>
                          <CheckCircleIcon sx={{ color: 'success.main', fontSize: 20 }} />
                          <Typography variant="body2" color="success.main">
                            Available ({itemAvailability.get(index)!.availableQty} in stock)
                          </Typography>
                        </>
                      ) : (
                        <>
                          <WarningIcon sx={{ color: 'warning.main', fontSize: 20 }} />
                          <Typography variant="body2" color="warning.main">
                            Insufficient inventory: {itemAvailability.get(index)!.availableQty} available
                            / {itemAvailability.get(index)!.requested} requested
                            (Short {itemAvailability.get(index)!.shortfall})
                          </Typography>
                        </>
                      )}
                    </Box>
                  </Grid>
                )}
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
