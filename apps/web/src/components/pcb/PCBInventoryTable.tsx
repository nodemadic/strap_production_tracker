import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Stack,
  Chip,
  Alert,
  InputAdornment,
  Tooltip,
  IconButton,
  Menu,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams, GridSortModel, GridRowParams } from '@mui/x-data-grid';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ScienceIcon from '@mui/icons-material/Science';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { pcbService } from '@/services/api/pcbService';
import { useComponents } from '@/hooks/useComponents';
import type { PCB, PCBStatus, TestStatus, PCBInventoryQueryParams } from '@shared/types';
import { ComponentCategory } from '@shared/types';
import { PCBTestingDialog } from './PCBTestingDialog';
import { PCBStatusDialog } from './PCBStatusDialog';

/**
 * Status color mapping for PCB status chips
 */
const getStatusColor = (status: PCBStatus): 'default' | 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info' => {
  const statusColors: Record<PCBStatus, 'default' | 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info'> = {
    Unflashed: 'default',
    Flashed: 'info',
    Available: 'success',
    Assigned: 'primary',
    InUse: 'secondary',
    Failed: 'error',
    Salvaged: 'warning',
    Quarantined: 'error',
  };
  return statusColors[status] || 'default';
};

/**
 * Test status color mapping
 */
const getTestStatusColor = (status: TestStatus | null | undefined): 'default' | 'success' | 'error' | 'warning' => {
  if (!status) return 'default';
  const colors: Record<TestStatus, 'success' | 'error' | 'warning'> = {
    Pass: 'success',
    Fail: 'error',
    Pending: 'warning',
  };
  return colors[status] || 'default';
};

/**
 * All PCB statuses for filtering
 */
const PCB_STATUSES: PCBStatus[] = [
  'Unflashed',
  'Flashed',
  'Available',
  'Assigned',
  'InUse',
  'Failed',
  'Salvaged',
  'Quarantined',
];

/**
 * Test statuses for filtering
 */
const TEST_STATUSES: (TestStatus | '')[] = ['', 'Pending', 'Pass', 'Fail'];

/**
 * PCB Inventory Table Component
 * Displays all PCBs with filtering, sorting, and pagination
 * Story 2.6: Added row click and action menu for PCB testing dialog
 */
