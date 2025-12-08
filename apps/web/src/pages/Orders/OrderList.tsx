/**
 * Order List Page
 * Story 5.1: Order Entry and Management - AC #7
 */

import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Paper,
  Typography,
  TextField,
  MenuItem,
  Grid,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import { Add as AddIcon, Refresh as RefreshIcon } from '@mui/icons-material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { useNavigate } from 'react-router-dom';
import { useOrderStore } from '@/stores/orderStore';
import { OrderEntryDialog } from '@/components/orders/OrderEntryDialog';
import { OrderStatus } from '@shared/types';
import type { Order } from '@shared/types';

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

export const OrderList: React.FC = () => {
  const navigate = useNavigate();
  const {
    orders,
    total,
    page,
    limit,
    isLoading,
    fetchOrders,
    setFilters,
    clearFilters,
  } = useOrderStore();

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Load orders on mount
  useEffect(() => {
    fetchOrders();
  }, []);

  // Auto-apply filters when status dropdown changes (immediate feedback)
  const handleStatusChange = (newStatus: OrderStatus | '') => {
    setStatusFilter(newStatus);
    const newFilters: any = { page: 1, limit };
    if (newStatus) newFilters.status = newStatus;
    if (customerSearch) newFilters.customer = customerSearch;
    if (fromDate) newFilters.fromDate = new Date(fromDate);
    if (toDate) newFilters.toDate = new Date(toDate);
    setFilters(newFilters);
  };

  // Handle manual filter apply (for text/date fields)
  const handleApplyFilters = () => {
    const newFilters: any = {
      page: 1, // Reset to first page
      limit,
    };

    if (statusFilter) newFilters.status = statusFilter;
    if (customerSearch) newFilters.customer = customerSearch;
    if (fromDate) newFilters.fromDate = new Date(fromDate);
    if (toDate) newFilters.toDate = new Date(toDate);

    setFilters(newFilters);
  };

  const handleClearFilters = () => {
    setStatusFilter('');
    setCustomerSearch('');
    setFromDate('');
    setToDate('');
    clearFilters();
  };

  const handlePageChange = (newPage: number) => {
    setFilters({ page: newPage + 1 }); // DataGrid uses 0-indexed pages
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setFilters({ limit: newPageSize, page: 1 });
  };

  const handleRowClick = (params: any) => {
    navigate(`/orders/${params.row.id}`);
  };

  const handleCreateSuccess = () => {
    setCreateDialogOpen(false);
    fetchOrders(); // Refresh list
  };

  // DataGrid columns definition
  const columns: GridColDef[] = [
    {
      field: 'orderNumber',
      headerName: 'Order Number',
      width: 150,
      sortable: true,
    },
    {
      field: 'customer',
      headerName: 'Customer',
      width: 200,
      sortable: true,
      valueGetter: (params: any) => params.row.customer.name,
    },
    {
      field: 'company',
      headerName: 'Company',
      width: 150,
      sortable: true,
      valueGetter: (params: any) => params.row.customer.company || '-',
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 150,
      sortable: true,
      renderCell: (params: GridRenderCellParams<Order>) => (
        <Chip
          label={params.row.status}
          color={ORDER_STATUS_COLORS[params.row.status]}
          size="small"
        />
      ),
    },
    {
      field: 'productLine',
      headerName: 'Product Line',
      width: 180,
      sortable: false,
      valueGetter: (params: any) => {
        // Display all unique product types
        const productTypes = params.row.items.map((item: any) => item.productType);
        return [...new Set(productTypes)].join(', ');
      },
    },
    {
      field: 'quantity',
      headerName: 'Quantity',
      width: 100,
      sortable: false,
      align: 'center',
      valueGetter: (params: any) => {
        // Sum all item quantities
        return params.row.items.reduce((sum: number, item: any) => sum + item.quantity, 0);
      },
    },
    {
      field: 'requestedDelivery',
      headerName: 'Requested Delivery',
      width: 150,
      sortable: true,
      valueGetter: (params: any) =>
        formatDateOnly(params.row.requestedDelivery),
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 150,
      sortable: true,
      valueGetter: (params: any) =>
        formatDateOnly(params.row.createdAt),
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: 3,
        }}
      >
        <Typography variant="h4">Orders</Typography>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Tooltip title="Refresh">
            <IconButton onClick={() => fetchOrders()} color="primary">
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
          >
            Create Order
          </Button>
        </Box>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Filters
        </Typography>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Status"
              select
              fullWidth
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value as OrderStatus | '')}
            >
              <MenuItem value="">All</MenuItem>
              {Object.values(OrderStatus).map((status) => (
                <MenuItem key={status} value={status}>
                  {status}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              label="Customer Search"
              fullWidth
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Name or email"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <TextField
              label="From Date"
              type="date"
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={2}>
            <TextField
              label="To Date"
              type="date"
              fullWidth
              InputLabelProps={{ shrink: true }}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={1}>
            <Button
              variant="contained"
              fullWidth
              onClick={handleApplyFilters}
            >
              Apply
            </Button>
          </Grid>
          <Grid item xs={12} sm={6} md={1}>
            <Button
              variant="outlined"
              fullWidth
              onClick={handleClearFilters}
            >
              Clear
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Data Grid */}
      <Paper sx={{ height: 600 }}>
        <DataGrid
          rows={orders}
          columns={columns}
          pageSizeOptions={[10, 20, 50, 100]}
          paginationModel={{
            page: page - 1, // DataGrid uses 0-indexed pages
            pageSize: limit,
          }}
          onPaginationModelChange={(model) => {
            if (model.page !== page - 1) {
              handlePageChange(model.page);
            }
            if (model.pageSize !== limit) {
              handlePageSizeChange(model.pageSize);
            }
          }}
          paginationMode="server"
          rowCount={total}
          loading={isLoading}
          onRowClick={handleRowClick}
          sx={{
            '& .MuiDataGrid-row': {
              cursor: 'pointer',
            },
          }}
          disableRowSelectionOnClick
        />
      </Paper>

      {/* Create Order Dialog */}
      <OrderEntryDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSuccess={handleCreateSuccess}
      />
    </Box>
  );
};
