/**
 * Completed Inventory Table Component
 * Story 4.5.2: Dashboard & Production Page Enhancements
 * Displays completed straps with sorting, filtering, and search
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Button,
  Alert,
  Stack,
  IconButton,
  Tooltip,
  Chip,
} from '@mui/material';
import { DataGrid, GridColDef, GridPaginationModel, GridRenderCellParams } from '@mui/x-data-grid';
import RefreshIcon from '@mui/icons-material/Refresh';
import DeleteIcon from '@mui/icons-material/Delete';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import AssessmentIcon from '@mui/icons-material/Assessment';
import InventoryIcon from '@mui/icons-material/Inventory';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { productionService } from '@/services/api/productionService';
import { useProductionUpdates } from '@/hooks/useProductionUpdates';
import { useAuthStore } from '@/stores/authStore';
import strapService from '@/services/api/strapService';
import ScrapStrapDialog, { ScrapFormData } from '@/components/strap/ScrapStrapDialog';
import SignOutDialog from '@/components/strap/SignOutDialog';
import CompletionMetricsDialog from '@/components/kanban/CompletionMetricsDialog';
import { StrapComponentPopup } from '@/components/kanban/StrapComponentPopup';
import { useProductLines } from '@/hooks/useProductLines';
import type { CompletedInventoryItem, CompletionMetrics } from '@strap-tracker/shared/types';

/**
 * Story 4.5.2 - Phase 2: AC #1, #2, #3, #9
 */
