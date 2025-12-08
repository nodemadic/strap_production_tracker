import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  IconButton,
  Tooltip,
  FormControlLabel,
  Switch,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import FileUploadIcon from '@mui/icons-material/FileUpload';
import AddCircleIcon from '@mui/icons-material/AddCircle';
import HistoryIcon from '@mui/icons-material/History';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useComponents, useDeleteComponent } from '@/hooks/useComponents';
import { BulkImportDialog } from '@/components/BulkImportDialog';
import { BulkAdjustmentDialog } from '@/components/inventory/BulkAdjustmentDialog';
import { AdjustmentDialog } from '@/components/inventory/AdjustmentDialog';
import { AdjustmentHistory } from '@/components/inventory/AdjustmentHistory';
import { ComponentCategory } from '@shared/types';
import type { Component } from '@shared/types';

/**
 * Component List Page with DataGrid
 * Story 2.1: Component Type Management
 */
export const ComponentListPage = () => {
  const navigate = useNavigate();
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 25,
  });
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('');
  const [showInactive, setShowInactive] = useState(false);
  const [showLowStock, setShowLowStock] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showBulkAdjust, setShowBulkAdjust] = useState(false);
  const [showAdjustment, setShowAdjustment] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedComponent, setSelectedComponent] = useState<Component | null>(null);

  // Fetch components with current filters
  const { data, isLoading, error, refetch } = useComponents({
    page: paginationModel.page + 1, // MUI DataGrid uses 0-based, API uses 1-based
    limit: paginationModel.pageSize,
    search: search || undefined,
    category: category as ComponentCategory | undefined,
    includeInactive: showInactive,
    lowStock: showLowStock,
  });

  const deleteComponentMutation = useDeleteComponent();

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(event.target.value);
    setPaginationModel({ ...paginationModel, page: 0 }); // Reset to first page on search
  };

  const handleCategoryChange = (event: any) => {
    setCategory(event.target.value);
    setPaginationModel({ ...paginationModel, page: 0 });
  };

  const handleCreateNew = () => {
    navigate('/components/new');
  };

  const handleEdit = (id: string) => {
    navigate(`/components/${id}/edit`);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this component? This will mark it as inactive.')) {
      try {
        await deleteComponentMutation.mutateAsync(id);
        refetch();
      } catch (err) {
        console.error('Failed to delete component:', err);
      }
    }
  };

  const handleBulkImport = () => {
    setShowBulkImport(true);
  };

  const handleBulkAdjust = () => {
    setShowBulkAdjust(true);
  };

  const handleAdjust = (component: Component) => {
    setSelectedComponent(component);
    setShowAdjustment(true);
  };

  const handleViewHistory = (component: Component) => {
    setSelectedComponent(component);
    setShowHistory(true);
  };

  const handleAdjustmentSuccess = () => {
    setShowAdjustment(false);
    setSelectedComponent(null);
    refetch();
  };

  const handleBulkAdjustSuccess = () => {
    setShowBulkAdjust(false);
    refetch();
  };

  // Define DataGrid columns
  const columns: GridColDef[] = [
    {
      field: 'sku',
      headerName: 'SKU',
      width: 150,
      renderCell: (params: GridRenderCellParams<Component>) => (
        <Typography variant="body2" fontWeight="medium">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'name',
      headerName: 'Name',
      width: 250,
      flex: 1,
    },
    {
      field: 'category',
      headerName: 'Category',
      width: 130,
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
      field: 'subCategory',
      headerName: 'Sub-Category',
      width: 150,
      renderCell: (params: GridRenderCellParams<Component>) => params.value || '-',
    },
    {
      field: 'currentStock',
      headerName: 'Stock',
      width: 100,
      type: 'number',
      renderCell: (params: GridRenderCellParams<Component>) => {
        const component = params.row;
        const isLowStock = component.currentStock <= component.reorderThreshold;
        return (
          <Typography
            variant="body2"
            color={isLowStock ? 'error' : 'text.primary'}
            fontWeight={isLowStock ? 'bold' : 'normal'}
          >
            {params.value}
          </Typography>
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
      field: 'isActive',
      headerName: 'Status',
      width: 100,
      renderCell: (params: GridRenderCellParams<Component>) => (
        <Chip
          label={params.value ? 'Active' : 'Inactive'}
          size="small"
          color={params.value ? 'success' : 'default'}
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 180,
      sortable: false,
      renderCell: (params: GridRenderCellParams<Component>) => (
        <Box>
          <Tooltip title="Edit Component">
            <IconButton
              size="small"
              onClick={() => handleEdit(params.row.id)}
              color="primary"
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Adjust Inventory">
            <IconButton
              size="small"
              onClick={() => handleAdjust(params.row)}
              color="secondary"
            >
              <AddCircleIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="View History">
            <IconButton
              size="small"
              onClick={() => handleViewHistory(params.row)}
              color="info"
            >
              <HistoryIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete Component">
            <IconButton
              size="small"
              onClick={() => handleDelete(params.row.id)}
              color="error"
              disabled={!params.row.isActive}
            >
              <DeleteIcon fontSize="small" />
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
          Failed to load components. Please try again later.
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{
      display: 'flex',
      flexDirection: 'column',
      height: 'calc(100vh - 64px)', // Full height minus AppBar
      p: 3
    }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Component Management</Typography>
        <Stack direction="row" spacing={2}>
          <Tooltip title="Refresh">
            <IconButton onClick={() => refetch()} color="primary">
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          <Button
            variant="outlined"
            startIcon={<FileUploadIcon />}
            onClick={handleBulkImport}
          >
            Bulk Import
          </Button>
          <Button
            variant="outlined"
            startIcon={<AddCircleIcon />}
            onClick={handleBulkAdjust}
          >
            Bulk Adjust
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreateNew}
          >
            Create Component
          </Button>
        </Stack>
      </Box>

      {/* Filters */}
      <Stack direction="row" spacing={2} mb={3} alignItems="center">
        <TextField
          label="Search"
          variant="outlined"
          size="small"
          value={search}
          onChange={handleSearchChange}
          placeholder="Search by name or SKU..."
          sx={{ minWidth: 300 }}
        />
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
              checked={showLowStock}
              onChange={(e) => {
                setShowLowStock(e.target.checked);
                setPaginationModel({ ...paginationModel, page: 0 });
              }}
            />
          }
          label="Low Stock Only"
        />
        <FormControlLabel
          control={
            <Switch
              checked={showInactive}
              onChange={(e) => {
                setShowInactive(e.target.checked);
                setPaginationModel({ ...paginationModel, page: 0 });
              }}
            />
          }
          label="Include Inactive"
        />
      </Stack>

      {/* Data Grid */}
      <Box sx={{ flex: 1, width: '100%', minHeight: 0 }}>
        <DataGrid
          rows={data?.components || []}
          columns={columns}
          paginationMode="server"
          rowCount={data?.total || 0}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          pageSizeOptions={[10, 25, 50, 100]}
          loading={isLoading}
          disableRowSelectionOnClick
          sx={{
            height: '100%',
            '& .MuiDataGrid-row:hover': {
              cursor: 'pointer',
            },
          }}
        />
      </Box>

      {/* Bulk Import Dialog */}
      <BulkImportDialog
        open={showBulkImport}
        onClose={() => setShowBulkImport(false)}
        onSuccess={() => {
          setShowBulkImport(false);
          refetch();
        }}
      />

      {/* Bulk Adjust Inventory Dialog */}
      <BulkAdjustmentDialog
        open={showBulkAdjust}
        components={data?.components || []}
        onClose={() => setShowBulkAdjust(false)}
        onSuccess={handleBulkAdjustSuccess}
      />

      {/* Adjust Inventory Dialog */}
      {selectedComponent && (
        <>
          <AdjustmentDialog
            open={showAdjustment}
            component={selectedComponent}
            onClose={() => {
              setShowAdjustment(false);
              setSelectedComponent(null);
            }}
            onSuccess={handleAdjustmentSuccess}
          />
          <AdjustmentHistory
            open={showHistory}
            component={selectedComponent}
            components={data?.components || []}
            onClose={() => {
              setShowHistory(false);
              setSelectedComponent(null);
            }}
          />
        </>
      )}
    </Box>
  );
};
