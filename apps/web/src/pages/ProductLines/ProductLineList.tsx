/**
 * Product Line List Page
 * Story 5.4: Product Line Management
 *
 * AC #1: CRUD Operations - View list of all product lines
 * AC #7: List and Search - Filter, search, sort product lines
 */

import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Paper,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  IconButton,
  Tooltip,
  Alert,
  InputAdornment,
} from '@mui/material';
import {
  Add as AddIcon,
  Visibility as ViewIcon,
  Search as SearchIcon,
  Clear as ClearIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { useProductLines } from '@/hooks/useProductLines';
import { useAuthStore } from '@/stores/authStore';
import type { ProductLineResponse, ProductLineListQuery } from '@shared/types';

/**
 * Size option display mapping
 */
const SIZE_OPTION_LABELS: Record<string, string> = {
  STANDARD: 'Standard (S/M/L)',
  ONE_SIZE: 'One Size',
};

export const ProductLineList: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  // Filter state
  const [isActiveFilter, setIsActiveFilter] = useState<boolean | undefined>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'createdAt'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Build query params
  const queryParams: ProductLineListQuery = useMemo(
    () => ({
      isActive: isActiveFilter,
      search: searchQuery || undefined,
      sortBy,
      sortOrder,
    }),
    [isActiveFilter, searchQuery, sortBy, sortOrder]
  );

  // Fetch product lines
  const { data, isLoading, error, refetch } = useProductLines(queryParams);

  // Check if user can write (Engineer or Admin)
  const canWrite = user?.role === 'Engineer' || user?.role === 'Admin';

  // Clear search
  const handleClearSearch = () => {
    setSearchQuery('');
  };

  // Grid columns
  const columns: GridColDef[] = [
    {
      field: 'name',
      headerName: 'Name',
      flex: 1,
      minWidth: 150,
    },
    {
      field: 'code',
      headerName: 'Code',
      width: 100,
      renderCell: (params: GridRenderCellParams) => (
        <Chip label={params.value} size="small" variant="outlined" />
      ),
    },
    {
      field: 'sizeOption',
      headerName: 'Size Option',
      width: 150,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2">
          {SIZE_OPTION_LABELS[params.value] || params.value}
        </Typography>
      ),
    },
    {
      field: 'availableSizes',
      headerName: 'Available Sizes',
      width: 150,
      renderCell: (params: GridRenderCellParams) => {
        const sizes = params.value as string[] | null;
        if (!sizes || sizes.length === 0) {
          return <Typography variant="body2" color="text.secondary">N/A</Typography>;
        }
        return (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            {sizes.map((size) => (
              <Chip key={size} label={size} size="small" />
            ))}
          </Box>
        );
      },
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 100,
      renderCell: (params: GridRenderCellParams) => (
        <Chip
          label={params.value ? 'Active' : 'Archived'}
          color={params.value ? 'success' : 'default'}
          size="small"
        />
      ),
    },
    {
      field: 'description',
      headerName: 'Description',
      flex: 1,
      minWidth: 200,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" noWrap title={params.value || ''}>
          {params.value || '-'}
        </Typography>
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 80,
      sortable: false,
      renderCell: (params: GridRenderCellParams<ProductLineResponse>) => (
        <Tooltip title="View Details">
          <IconButton
            size="small"
            onClick={() => navigate(`/product-lines/${params.row.id}`)}
          >
            <ViewIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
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
        <Typography variant="h4" component="h1">
          Product Lines
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Tooltip title="Refresh">
            <IconButton onClick={() => refetch()} color="primary">
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          {canWrite && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate('/product-lines/new')}
            >
              New Product Line
            </Button>
          )}
        </Box>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box
          sx={{
            display: 'flex',
            gap: 2,
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          {/* Search */}
          <TextField
            label="Search by name"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            size="small"
            sx={{ minWidth: 250 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: searchQuery && (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={handleClearSearch}>
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {/* Status Filter */}
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={isActiveFilter === undefined ? 'all' : isActiveFilter ? 'active' : 'archived'}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all') setIsActiveFilter(undefined);
                else if (val === 'active') setIsActiveFilter(true);
                else setIsActiveFilter(false);
              }}
              label="Status"
            >
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="active">Active Only</MenuItem>
              <MenuItem value="archived">Archived Only</MenuItem>
            </Select>
          </FormControl>

          {/* Sort By */}
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Sort By</InputLabel>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'createdAt')}
              label="Sort By"
            >
              <MenuItem value="name">Name</MenuItem>
              <MenuItem value="createdAt">Created Date</MenuItem>
            </Select>
          </FormControl>

          {/* Sort Order */}
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Order</InputLabel>
            <Select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
              label="Order"
            >
              <MenuItem value="asc">Ascending</MenuItem>
              <MenuItem value="desc">Descending</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Paper>

      {/* Error display */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Error loading product lines: {(error as Error).message}
        </Alert>
      )}

      {/* Data grid */}
      <Paper sx={{ height: 600 }}>
        <DataGrid
          rows={data?.data || []}
          columns={columns}
          loading={isLoading}
          pageSizeOptions={[10, 25, 50, 100]}
          disableRowSelectionOnClick
          initialState={{
            pagination: { paginationModel: { pageSize: 25 } },
          }}
          sx={{
            '& .MuiDataGrid-cell:focus': {
              outline: 'none',
            },
          }}
        />
      </Paper>
    </Box>
  );
};

export default ProductLineList;
