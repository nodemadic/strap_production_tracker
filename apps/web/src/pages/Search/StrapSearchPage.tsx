/**
 * Strap Search Page
 * Story 5.3: Advanced Component Search
 *
 * AC #1: Multi-select component filter interface
 * AC #2: Straps containing ALL selected components (AND logic)
 * AC #3: Support for multiple component combinations
 */

import React, { useState, useMemo } from 'react';
import {
  Box,
  Button,
  Paper,
  Typography,
  TextField,
  MenuItem,
  Grid,
  Chip,
  Autocomplete,
  Alert,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  Download as DownloadIcon,
  Save as SaveIcon,
  BookmarkBorder as BookmarkIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { useComponents } from '@/hooks/useComponents';
import {
  useStrapSearch,
  useExportSearchResults,
  useSavedSearches,
  useCreateSavedSearch,
  useDeleteSavedSearch,
} from '@/hooks/useSearch';
import type { SearchStrapsParams } from '@/services/api/searchService';
import type { Component } from '@shared/types';
import type { SearchStrapStatus, StrapSearchResult } from '@shared/types';

/**
 * Available strap statuses for filtering
 */
const STRAP_STATUSES: SearchStrapStatus[] = [
  'Queued',
  'InProgress',
  'Blocked',
  'Testing',
  'Complete',
  'Scrapped',
  'Shipped',
];

/**
 * Status color mapping for chips
 */
const STATUS_COLORS: Record<
  SearchStrapStatus,
  'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'
> = {
  Queued: 'default',
  InProgress: 'primary',
  Blocked: 'error',
  Testing: 'warning',
  Complete: 'success',
  Scrapped: 'error',
  Shipped: 'info',
};

/**
 * Format date string for display
 */
const formatDate = (dateString: string | Date | null): string => {
  if (!dateString) return '-';
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  return date.toLocaleDateString();
};

export const StrapSearchPage: React.FC = () => {
  // Filter state
  const [selectedComponents, setSelectedComponents] = useState<Component[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<SearchStrapStatus[]>([]);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);

  // Save search dialog state
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [searchName, setSearchName] = useState('');

  // Build search params
  const searchParams: SearchStrapsParams = useMemo(
    () => ({
      componentFilters: selectedComponents.map((c) => c.id),
      statusFilters: selectedStatuses,
      limit: pageSize,
      offset: page * pageSize,
    }),
    [selectedComponents, selectedStatuses, page, pageSize]
  );

  // Determine if search should be enabled (at least one filter applied)
  const hasFilters = selectedComponents.length > 0 || selectedStatuses.length > 0;

  // Fetch components for autocomplete
  const { data: componentsData, isLoading: componentsLoading } = useComponents({
    limit: 500,
  });

  // Fetch search results
  const {
    data: searchResults,
    isLoading: searchLoading,
    error: searchError,
    refetch: refetchSearch,
  } = useStrapSearch(searchParams, hasFilters);

  // Saved searches
  const { data: savedSearches } = useSavedSearches();
  const createSavedSearch = useCreateSavedSearch();
  const deleteSavedSearch = useDeleteSavedSearch();

  // Export mutation
  const exportMutation = useExportSearchResults();

  // Available components for selection
  const availableComponents = componentsData?.components || [];

  // Handle clear filters
  const handleClearFilters = () => {
    setSelectedComponents([]);
    setSelectedStatuses([]);
    setPage(0);
  };

  // Handle export
  const handleExport = () => {
    exportMutation.mutate(searchParams);
  };

  // Handle save search
  const handleSaveSearch = () => {
    if (!searchName.trim()) return;

    createSavedSearch.mutate(
      {
        name: searchName,
        filters: {
          componentFilters: selectedComponents.map((c) => c.id),
          statusFilters: selectedStatuses,
        },
      },
      {
        onSuccess: () => {
          setSaveDialogOpen(false);
          setSearchName('');
        },
      }
    );
  };

  // Handle load saved search
  const handleLoadSavedSearch = (savedSearch: {
    id: string;
    name: string;
    filters: { componentFilters: string[]; statusFilters?: SearchStrapStatus[] };
  }) => {
    // Find components by ID
    const components = availableComponents.filter((c) =>
      savedSearch.filters.componentFilters.includes(c.id)
    );
    setSelectedComponents(components);
    setSelectedStatuses(savedSearch.filters.statusFilters || []);
    setPage(0);
  };

  // DataGrid columns
  const columns: GridColDef[] = [
    {
      field: 'uid',
      headerName: 'UID',
      width: 150,
      sortable: true,
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      sortable: true,
      renderCell: (params: GridRenderCellParams<StrapSearchResult>) => (
        <Chip
          label={params.row.status}
          color={STATUS_COLORS[params.row.status as SearchStrapStatus]}
          size="small"
        />
      ),
    },
    {
      field: 'workflowName',
      headerName: 'Workflow',
      width: 200,
      sortable: true,
    },
    {
      field: 'productLine',
      headerName: 'Product Line',
      width: 150,
      sortable: true,
    },
    {
      field: 'components',
      headerName: 'Components',
      width: 300,
      sortable: false,
      renderCell: (params: GridRenderCellParams<StrapSearchResult>) => (
        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
          {params.row.components.slice(0, 3).map((comp, idx) => (
            <Chip
              key={idx}
              label={comp.componentSku}
              size="small"
              variant="outlined"
              title={`${comp.componentName} (x${comp.quantity})`}
            />
          ))}
          {params.row.components.length > 3 && (
            <Chip
              label={`+${params.row.components.length - 3}`}
              size="small"
              variant="outlined"
            />
          )}
        </Box>
      ),
    },
    {
      field: 'size',
      headerName: 'Size',
      width: 80,
      sortable: true,
    },
    {
      field: 'pcbSerialNumber',
      headerName: 'PCB Serial',
      width: 150,
      sortable: true,
      valueGetter: (params: any) => params.row.pcbSerialNumber || '-',
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 120,
      sortable: true,
      valueGetter: (params: any) => formatDate(params.row.createdAt),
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
        <Typography variant="h4">Search Straps</Typography>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          {hasFilters && (
            <Tooltip title="Refresh">
              <IconButton onClick={() => refetchSearch()} color="primary">
                <RefreshIcon />
              </IconButton>
            </Tooltip>
          )}
          {hasFilters && searchResults && (
            <>
              <Button
                variant="outlined"
                startIcon={<SaveIcon />}
                onClick={() => setSaveDialogOpen(true)}
                disabled={createSavedSearch.isPending}
              >
                Save Search
              </Button>
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                onClick={handleExport}
                disabled={exportMutation.isPending}
              >
                {exportMutation.isPending ? 'Exporting...' : 'Export CSV'}
              </Button>
            </>
          )}
        </Box>
      </Box>

      {/* Saved Searches */}
      {savedSearches && savedSearches.length > 0 && (
        <Paper sx={{ p: 2, mb: 3 }}>
          <Typography variant="subtitle2" gutterBottom>
            <BookmarkIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
            Saved Searches
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {savedSearches.map((saved) => (
              <Chip
                key={saved.id}
                label={saved.name}
                onClick={() => handleLoadSavedSearch(saved as any)}
                onDelete={() => deleteSavedSearch.mutate(saved.id)}
                variant="outlined"
                color="primary"
              />
            ))}
          </Box>
        </Paper>
      )}

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          <SearchIcon sx={{ verticalAlign: 'middle', mr: 1 }} />
          Search Filters
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Select components to find straps containing ALL selected components (AND logic)
        </Typography>

        <Grid container spacing={2} alignItems="flex-start">
          {/* Component Filter - Multi-select */}
          <Grid item xs={12} md={6}>
            <Autocomplete
              multiple
              options={availableComponents}
              getOptionLabel={(option) => `${option.sku} - ${option.name}`}
              value={selectedComponents}
              onChange={(_, newValue) => {
                setSelectedComponents(newValue);
                setPage(0);
              }}
              loading={componentsLoading}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Components"
                  placeholder="Select components..."
                  helperText="Straps must contain ALL selected components"
                />
              )}
              renderTags={(value, getTagProps) =>
                value.map((option, index) => (
                  <Chip
                    {...getTagProps({ index })}
                    key={option.id}
                    label={option.sku}
                    size="small"
                  />
                ))
              }
              isOptionEqualToValue={(option, value) => option.id === value.id}
            />
          </Grid>

          {/* Status Filter - Multi-select */}
          <Grid item xs={12} md={4}>
            <TextField
              label="Status"
              select
              fullWidth
              SelectProps={{
                multiple: true,
                value: selectedStatuses,
                onChange: (e) => {
                  setSelectedStatuses(e.target.value as SearchStrapStatus[]);
                  setPage(0);
                },
                renderValue: (selected) => (
                  <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                    {(selected as SearchStrapStatus[]).map((status) => (
                      <Chip
                        key={status}
                        label={status}
                        size="small"
                        color={STATUS_COLORS[status]}
                      />
                    ))}
                  </Box>
                ),
              }}
              helperText="Straps with ANY selected status (OR logic)"
            >
              {STRAP_STATUSES.map((status) => (
                <MenuItem key={status} value={status}>
                  <Chip
                    label={status}
                    size="small"
                    color={STATUS_COLORS[status]}
                    sx={{ mr: 1 }}
                  />
                  {status}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          {/* Clear Filters */}
          <Grid item xs={12} md={2}>
            <Button
              variant="outlined"
              fullWidth
              startIcon={<ClearIcon />}
              onClick={handleClearFilters}
              disabled={!hasFilters}
              sx={{ height: 56 }}
            >
              Clear
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Save Search Dialog */}
      {saveDialogOpen && (
        <Paper sx={{ p: 2, mb: 3 }}>
          <Typography variant="subtitle1" gutterBottom>
            Save Current Search
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
            <TextField
              label="Search Name"
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
              placeholder="My saved search..."
              fullWidth
            />
            <Button
              variant="contained"
              onClick={handleSaveSearch}
              disabled={!searchName.trim() || createSavedSearch.isPending}
            >
              Save
            </Button>
            <Button variant="outlined" onClick={() => setSaveDialogOpen(false)}>
              Cancel
            </Button>
          </Box>
        </Paper>
      )}

      {/* Error Display */}
      {searchError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Error searching straps: {(searchError as Error).message}
        </Alert>
      )}

      {/* Results Summary */}
      {hasFilters && searchResults && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Found {searchResults.total} strap{searchResults.total !== 1 ? 's' : ''} matching
            your criteria
          </Typography>
        </Box>
      )}

      {/* No Filters Message */}
      {!hasFilters && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <SearchIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="text.secondary">
            Select components or statuses to search
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Use the filters above to find straps by component combinations
          </Typography>
        </Paper>
      )}

      {/* Data Grid */}
      {hasFilters && (
        <Paper sx={{ height: 600 }}>
          <DataGrid
            rows={searchResults?.data || []}
            columns={columns}
            getRowId={(row) => row.uid}
            pageSizeOptions={[10, 25, 50, 100]}
            paginationModel={{
              page,
              pageSize,
            }}
            onPaginationModelChange={(model) => {
              setPage(model.page);
              setPageSize(model.pageSize);
            }}
            paginationMode="server"
            rowCount={searchResults?.total || 0}
            loading={searchLoading}
            disableRowSelectionOnClick
            sx={{
              '& .MuiDataGrid-row': {
                cursor: 'pointer',
              },
            }}
          />
        </Paper>
      )}
    </Box>
  );
};