export const PCBInventoryTable = () => {
  const queryClient = useQueryClient();

  // Pagination state (MUI DataGrid v6 uses paginationModel)
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 100,
  });

  // Filter state
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PCBStatus | ''>('');
  const [componentFilter, setComponentFilter] = useState<string>('');
  const [testStatusFilter, setTestStatusFilter] = useState<TestStatus | ''>('');

  // Sorting state
  const [sortModel, setSortModel] = useState<GridSortModel>([
    { field: 'createdAt', sort: 'desc' },
  ]);

  // Story 2.6: Dialog and menu state
  const [selectedPCB, setSelectedPCB] = useState<PCB | null>(null);
  const [testingDialogOpen, setTestingDialogOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [menuPCB, setMenuPCB] = useState<PCB | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPaginationModel(prev => ({ ...prev, page: 0 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch PCB components for the filter dropdown
  const { data: componentsData } = useComponents({
    category: ComponentCategory.PCB,
    limit: 100,
    includeInactive: false,
  });

  // Valid sort fields that the backend supports
  const validSortFields = ['createdAt', 'serialNumber', 'status', 'firmwareVersion', 'testStatus'];
  const currentSortField = sortModel[0]?.field;
  const isValidSortField = currentSortField && validSortFields.includes(currentSortField);

  // Build query params
  const queryParams: PCBInventoryQueryParams = {
    page: paginationModel.page + 1,
    limit: paginationModel.pageSize,
    sortBy: isValidSortField ? (currentSortField as PCBInventoryQueryParams['sortBy']) : 'createdAt',
    sortOrder: sortModel[0]?.sort || 'desc',
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(statusFilter && { status: statusFilter }),
    ...(componentFilter && { componentId: componentFilter }),
    ...(testStatusFilter && { testStatus: testStatusFilter }),
  };

  // Fetch PCB inventory
  const {
    data,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['pcb-inventory', queryParams],
    queryFn: () => pcbService.getInventory(queryParams),
    staleTime: 30000, // Consider data fresh for 30 seconds
    placeholderData: (previousData) => previousData, // Keep previous data while fetching new page
  });

  const handleSearchChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(event.target.value);
  }, []);

  const handleStatusChange = useCallback((event: any) => {
    setStatusFilter(event.target.value);
    setPaginationModel(prev => ({ ...prev, page: 0 }));
  }, []);

  const handleComponentChange = useCallback((event: any) => {
    setComponentFilter(event.target.value);
    setPaginationModel(prev => ({ ...prev, page: 0 }));
  }, []);

  const handleTestStatusChange = useCallback((event: any) => {
    setTestStatusFilter(event.target.value);
    setPaginationModel(prev => ({ ...prev, page: 0 }));
  }, []);

  const handleSortModelChange = useCallback((model: GridSortModel) => {
    setSortModel(model);
  }, []);

  // Story 2.6: Row click handler - opens testing dialog
  const handleRowClick = useCallback((params: GridRowParams<PCB>) => {
    setSelectedPCB(params.row);
    setTestingDialogOpen(true);
  }, []);

  // Story 2.6: Action menu handlers
  const handleMenuOpen = useCallback((event: React.MouseEvent<HTMLElement>, pcb: PCB) => {
    event.stopPropagation(); // Prevent row click
    setMenuAnchorEl(event.currentTarget);
    setMenuPCB(pcb);
  }, []);

  const handleMenuClose = useCallback(() => {
    setMenuAnchorEl(null);
    setMenuPCB(null);
  }, []);

  const handleOpenTestingDialog = useCallback(() => {
    if (menuPCB) {
      setSelectedPCB(menuPCB);
      setTestingDialogOpen(true);
    }
    handleMenuClose();
  }, [menuPCB]);

  const handleOpenStatusDialog = useCallback(() => {
    if (menuPCB) {
      setSelectedPCB(menuPCB);
      setStatusDialogOpen(true);
    }
    handleMenuClose();
  }, [menuPCB]);

  // Story 2.6: Dialog success handler - refresh data
  const handleDialogSuccess = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['pcb-inventory'] });
    refetch();
  }, [queryClient, refetch]);

  // Story 2.6: Check if PCB can have test recorded
  const canRecordTest = (pcb: PCB): boolean => {
    return pcb.status === 'Flashed' && pcb.testStatus === 'Pending';
  };

  // Define DataGrid columns
  const columns: GridColDef[] = [
    {
      field: 'serialNumber',
      headerName: 'Serial Number',
      width: 140,
      renderCell: (params: GridRenderCellParams<PCB>) => (
        <Typography variant="body2" fontFamily="monospace" fontWeight="medium">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 130,
      renderCell: (params: GridRenderCellParams<PCB>) => (
        <Chip
          label={params.value}
          size="small"
          color={getStatusColor(params.value as PCBStatus)}
        />
      ),
    },
    {
      field: 'component',
      headerName: 'Component',
      width: 200,
      flex: 1,
      sortable: false,
      renderCell: (params: GridRenderCellParams<PCB>) => {
        const component = params.row.component;
        if (!component) return '-';
        return (
          <Tooltip title={component.name}>
            <Typography variant="body2" noWrap>
              {component.sku} - {component.name}
            </Typography>
          </Tooltip>
        );
      },
    },
    {
      field: 'firmwareVersion',
      headerName: 'Firmware',
      width: 120,
      renderCell: (params: GridRenderCellParams<PCB>) => (
        <Typography variant="body2" fontFamily="monospace">
          {params.value || '-'}
        </Typography>
      ),
    },
    {
      field: 'testStatus',
      headerName: 'Test Status',
      width: 120,
      renderCell: (params: GridRenderCellParams<PCB>) => {
        if (!params.value) return <Typography variant="body2" color="text.secondary">-</Typography>;
        return (
          <Chip
            label={params.value}
            size="small"
            color={getTestStatusColor(params.value as TestStatus)}
          />
        );
      },
    },
    {
      field: 'strapHistory',
      headerName: 'Current Strap',
      width: 160,
      sortable: false,
      renderCell: (params: GridRenderCellParams<any>) => {
        // strapHistory contains straps that have this PCB assigned via Strap.pcbId
        const strapHistory = params.row.strapHistory;
        const currentStrap = strapHistory?.[0];
        if (!currentStrap) {
          return <Typography variant="body2" color="text.secondary">-</Typography>;
        }
        return (
          <Typography variant="body2" fontFamily="monospace">
            {currentStrap.uid}
          </Typography>
        );
      },
    },
    {
      field: 'flashedAt',
      headerName: 'Flashed At',
      width: 160,
      sortable: false,
      renderCell: (params: GridRenderCellParams<PCB>) => {
        if (!params.value) return '-';
        return new Date(params.value).toLocaleString();
      },
    },
    {
      field: 'createdAt',
      headerName: 'Created At',
      width: 160,
      renderCell: (params: GridRenderCellParams<PCB>) => {
        if (!params.value) return '-';
        return new Date(params.value).toLocaleString();
      },
    },
    // Story 2.6: Actions column with menu
    {
      field: 'actions',
      headerName: 'Actions',
      width: 80,
      sortable: false,
      disableColumnMenu: true,
      renderCell: (params: GridRenderCellParams<PCB>) => (
        <IconButton
          size="small"
          onClick={(e) => handleMenuOpen(e, params.row)}
          aria-label="actions"
        >
          <MoreVertIcon />
        </IconButton>
      ),
    },
  ];

  if (error) {
    return (
      <Box p={3}>
        <Alert severity="error">
          Failed to load PCB inventory. Please try again later.
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Filters */}
      <Stack direction="row" spacing={2} mb={2} alignItems="center" flexWrap="wrap">
        <TextField
          label="Search"
          variant="outlined"
          size="small"
          value={search}
          onChange={handleSearchChange}
          placeholder="Serial number or firmware..."
          sx={{ minWidth: 250 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Status</InputLabel>
          <Select value={statusFilter} onChange={handleStatusChange} label="Status">
            <MenuItem value="">All Statuses</MenuItem>
            {PCB_STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {status}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Component</InputLabel>
          <Select value={componentFilter} onChange={handleComponentChange} label="Component">
            <MenuItem value="">All Components</MenuItem>
            {componentsData?.components?.map((component) => (
              <MenuItem key={component.id} value={component.id}>
                {component.sku} - {component.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 130 }}>
          <InputLabel>Test Status</InputLabel>
          <Select value={testStatusFilter} onChange={handleTestStatusChange} label="Test Status">
            <MenuItem value="">All</MenuItem>
            {TEST_STATUSES.filter(Boolean).map((status) => (
              <MenuItem key={status} value={status}>
                {status}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Tooltip title="Refresh">
          <IconButton onClick={() => refetch()} color="primary">
            <RefreshIcon />
          </IconButton>
        </Tooltip>
      </Stack>

      {/* Data Grid */}
      <Box sx={{ flex: 1, width: '100%', minHeight: 400 }}>
        <DataGrid
          rows={data?.data || []}
          columns={columns}
          paginationMode="server"
          sortingMode="server"
          rowCount={data?.pagination?.total || 0}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          onSortModelChange={handleSortModelChange}
          sortModel={sortModel}
          pageSizeOptions={[10, 25, 50, 100]}
          loading={isLoading}
          disableRowSelectionOnClick
          getRowId={(row) => row.id}
          onRowClick={handleRowClick}
          sx={{
            height: '100%',
            '& .MuiDataGrid-row': {
              cursor: 'pointer',
            },
            '& .MuiDataGrid-row:hover': {
              backgroundColor: 'action.hover',
            },
          }}
        />
      </Box>

      {/* Story 2.6: Action Menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem
          onClick={handleOpenTestingDialog}
          disabled={menuPCB ? !canRecordTest(menuPCB) : true}
        >
          <ScienceIcon fontSize="small" sx={{ mr: 1 }} />
          Record Test Result
        </MenuItem>
        <MenuItem onClick={handleOpenStatusDialog}>
          <SwapHorizIcon fontSize="small" sx={{ mr: 1 }} />
          Change Status
        </MenuItem>
      </Menu>

      {/* Story 2.6: PCB Testing Dialog */}
      <PCBTestingDialog
        open={testingDialogOpen}
        onClose={() => setTestingDialogOpen(false)}
        pcb={selectedPCB}
        onSuccess={handleDialogSuccess}
      />

      {/* Story 2.6: PCB Status Dialog */}
      <PCBStatusDialog
        open={statusDialogOpen}
        onClose={() => setStatusDialogOpen(false)}
        pcb={selectedPCB}
        onSuccess={handleDialogSuccess}
      />
    </Box>
  );
};

export default PCBInventoryTable;
