/**
 * Finished Inventory Page
 * Story 4.5: Strap Completion and Inventory Entry
 * AC #3: Finished straps recorded in finished inventory
 * AC #5: Finished straps marked as available for order allocation
 */

import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Stack,
  Chip,
  Alert,
  Paper,
  Card,
  CardContent,
  Grid,
  FormControlLabel,
  Checkbox,
  IconButton,
  Tooltip,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import {
  CheckCircle as AvailableIcon,
  Warning as QuarantineIcon,
  Assessment as MetricsIcon,
  ShoppingCart as AllocateIcon,
  FileDownload as ExportIcon,
  Refresh as RefreshIcon,
  ExitToApp as SignOutIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import strapService from '@/services/api/strapService';
import { FinishedStrap } from '@strap-tracker/shared/types';
import CompletionMetricsDialog from '@/components/kanban/CompletionMetricsDialog';
import SignOutDialog from '@/components/strap/SignOutDialog';
import { useProductLines } from '@/hooks/useProductLines';

/**
 * Finished Inventory View Component
 * Displays completed straps with filtering and availability tracking
 */
export const FinishedInventory = () => {
  const [straps, setStraps] = useState<FinishedStrap[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [productLine, setProductLine] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);

  // Dialogs
  const [selectedStrap, setSelectedStrap] = useState<FinishedStrap | null>(null);
  const [showMetricsDialog, setShowMetricsDialog] = useState(false);
  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Fetch available product lines dynamically
  const { data: productLinesData } = useProductLines({ isActive: true });
  const productLines = productLinesData?.data || [];

  // Load finished inventory
  const loadInventory = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const filters: any = {
        page: page + 1,
        limit: pageSize,
      };

      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;
      if (productLine) filters.productLine = productLine;
      if (availableOnly) filters.availableForOrders = true;

      const response = await strapService.getFinishedInventory(filters);
      setStraps(response.items);
      setTotal(response.total);
    } catch (err: any) {
      setError(err.message || 'Failed to load finished inventory');
      console.error('Failed to load finished inventory:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Load on mount and when filters change
  useEffect(() => {
    loadInventory();
  }, [page, pageSize, startDate, endDate, productLine, availableOnly]);

  // Handle view metrics
  const handleViewMetrics = (strap: FinishedStrap) => {
    setSelectedStrap(strap);
    setShowMetricsDialog(true);
  };

  // Handle allocate to order
  const handleAllocateToOrder = (strap: FinishedStrap) => {
    // TODO: Implement order allocation flow
    console.log('Allocate to order:', strap.strapUid);
  };

  // Handle sign-out
  const handleSignOutClick = (strap: FinishedStrap) => {
    setSelectedStrap(strap);
    setShowSignOutDialog(true);
  };

  const handleSignOutSubmit = async (reason: string, expectedReturnDate?: string) => {
    if (!selectedStrap) return;

    setIsSigningOut(true);
    try {
      await strapService.signOutStrap(selectedStrap.strapUid, { reason, expectedReturnDate });
      setShowSignOutDialog(false);
      setSelectedStrap(null);
      await loadInventory(); // Refresh the list
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to sign out strap');
    } finally {
      setIsSigningOut(false);
    }
  };

  // Handle export
  const handleExport = () => {
    const csvContent = [
      ['Strap UID', 'Product Type', 'Completed At', 'Duration (ms)', 'Available', 'Quarantine Reason'],
      ...straps.map(strap => [
        strap.strapUid,
        strap.strap?.workflowSnapshot?.name || 'N/A',
        format(new Date(strap.completedAt), 'yyyy-MM-dd HH:mm:ss'),
        strap.completionMetrics?.totalDurationMs.toString() || 'N/A',
        strap.isAvailableForOrders ? 'Yes' : 'No',
        strap.quarantineReason || '',
      ]),
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `finished-inventory-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  // Format duration for display
  const formatDuration = (ms: number): string => {
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m`;
    } else {
      return '<1m';
    }
  };

  // DataGrid columns
  const columns: GridColDef[] = [
    {
      field: 'strapUid',
      headerName: 'Strap UID',
      width: 200,
      renderCell: (params: GridRenderCellParams<FinishedStrap>) => (
        <Typography variant="body2" fontFamily="monospace">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'productType',
      headerName: 'Product Type',
      width: 150,
      valueGetter: (params: any) => params.row.strap?.workflowSnapshot?.name || 'N/A',
    },
    {
      field: 'completedAt',
      headerName: 'Completed At',
      width: 180,
      renderCell: (params: GridRenderCellParams<FinishedStrap>) => (
        <Typography variant="body2">
          {format(new Date(params.value), 'MMM dd, yyyy HH:mm')}
        </Typography>
      ),
    },
    {
      field: 'duration',
      headerName: 'Duration',
      width: 120,
      valueGetter: (params: any) => params.row.completionMetrics?.totalDurationMs,
      renderCell: (params: GridRenderCellParams<FinishedStrap>) => (
        <Typography variant="body2">
          {params.value ? formatDuration(params.value) : 'N/A'}
        </Typography>
      ),
    },
    {
      field: 'qualityVerifiedBy',
      headerName: 'Verified By',
      width: 150,
      renderCell: (params: GridRenderCellParams<FinishedStrap>) => (
        <Typography variant="body2">
          {params.value || 'N/A'}
        </Typography>
      ),
    },
    {
      field: 'isAvailableForOrders',
      headerName: 'Status',
      width: 150,
      renderCell: (params: GridRenderCellParams<FinishedStrap>) => {
        const strap = params.row;

        if (strap.quarantineReason) {
          return (
            <Tooltip title={`Quarantined: ${strap.quarantineReason}`}>
              <Chip
                icon={<QuarantineIcon />}
                label="Quarantined"
                color="error"
                size="small"
              />
            </Tooltip>
          );
        }

        if (strap.isSignedOut) {
          return (
            <Tooltip title={`Signed out: ${strap.signOutReason || 'No reason provided'}`}>
              <Chip
                icon={<SignOutIcon />}
                label="Signed Out"
                color="secondary"
                size="small"
              />
            </Tooltip>
          );
        }

        if (strap.isAvailableForOrders) {
          return (
            <Chip
              icon={<AvailableIcon />}
              label="Available"
              color="success"
              size="small"
            />
          );
        }

        return (
          <Chip
            label="Allocated"
            color="warning"
            size="small"
          />
        );
      },
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 180,
      sortable: false,
      renderCell: (params: GridRenderCellParams<FinishedStrap>) => {
        const strap = params.row;
        const canSignOut = strap.isAvailableForOrders && !strap.quarantineReason && !strap.isSignedOut;

        return (
          <Stack direction="row" spacing={0.5}>
            {strap.completionMetrics && (
              <Tooltip title="View Metrics">
                <IconButton
                  size="small"
                  onClick={() => handleViewMetrics(strap)}
                  aria-label="View completion metrics"
                >
                  <MetricsIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}

            {canSignOut && (
              <Tooltip title="Sign Out for Testing">
                <IconButton
                  size="small"
                  onClick={() => handleSignOutClick(strap)}
                  aria-label="Sign out strap"
                  color="secondary"
                >
                  <SignOutIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}

            {strap.isAvailableForOrders && !strap.quarantineReason && !strap.isSignedOut && (
              <Tooltip title="Allocate to Order">
                <IconButton
                  size="small"
                  onClick={() => handleAllocateToOrder(strap)}
                  aria-label="Allocate to order"
                >
                  <AllocateIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        );
      },
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Paper sx={{ p: 3 }}>
        {/* Header */}
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h4" component="h1">
            Finished Inventory
          </Typography>

          <Stack direction="row" spacing={1}>
            <Tooltip title="Refresh">
              <IconButton onClick={loadInventory} disabled={isLoading} aria-label="Refresh inventory">
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            <Button
              variant="outlined"
              startIcon={<ExportIcon />}
              onClick={handleExport}
              disabled={straps.length === 0}
            >
              Export CSV
            </Button>
          </Stack>
        </Box>

        {/* Summary Cards */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={4}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  Total Completed
                </Typography>
                <Typography variant="h4">
                  {total}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Card variant="outlined" sx={{ borderColor: 'success.main' }}>
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  Available for Orders
                </Typography>
                <Typography variant="h4" color="success.main">
                  {straps.filter(s => s.isAvailableForOrders && !s.quarantineReason).length}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Card variant="outlined" sx={{ borderColor: 'error.main' }}>
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  Quarantined
                </Typography>
                <Typography variant="h4" color="error.main">
                  {straps.filter(s => s.quarantineReason).length}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Filters */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Filters
          </Typography>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                label="Start Date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <TextField
                label="End Date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth>
                <InputLabel>Product Line</InputLabel>
                <Select
                  value={productLine}
                  onChange={(e) => setProductLine(e.target.value)}
                  label="Product Line"
                >
                  <MenuItem value="">All</MenuItem>
                  {productLines.map((pl) => (
                    <MenuItem key={pl.id} value={pl.name}>{pl.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={availableOnly}
                    onChange={(e) => setAvailableOnly(e.target.checked)}
                  />
                }
                label="Available for Orders Only"
              />
            </Grid>
          </Grid>
        </Box>

        {/* Error Alert */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Data Grid */}
        <Box sx={{ height: 600, width: '100%' }}>
          <DataGrid
            rows={straps}
            columns={columns}
            getRowId={(row) => row.strapUid}
            rowCount={total}
            loading={isLoading}
            pageSizeOptions={[10, 25, 50, 100]}
            paginationModel={{ page, pageSize }}
            paginationMode="server"
            onPaginationModelChange={(model) => {
              setPage(model.page);
              setPageSize(model.pageSize);
            }}
            disableRowSelectionOnClick
            sx={{
              '& .MuiDataGrid-row:hover': {
                backgroundColor: 'action.hover',
              },
            }}
          />
        </Box>
      </Paper>

      {/* Completion Metrics Dialog */}
      {selectedStrap && selectedStrap.completionMetrics && (
        <CompletionMetricsDialog
          metrics={selectedStrap.completionMetrics}
          strapUid={selectedStrap.strapUid}
          open={showMetricsDialog}
          onClose={() => {
            setShowMetricsDialog(false);
            setSelectedStrap(null);
          }}
        />
      )}

      {/* Sign-Out Dialog */}
      <SignOutDialog
        open={showSignOutDialog}
        onClose={() => {
          setShowSignOutDialog(false);
          setSelectedStrap(null);
        }}
        onSubmit={handleSignOutSubmit}
        strapUid={selectedStrap?.strapUid}
        isLoading={isSigningOut}
      />
    </Box>
  );
};

export default FinishedInventory;
