import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Stack,
  Chip,
  Typography,
} from '@mui/material';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
// TODO: Re-enable DatePicker when date-fns compatibility is resolved
// import { DatePicker } from '@mui/x-date-pickers/DatePicker';
// import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
// import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { useAdjustmentHistory } from '@/hooks/useInventory';
import type { Component, InventoryAdjustment, AdjustmentType } from '@shared/types';
import { format } from 'date-fns';

interface AdjustmentHistoryProps {
  open: boolean;
  onClose: () => void;
  component?: Component; // Selected component to filter by
  componentId?: string; // Alternative: just pass ID
  components?: Component[]; // Full list for dropdown
}

/**
 * Adjustment History Dialog Component
 * Story 2.3: Inventory Tracking and Adjustments - Task 10
 */
export const AdjustmentHistory = ({
  open,
  onClose,
  component,
  componentId: initialComponentId,
  components = [],
}: AdjustmentHistoryProps) => {
  // Prefer component.id if component is provided, otherwise use componentId
  const filterComponentId = component?.id || initialComponentId || '';

  const [filters, setFilters] = useState({
    componentId: filterComponentId,
    startDate: null as Date | null,
    endDate: null as Date | null,
    userId: '',
  });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  // Build query params
  const queryParams = {
    componentId: filters.componentId || undefined,
    startDate: filters.startDate
      ? format(filters.startDate, 'yyyy-MM-dd')
      : undefined,
    endDate: filters.endDate ? format(filters.endDate, 'yyyy-MM-dd') : undefined,
    userId: filters.userId || undefined,
    page: page + 1, // API uses 1-based pagination
    limit: pageSize,
  };

  const { data, isLoading } = useAdjustmentHistory(queryParams);

  // DataGrid columns
  const columns: GridColDef<InventoryAdjustment>[] = [
    {
      field: 'performedAt',
      headerName: 'Timestamp',
      width: 180,
      valueFormatter: (params) => {
        return format(new Date(params.value), 'MMM dd, yyyy HH:mm');
      },
    },
    {
      field: 'componentId',
      headerName: 'Component',
      width: 200,
      valueGetter: (params) => {
        const component = components.find((c) => c.id === params.value);
        return component ? `${component.name} (${component.sku})` : params.value;
      },
    },
    {
      field: 'adjustmentType',
      headerName: 'Type',
      width: 140,
      renderCell: (params) => {
        const typeColors: Record<AdjustmentType, 'success' | 'warning' | 'info' | 'error'> = {
          Increment: 'success',
          Decrement: 'warning',
          Recount: 'info',
          Consumption: 'error',
        };
        return (
          <Chip
            label={params.value}
            color={typeColors[params.value as AdjustmentType]}
            size="small"
          />
        );
      },
    },
    {
      field: 'quantityChange',
      headerName: 'Change',
      width: 100,
      align: 'right',
      headerAlign: 'right',
      renderCell: (params) => {
        const value = params.value as number;
        const color = value > 0 ? 'success.main' : value < 0 ? 'error.main' : 'text.primary';
        return (
          <Typography variant="body2" fontWeight="bold" color={color}>
            {value > 0 ? '+' : ''}
            {value}
          </Typography>
        );
      },
    },
    {
      field: 'previousQuantity',
      headerName: 'Previous',
      width: 100,
      align: 'right',
      headerAlign: 'right',
    },
    {
      field: 'newQuantity',
      headerName: 'New',
      width: 100,
      align: 'right',
      headerAlign: 'right',
      renderCell: (params) => (
        <Typography variant="body2" fontWeight="bold">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'reason',
      headerName: 'Reason',
      flex: 1,
      minWidth: 200,
    },
    {
      field: 'performedBy',
      headerName: 'User',
      width: 120,
      // In future, could join user data to show name instead of ID
    },
  ];

  const handleFilterChange = (field: string, value: any) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPage(0); // Reset to first page when filters change
  };

  const handleReset = () => {
    setFilters({
      componentId: filterComponentId,
      startDate: null,
      endDate: null,
      userId: '',
    });
    setPage(0);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xl" fullWidth>
      <DialogTitle>Adjustment History</DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          {/* Filters */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, 1fr)',
                md: 'repeat(4, 1fr)',
              },
              gap: 2,
            }}
          >
            {/* Component Filter */}
            <FormControl fullWidth>
              <InputLabel>Component</InputLabel>
              <Select
                value={filters.componentId}
                onChange={(e) => handleFilterChange('componentId', e.target.value)}
                label="Component"
              >
                <MenuItem value="">
                  <em>All Components</em>
                </MenuItem>
                {components.map((component) => (
                  <MenuItem key={component.id} value={component.id}>
                    {component.name} ({component.sku})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Date Range Filters - TODO: Replace with DatePicker when date-fns compatibility is resolved */}
            <TextField
              label="Start Date"
              type="date"
              fullWidth
              value={filters.startDate ? format(filters.startDate, 'yyyy-MM-dd') : ''}
              onChange={(e) => handleFilterChange('startDate', e.target.value ? new Date(e.target.value) : null)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="End Date"
              type="date"
              fullWidth
              value={filters.endDate ? format(filters.endDate, 'yyyy-MM-dd') : ''}
              onChange={(e) => handleFilterChange('endDate', e.target.value ? new Date(e.target.value) : null)}
              InputLabelProps={{ shrink: true }}
            />

            {/* User Filter */}
            <TextField
              label="User ID"
              value={filters.userId}
              onChange={(e) => handleFilterChange('userId', e.target.value)}
              placeholder="Filter by user..."
              fullWidth
            />
          </Box>

          {/* Reset Filter Button */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button onClick={handleReset} size="small">
              Reset Filters
            </Button>
          </Box>

          {/* Data Grid */}
          <Box sx={{ height: 500, width: '100%' }}>
            <DataGrid
              rows={data?.adjustments || []}
              columns={columns}
              loading={isLoading}
              pagination
              paginationMode="server"
              rowCount={data?.total || 0}
              paginationModel={{ page, pageSize }}
              onPaginationModelChange={(model) => {
                setPage(model.page);
                setPageSize(model.pageSize);
              }}
              pageSizeOptions={[10, 25, 50, 100]}
              disableRowSelectionOnClick
              getRowId={(row) => row.id}
              sx={{
                '& .MuiDataGrid-cell': {
                  fontSize: '0.875rem',
                },
              }}
            />
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};