export const CompletedInventoryTable = () => {
  // State
  const [items, setItems] = useState<CompletedInventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 25,
  });

  // Filters
  const [productType, setProductType] = useState<string>('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sizeFilter, setSizeFilter] = useState<string>('');

  // Scrap dialog state
  const [scrapDialogOpen, setScrapDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<CompletedInventoryItem | null>(null);

  // Sign-out dialog state (Story 5.7)
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Metrics dialog state
  const [metricsDialogOpen, setMetricsDialogOpen] = useState(false);
  const [selectedMetrics, setSelectedMetrics] = useState<CompletionMetrics | null>(null);
  const [selectedMetricsUid, setSelectedMetricsUid] = useState<string>('');

  // Component popup state
  const [componentPopupAnchorEl, setComponentPopupAnchorEl] = useState<HTMLElement | null>(null);
  const [componentPopupStrapUid, setComponentPopupStrapUid] = useState<string>('');

  // Get user for permission check
  const user = useAuthStore((state) => state.user);
  const canScrap = user?.role === 'Engineer' || user?.role === 'Admin';

  // Fetch available product lines dynamically
  const { data: productLinesData } = useProductLines({ isActive: true });
  const productLines = productLinesData?.data || [];

  // Extract unique sizes from product lines dynamically
  const availableSizes = Array.from(
    new Set(
      productLines
        .flatMap((pl) => pl.availableSizes || [])
        .filter((size): size is string => typeof size === 'string' && size.length > 0)
    )
  ).sort((a, b) => {
    // Sort sizes in logical order: XS, S, M, L, XL, then alphabetical for others
    const sizeOrder = ['XS', 'S', 'M', 'L', 'XL'];
    const aIndex = sizeOrder.indexOf(a);
    const bIndex = sizeOrder.indexOf(b);
    if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
    if (aIndex !== -1) return -1;
    if (bIndex !== -1) return 1;
    return a.localeCompare(b);
  });

  // Fetch completed inventory
  const fetchInventory = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await productionService.getCompletedInventory({
        productType: productType || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        searchQuery: searchQuery || undefined,
        size: sizeFilter || undefined,
        page: paginationModel.page + 1, // API uses 1-based indexing
        limit: paginationModel.pageSize,
      });

      setItems(response.items);
      setTotal(response.total);
    } catch (err: any) {
      console.error('Error fetching completed inventory:', err);
      setError(
        err.response?.data?.error?.message ||
        'Failed to fetch completed inventory'
      );
    } finally {
      setLoading(false);
    }
  }, [productType, startDate, endDate, searchQuery, sizeFilter, paginationModel]);

  // Fetch on mount and when filters/pagination change
  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  // Real-time updates (AC #6) - Story 4.5.2 Phase 4
  useProductionUpdates({
    enabled: true,
    onStrapCompleted: fetchInventory, // Refresh when a strap is completed
  });

  // Column definitions (AC #2)
  const columns: GridColDef<CompletedInventoryItem>[] = [
    {
      field: 'uid',
      headerName: 'UID',
      width: 180,
      sortable: true,
    },
    {
      field: 'productType',
      headerName: 'Product Type',
      width: 150,
      sortable: true,
    },
    {
      field: 'workflowName',
      headerName: 'Workflow',
      width: 200,
      sortable: true,
    },
    {
      field: 'workflowVersion',
      headerName: 'Version',
      width: 80,
      sortable: true,
      valueFormatter: (params) => {
        return params.value ? `v${params.value}` : 'N/A';
      },
    },
    {
      field: 'completedAt',
      headerName: 'Completion Date',
      width: 180,
      sortable: true,
      valueFormatter: (params) => {
        const value = params.value;
        if (!value) return 'N/A';
        return new Date(value).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      },
    },
    {
      field: 'size',
      headerName: 'Size',
      width: 100,
      sortable: true,
      valueGetter: (params) => {
        // Access the value directly from the row
        const size = params.row.size as string | Record<string, any> | null | undefined;

        // If size is a string, return it
        if (typeof size === 'string') {
          return size;
        }

        // If size is an object, try to extract a meaningful value
        if (typeof size === 'object' && size !== null) {
          // Try common properties
          if ('value' in size) return (size as any).value;
          if ('size' in size) return (size as any).size;
          if ('name' in size) return (size as any).name;
          // Return N/A for unexpected objects
          return 'N/A';
        }

        // Return empty string for null/undefined
        return size || '';
      },
      valueFormatter: (params) => {
        // Now params.value will be the string from valueGetter
        return params.value || 'N/A';
      },
    },
    {
      field: 'pcbSerialNumbers',
      headerName: 'PCB(s)',
      width: 150,
      sortable: false,
      valueGetter: (params) => {
        const pcbs = params.row.pcbSerialNumbers;
        if (!pcbs || pcbs.length === 0) return '';
        return pcbs.join(', ');
      },
      valueFormatter: (params) => {
        return params.value || 'None';
      },
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 200,
      sortable: false,
      renderCell: (params: GridRenderCellParams<CompletedInventoryItem>) => {
        const item = params.row;
        // Priority: Signed Out > Allocated > Available
        if (item.isSignedOut && item.signedOutBy) {
          return (
            <Tooltip title={`Checked out by ${item.signedOutBy}${item.signOutReason ? `: ${item.signOutReason}` : ''}`}>
              <Chip
                label={`Out: ${item.signedOutBy}`}
                size="small"
                color="warning"
                variant="filled"
                sx={{ maxWidth: '100%' }}
              />
            </Tooltip>
          );
        }
        if (item.isAllocated) {
          const tooltipText = item.allocatedToCustomer
            ? `Allocated to ${item.allocatedToCustomer} (${item.allocatedToOrder})`
            : `Allocated to order ${item.allocatedToOrder}`;
          return (
            <Tooltip title={tooltipText}>
              <Chip
                label={item.allocatedToCustomer ? `${item.allocatedToCustomer}` : `Order: ${item.allocatedToOrder}`}
                size="small"
                color="info"
                variant="filled"
                sx={{ maxWidth: '100%' }}
              />
            </Tooltip>
          );
        }
        return (
          <Chip
            label="Available"
            size="small"
            color="success"
            variant="outlined"
          />
        );
      },
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 150,
      sortable: false,
      renderCell: (params: GridRenderCellParams<CompletedInventoryItem>) => {
        const item = params.row;
        const canSignOut = canScrap && !item.isSignedOut;

        return (
          <Stack direction="row" spacing={0.5}>
            {/* Components button */}
            <Tooltip title="View Components">
              <IconButton
                size="small"
                onClick={(e) => handleComponentsClick(e, item.uid)}
                color="primary"
              >
                <InventoryIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            {/* Metrics button */}
            {item.completionMetrics && (
              <Tooltip title="View Metrics">
                <IconButton
                  size="small"
                  onClick={() => handleViewMetrics(item)}
                  color="info"
                >
                  <AssessmentIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}

            {/* Sign-out button (Story 5.7) */}
            {canSignOut && (
              <Tooltip title="Sign Out for Testing">
                <IconButton
                  size="small"
                  onClick={() => handleSignOutClick(item)}
                  color="secondary"
                >
                  <ExitToAppIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}

            {/* Scrap button */}
            {canScrap && (
              <Tooltip title="Mark as scrapped">
                <IconButton
                  size="small"
                  onClick={() => handleScrapClick(item)}
                  color="error"
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        );
      },
    },
  ];

  // Clear filters
  const handleClearFilters = () => {
    setProductType('');
    setStartDate(null);
    setEndDate(null);
    setSearchQuery('');
    setSizeFilter('');
  };

  // Handle scrap action
  const handleScrapClick = (item: CompletedInventoryItem) => {
    setSelectedItem(item);
    setScrapDialogOpen(true);
  };

  const handleScrapSubmit = async (data: ScrapFormData) => {
    if (!selectedItem) return;

    try {
      await strapService.scrap(selectedItem.uid, {
        reason: data.reason,
        salvagePCB: data.salvagePCB,
        salvageComponents: data.salvageComponents,
        notes: data.notes,
      });

      // Refresh inventory after successful scrap
      await fetchInventory();

      // Close dialog
      setScrapDialogOpen(false);
      setSelectedItem(null);
    } catch (err: any) {
      console.error('Failed to scrap item:', err);
      setError(
        err.response?.data?.error?.message ||
        'Failed to scrap item'
      );
    }
  };

  // Handle sign-out action (Story 5.7)
  const handleSignOutClick = (item: CompletedInventoryItem) => {
    setSelectedItem(item);
    setSignOutDialogOpen(true);
  };

  const handleSignOutSubmit = async (reason: string, expectedReturnDate?: string) => {
    if (!selectedItem) return;

    setIsSigningOut(true);
    try {
      await strapService.signOutStrap(selectedItem.uid, { reason, expectedReturnDate });
      await fetchInventory();
      setSignOutDialogOpen(false);
      setSelectedItem(null);
    } catch (err: any) {
      console.error('Failed to sign out item:', err);
      setError(
        err.response?.data?.error?.message ||
        'Failed to sign out strap'
      );
    } finally {
      setIsSigningOut(false);
    }
  };

  // Handle metrics view
  const handleViewMetrics = (item: CompletedInventoryItem) => {
    if (item.completionMetrics) {
      setSelectedMetrics(item.completionMetrics);
      setSelectedMetricsUid(item.uid);
      setMetricsDialogOpen(true);
    }
  };

  // Handle component popup
  const handleComponentsClick = (event: React.MouseEvent<HTMLElement>, uid: string) => {
    setComponentPopupAnchorEl(event.currentTarget);
    setComponentPopupStrapUid(uid);
  };

  const handleComponentPopupClose = () => {
    setComponentPopupAnchorEl(null);
    setComponentPopupStrapUid('');
  };

  return (
    <Box sx={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Filters (AC #3) */}
      <Stack spacing={2} sx={{ mb: 3, flexShrink: 0 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap">
          {/* Search */}
          <TextField
            label="Search UID"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Enter strap UID..."
            sx={{ minWidth: 250 }}
            size="small"
          />

          {/* Product Type Filter */}
          <FormControl sx={{ minWidth: 200 }} size="small">
            <InputLabel>Product Type</InputLabel>
            <Select
              value={productType}
              label="Product Type"
              onChange={(e) => setProductType(e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              {productLines.map((pl) => (
                <MenuItem key={pl.id} value={pl.name}>{pl.name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* Size Filter */}
          <FormControl sx={{ minWidth: 120 }} size="small">
            <InputLabel>Size</InputLabel>
            <Select
              value={sizeFilter}
              label="Size"
              onChange={(e) => setSizeFilter(e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              {availableSizes.map((size) => (
                <MenuItem key={size} value={size}>{size}</MenuItem>
              ))}
              <MenuItem value="N/A">N/A</MenuItem>
            </Select>
          </FormControl>

          {/* Date Range Filters */}
          <LocalizationProvider dateAdapter={AdapterDateFns}>
            <DatePicker
              label="Start Date"
              value={startDate}
              onChange={(newValue) => setStartDate(newValue)}
              slotProps={{ textField: { size: 'small', sx: { minWidth: 180 } } }}
            />
            <DatePicker
              label="End Date"
              value={endDate}
              onChange={(newValue) => setEndDate(newValue)}
              slotProps={{ textField: { size: 'small', sx: { minWidth: 180 } } }}
            />
          </LocalizationProvider>

          {/* Action Buttons */}
          <Button
            variant="outlined"
            onClick={handleClearFilters}
            size="small"
          >
            Clear Filters
          </Button>
          <Button
            variant="contained"
            startIcon={<RefreshIcon />}
            onClick={fetchInventory}
            size="small"
          >
            Refresh
          </Button>
        </Stack>
      </Stack>

      {/* Error Display */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Data Grid (AC #1, #2, #3, #9) */}
      <Box sx={{ flex: 1, width: '100%', minHeight: 0 }}>
        <DataGrid
          rows={items}
          columns={columns}
          getRowId={(row) => row.uid}
          loading={loading}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          pageSizeOptions={[10, 25, 50, 100]}
          paginationMode="server"
          rowCount={total}
          disableRowSelectionOnClick
          sx={{
            height: '100%',
            '& .MuiDataGrid-cell': {
              borderBottom: '1px solid rgba(224, 224, 224, 1)',
            },
            '& .MuiDataGrid-columnHeaders': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
              borderBottom: '2px solid rgba(224, 224, 224, 1)',
            },
          }}
        />
      </Box>

      {/* Scrap Dialog */}
      {selectedItem && (
        <ScrapStrapDialog
          open={scrapDialogOpen}
          onClose={() => {
            setScrapDialogOpen(false);
            setSelectedItem(null);
          }}
          onSubmit={handleScrapSubmit}
          strapUid={selectedItem.uid}
          pcbSerialNumber={selectedItem.pcbSerialNumbers?.[0]}
          components={
            selectedItem.components?.map((component: any) => ({
              component: {
                id: component.componentId || component.id,
                name: component.name || `Component ${component.componentId || component.id}`,
                category: component.category || 'Other',
                sku: component.sku || component.componentId || component.id,
                unitOfMeasure: component.unitOfMeasure || 'unit',
                currentStock: component.currentStock || 0,
                reorderThreshold: component.reorderThreshold || 0,
                isActive: component.isActive !== undefined ? component.isActive : true,
                createdAt: component.createdAt || new Date(),
                updatedAt: component.updatedAt || new Date(),
                description: component.description,
                metadata: component.metadata,
              },
              quantity: component.quantity || 1,
            })) || []
          }
        />
      )}

      {/* Sign-Out Dialog (Story 5.7) */}
      <SignOutDialog
        open={signOutDialogOpen}
        onClose={() => {
          setSignOutDialogOpen(false);
          setSelectedItem(null);
        }}
        onSubmit={handleSignOutSubmit}
        strapUid={selectedItem?.uid}
        isLoading={isSigningOut}
      />

      {/* Completion Metrics Dialog */}
      {selectedMetrics && (
        <CompletionMetricsDialog
          metrics={selectedMetrics}
          strapUid={selectedMetricsUid}
          open={metricsDialogOpen}
          onClose={() => {
            setMetricsDialogOpen(false);
            setSelectedMetrics(null);
            setSelectedMetricsUid('');
          }}
        />
      )}

      {/* Component Popup */}
      <StrapComponentPopup
        strapUid={componentPopupStrapUid}
        anchorEl={componentPopupAnchorEl}
        open={Boolean(componentPopupAnchorEl)}
        onClose={handleComponentPopupClose}
      />
    </Box>
  );
};
