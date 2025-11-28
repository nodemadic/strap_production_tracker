/**
 * Order Detail Page
 * Story 5.1: Order Entry and Management - AC #2, #5
 * Story 5.2: Inventory Allocation to Orders - AC #1, #7
 */

import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Paper,
  Typography,
  Grid,
  Chip,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Divider,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  Edit as EditIcon,
  Cancel as CancelIcon,
  ArrowBack as ArrowBackIcon,
  CheckCircle as CheckCircleIcon,
  LocalShipping as ShippingIcon,
  Done as DoneIcon,
} from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import { useOrderStore } from '@/stores/orderStore';
import { OrderEditDialog } from '@/components/orders/OrderEditDialog';
import { CancelOrderDialog } from '@/components/orders/CancelOrderDialog';
import { OrderStatusStepper } from '@/components/orders/OrderStatusStepper';
import { AllocationPanel } from '@/components/orders/AllocationPanel';
import { OrderStatus } from '@shared/types';
import type { ChangeHistoryEntry, Order, AllocationHistoryEntry } from '@shared/types';

/**
 * Type guard to check if entry is a ChangeHistoryEntry (not AllocationHistoryEntry)
 */
const isChangeHistoryEntry = (entry: ChangeHistoryEntry | AllocationHistoryEntry): entry is ChangeHistoryEntry => {
  return 'changedFields' in entry && Array.isArray((entry as ChangeHistoryEntry).changedFields);
};

/**
 * Format date string to local date only (no time, no timezone shift)
 * Handles ISO date strings from backend
 */
