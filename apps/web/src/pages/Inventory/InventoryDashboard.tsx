import { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Stack,
  Chip,
  Alert,
  CircularProgress,
  IconButton,
  Tooltip,
  FormControlLabel,
  Switch,
  Paper,
  Grid,
  Card,
  CardContent,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import AddCircleIcon from '@mui/icons-material/AddCircle';
import RemoveCircleIcon from '@mui/icons-material/RemoveCircle';
import HistoryIcon from '@mui/icons-material/History';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import FileUploadIcon from '@mui/icons-material/FileUpload';
import WarningIcon from '@mui/icons-material/Warning';
import { useInventoryLevels, useLowStockComponents } from '@/hooks/useInventory';
import { useInventoryStore } from '@/stores/inventoryStore';
import { ComponentCategory } from '@shared/types';
import type { Component } from '@shared/types';
import { AdjustmentDialog } from '@/components/inventory/AdjustmentDialog';
import { AdjustmentHistory } from '@/components/inventory/AdjustmentHistory';
import { BulkAdjustmentDialog } from '@/components/inventory/BulkAdjustmentDialog';
import { SnapshotDialog } from '@/components/inventory/SnapshotDialog';

/**
 * Inventory Dashboard Page
 * Story 2.3: Inventory Tracking and Adjustments
 */
export const InventoryDashboard = () => {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [category, setCategory] = useState<string>('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [selectedComponent, setSelectedComponent] = useState<Component | null>(null);
  const [showAdjustmentDialog, setShowAdjustmentDialog] = useState(false);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [showSnapshotDialog, setShowSnapshotDialog] = useState(false);

  // Fetch inventory levels with filters
  const { data: inventoryLevels, isLoading, error, refetch } = useInventoryLevels({
    category: category as ComponentCategory | undefined,
    lowStock: showLowStockOnly,
  });

  // Fetch low stock summary
  const { data: lowStockComponents } = useLowStockComponents();

  const handleCategoryChange = (event: any) => {
    setCategory(event.target.value);
    setPage(0);
  };

  const handleAdjustClick = (component: Component) => {
    setSelectedComponent(component);
    setShowAdjustmentDialog(true);
  };

  const handleHistoryClick = (component: Component) => {
    setSelectedComponent(component);
    setShowHistoryDialog(true);
  };

  const handleAdjustmentSuccess = () => {
    setShowAdjustmentDialog(false);
    setSelectedComponent(null);
    refetch();
  };

  const handleBulkAdjust = () => {
    setShowBulkDialog(true);
  };

  const handleBulkSuccess = () => {
    setShowBulkDialog(false);
    refetch();
  };

  const handleCreateSnapshot = () => {
    setShowSnapshotDialog(true);
  };

  const handleSnapshotSuccess = () => {
    setShowSnapshotDialog(false);
  };

  // Define DataGrid columns
  const columns: GridColDef[] = [
    {
      field: 'sku',
      headerName: 'SKU',
      width: 130,
      renderCell: (params: GridRenderCellParams<Component>) => (
        <Typography variant="body2" fontWeight="medium">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'name',
      headerName: 'Component Name',
      width: 250,
      flex: 1,
    },
    {
      field: 'category',
      headerName: 'Category',
      width: 120,
      renderCell: (params: GridRenderCellParams<Component>) => (
        <Chip
          label={params.value}
          size="small"
          color={
            params.value === 'Enclosure'
              ? 'primary'
              : params.value === 'PCB'
              ? 'secondary'
              : params.value === 'Fiber'
              ? 'success'
              : 'default'
          }
        />
      ),
    },
    {
      field: 'currentStock',
      headerName: 'Current Stock',
      width: 130,
      type: 'number',
      renderCell: (params: GridRenderCellParams<Component>) => {
        const component = params.row;
        const isLowStock = component.currentStock <= component.reorderThreshold;
        const isCritical = component.currentStock <= component.reorderThreshold * 0.5;

        return (
          <Box display="flex" alignItems="center" gap={1}>
            {(isLowStock || isCritical) && (
              <WarningIcon
                fontSize="small"
                color={isCritical ? 'error' : 'warning'}
              />
            )}
            <Typography
              variant="body2"
              color={isCritical ? 'error' : isLowStock ? 'warning.main' : 'text.primary'}
              fontWeight={isLowStock ? 'bold' : 'normal'}
            >
              {params.value}
            </Typography>
          </Box>
        );
      },
    },
    {
      field: 'unitOfMeasure',
      headerName: 'Unit',
      width: 80,
    },
    {
      field: 'reorderThreshold',
      headerName: 'Reorder At',
      width: 110,
      type: 'number',
    },
    {
      field: 'stockStatus',
      headerName: 'Status',
      width: 120,
      renderCell: (params: GridRenderCellParams<Component>) => {
        const component = params.row;
        const variance = component.currentStock - component.reorderThreshold;
        const isCritical = component.currentStock <= component.reorderThreshold * 0.5;
        const isLow = component.currentStock <= component.reorderThreshold;

        return (
          <Chip
            label={
              isCritical
                ? 'Critical'
                : isLow
                ? 'Low Stock'
                : variance > component.reorderThreshold
                ? 'Healthy'
                : 'Normal'
            }
            size="small"
            color={
              isCritical ? 'error' : isLow ? 'warning' : variance > component.reorderThreshold ? 'success' : 'default'
            }
          />
        );
      },
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 150,
      sortable: false,
      renderCell: (params: GridRenderCellParams<Component>) => (
        <Box>
          <Tooltip title="Adjust Inventory">
            <IconButton
              size="small"
              onClick={() => handleAdjustClick(params.row)}
              color="primary"
            >
              <AddCircleIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="View History">
            <IconButton
              size="small"
              onClick={() => handleHistoryClick(params.row)}
              color="info"
            >
              <HistoryIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  if (error) {
    return (
      <Box p={3}>
        <Alert severity="error">
          Failed to load inventory levels. Please try again later.
        </Alert>
      </Box>
    );
  }

  // Calculate inventory summary stats
  const totalComponents = inventoryLevels?.length || 0;
  const lowStockCount = lowStockComponents?.length || 0;
  const totalValue = inventoryLevels?.reduce(
    (sum, comp) => sum + (comp.currentStock || 0),
    0
  ) || 0;

  return (
    <Box p={3}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Inventory Dashboard</Typography>
        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            startIcon={<FileUploadIcon />}
            onClick={handleBulkAdjust}
          >
            Bulk Adjust
          </Button>
          <Button
            variant="outlined"
            startIcon={<CameraAltIcon />}
            onClick={handleCreateSnapshot}
          >
            Create Snapshot
          </Button>
        </Stack>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom variant="body2">
                Total Components
              </Typography>
              <Typography variant="h4">{totalComponents}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom variant="body2">
                Low Stock Items
              </Typography>
              <Box display="flex" alignItems="center" gap={1}>
                <Typography variant="h4" color={lowStockCount > 0 ? 'warning.main' : 'text.primary'}>
                  {lowStockCount}
                </Typography>
                {lowStockCount > 0 && <WarningIcon color="warning" />}
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom variant="body2">
                Total Units in Stock
              </Typography>
              <Typography variant="h4">{totalValue.toLocaleString()}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filters */}
      <Stack direction="row" spacing={2} mb={3} alignItems="center">
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Category</InputLabel>
          <Select value={category} onChange={handleCategoryChange} label="Category">
            <MenuItem value="">All Categories</MenuItem>
            <MenuItem value={ComponentCategory.Enclosure}>Enclosure</MenuItem>
            <MenuItem value={ComponentCategory.PCB}>PCB</MenuItem>
            <MenuItem value={ComponentCategory.Fiber}>Fiber</MenuItem>
            <MenuItem value={ComponentCategory.Material}>Material</MenuItem>
            <MenuItem value={ComponentCategory.Other}>Other</MenuItem>
          </Select>
        </FormControl>
        <FormControlLabel
          control={
            <Switch
              checked={showLowStockOnly}
              onChange={(e) => {
                setShowLowStockOnly(e.target.checked);
                setPage(0);
              }}
            />
          }
          label="Show Low Stock Only"
        />
      </Stack>

      {/* Data Grid */}
      <Box sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={inventoryLevels || []}
          columns={columns}
          paginationMode="client"
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          rowsPerPageOptions={[10, 25, 50, 100]}
          loading={isLoading}
          disableSelectionOnClick
          sx={{
            '& .MuiDataGrid-row:hover': {
              cursor: 'pointer',
            },
          }}
        />
      </Box>

      {/* Dialogs */}
      {selectedComponent && (
        <>
          <AdjustmentDialog
            open={showAdjustmentDialog}
            component={selectedComponent}
            onClose={() => {
              setShowAdjustmentDialog(false);
              setSelectedComponent(null);
            }}
            onSuccess={handleAdjustmentSuccess}
          />
          <AdjustmentHistory
            open={showHistoryDialog}
            component={selectedComponent}
            components={inventoryLevels || []}
            onClose={() => {
              setShowHistoryDialog(false);
              setSelectedComponent(null);
            }}
          />
        </>
      )}

      <BulkAdjustmentDialog
        open={showBulkDialog}
        components={inventoryLevels || []}
        onClose={() => setShowBulkDialog(false)}
        onSuccess={handleBulkSuccess}
      />

      <SnapshotDialog
        open={showSnapshotDialog}
        onClose={() => setShowSnapshotDialog(false)}
        onSuccess={handleSnapshotSuccess}
      />
    </Box>
  );
};