const formatDateOnly = (dateString: string | Date | null): string => {
  if (!dateString) return '-';
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  // Use UTC methods to avoid timezone shifts for date-only values
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${month}/${day}/${year}`;
};

const ORDER_STATUS_COLORS: Record<OrderStatus, 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'> = {
  [OrderStatus.Draft]: 'default',
  [OrderStatus.Confirmed]: 'primary',
  [OrderStatus.PartiallyAllocated]: 'secondary',
  [OrderStatus.ReadyToShip]: 'warning',
  [OrderStatus.Shipped]: 'info',
  [OrderStatus.Delivered]: 'success',
  [OrderStatus.Cancelled]: 'error',
};

/**
 * Get the next status action based on current status
 * Returns null if no progression action is available
 */
const getStatusProgressionAction = (status: OrderStatus): {
  nextStatus: OrderStatus;
  label: string;
  icon: React.ReactNode;
  color: 'primary' | 'success' | 'info';
} | null => {
  switch (status) {
    case OrderStatus.Draft:
      return {
        nextStatus: OrderStatus.Confirmed,
        label: 'Confirm Order',
        icon: <CheckCircleIcon />,
        color: 'primary',
      };
    case OrderStatus.ReadyToShip:
      return {
        nextStatus: OrderStatus.Shipped,
        label: 'Mark as Shipped',
        icon: <ShippingIcon />,
        color: 'info',
      };
    case OrderStatus.Shipped:
      return {
        nextStatus: OrderStatus.Delivered,
        label: 'Mark as Delivered',
        icon: <DoneIcon />,
        color: 'success',
      };
    default:
      return null;
  }
};

export const OrderDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { selectedOrder, isLoading, isUpdating, error, fetchOrderById, updateOrder } = useOrderStore();

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  useEffect(() => {
    if (id) {
      fetchOrderById(id);
    }
  }, [id]);

  /**
   * Handle status progression (Draft→Confirmed, ReadyToShip→Shipped, Shipped→Delivered)
   */
  const handleStatusProgression = async () => {
    if (!id || !selectedOrder) return;

    const action = getStatusProgressionAction(selectedOrder.status);
    if (!action) return;

    try {
      await updateOrder(id, { status: action.nextStatus });
      fetchOrderById(id); // Refresh order data
    } catch (err) {
      console.error('Failed to update order status:', err);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">{error}</Alert>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/orders')}
          sx={{ mt: 2 }}
        >
          Back to Orders
        </Button>
      </Box>
    );
  }

  if (!selectedOrder) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="info">Order not found</Alert>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/orders')}
          sx={{ mt: 2 }}
        >
          Back to Orders
        </Button>
      </Box>
    );
  }

  const order = selectedOrder;

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/orders')}
          sx={{ mr: 2 }}
        >
          Back
        </Button>
        <Typography variant="h4" sx={{ flexGrow: 1 }}>
          Order {order.orderNumber}
        </Typography>
        <Chip
          label={order.status}
          color={ORDER_STATUS_COLORS[order.status]}
          sx={{ mr: 2 }}
        />
        {order.status !== OrderStatus.Cancelled && order.status !== OrderStatus.Delivered && (
          <>
            {/* Status Progression Button - only one visible at a time */}
            {(() => {
              const action = getStatusProgressionAction(order.status);
              if (!action) return null;
              return (
                <Button
                  startIcon={action.icon}
                  variant="contained"
                  color={action.color}
                  onClick={handleStatusProgression}
                  disabled={isUpdating}
                  sx={{ mr: 1 }}
                >
                  {action.label}
                </Button>
              );
            })()}
            <Button
              startIcon={<EditIcon />}
              variant="outlined"
              onClick={() => setEditDialogOpen(true)}
              disabled={isUpdating}
              sx={{ mr: 1 }}
            >
              Edit
            </Button>
            <Button
              startIcon={<CancelIcon />}
              variant="outlined"
              color="error"
              onClick={() => setCancelDialogOpen(true)}
              disabled={isUpdating}
            >
              Cancel Order
            </Button>
          </>
        )}
      </Box>

      {/* Order Status Stepper */}
      <OrderStatusStepper currentStatus={order.status} />

      <Grid container spacing={3}>
        {/* Customer Information */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Customer Information
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Name
                </Typography>
                <Typography variant="body1">{order.customer.name}</Typography>
              </Box>
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Email
                </Typography>
                <Typography variant="body1">{order.customer.email}</Typography>
              </Box>
              {order.customer.company && (
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Company
                  </Typography>
                  <Typography variant="body1">
                    {order.customer.company}
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Order Details */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Order Details
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Order Number
                </Typography>
                <Typography variant="body1">{order.orderNumber}</Typography>
              </Box>
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Status
                </Typography>
                <Typography variant="body1">{order.status}</Typography>
              </Box>
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Requested Delivery
                </Typography>
                <Typography variant="body1">
                  {formatDateOnly(order.requestedDelivery)}
                </Typography>
              </Box>
              <Box sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Created
                </Typography>
                <Typography variant="body1">
                  {new Date(order.createdAt).toLocaleString()}
                </Typography>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary">
                  Last Updated
                </Typography>
                <Typography variant="body1">
                  {new Date(order.updatedAt).toLocaleString()}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Order Items */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Order Items
            </Typography>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Product Type</TableCell>
                    <TableCell align="right">Quantity</TableCell>
                    <TableCell align="right">Allocated</TableCell>
                    <TableCell>Specifications</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {order.items.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>{item.productType}</TableCell>
                      <TableCell align="right">{item.quantity}</TableCell>
                      <TableCell align="right">
                        {item.allocatedQuantity}
                      </TableCell>
                      <TableCell>
                        {Object.keys(item.specifications).length > 0
                          ? JSON.stringify(item.specifications)
                          : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        {/* Allocation Panel (Story 5.2) */}
        <Grid item xs={12}>
          <AllocationPanel
            order={order as Order}
            onOrderUpdated={() => {
              // Refresh order data when allocation changes
              if (id) fetchOrderById(id);
            }}
          />
        </Grid>

        {/* Notes */}
        {order.notes && (
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Notes
              </Typography>
              <Typography variant="body1">{order.notes}</Typography>
            </Paper>
          </Grid>
        )}

        {/* Change History (AC #5) */}
        {order.changeHistory && order.changeHistory.length > 0 && (
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Change History
              </Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Timestamp</TableCell>
                      <TableCell>User</TableCell>
                      <TableCell>Changed Fields</TableCell>
                      <TableCell>Reason</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(order.changeHistory as Array<ChangeHistoryEntry | AllocationHistoryEntry>)
                      .filter(isChangeHistoryEntry)
                      .map((entry: ChangeHistoryEntry, index: number) => (
                      <TableRow key={index}>
                        <TableCell>
                          {new Date(entry.timestamp).toLocaleString()}
                        </TableCell>
                        <TableCell>{entry.userName}</TableCell>
                        <TableCell>{entry.changedFields?.join(', ') || '-'}</TableCell>
                        <TableCell>{entry.reason || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          </Grid>
        )}
      </Grid>

      {/* Edit Order Dialog */}
      <OrderEditDialog
        open={editDialogOpen}
        order={selectedOrder}
        onClose={() => setEditDialogOpen(false)}
        onSuccess={() => {
          setEditDialogOpen(false);
          if (id) fetchOrderById(id); // Refresh order details
        }}
      />

      {/* Cancel Order Dialog */}
      <CancelOrderDialog
        open={cancelDialogOpen}
        order={selectedOrder}
        onClose={() => setCancelDialogOpen(false)}
        onSuccess={() => {
          setCancelDialogOpen(false);
          if (id) fetchOrderById(id); // Refresh order details
        }}
      />
    </Box>
  );
};
