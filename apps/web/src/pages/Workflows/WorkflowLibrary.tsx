/**
 * Workflow Library Page
 * Story 3.5: Workflow Library Management
 * Lists workflows with filtering, search, and library management actions
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  Chip,
  Container,
  Menu,
  MenuItem,
  TextField,
  Tab,
  Tabs,
  Typography,
  Alert,
  ListItemIcon,
  ListItemText,
  IconButton,
  Tooltip,
} from '@mui/material';
import { DataGrid, GridColDef, GridActionsCellItem } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  MoreVert as MoreVertIcon,
  Visibility as VisibilityIcon,
  Edit as EditIcon,
  Archive as ArchiveIcon,
  GetApp as ExportIcon,
  BarChart as AnalyticsIcon,
  History as HistoryIcon,
  Publish as PublishIcon,
  CloudUpload as ImportIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { useWorkflowStore } from '@/stores/workflowStore';
import * as workflowService from '@/services/api/workflowService';
import { useProductLines } from '@/hooks/useProductLines';
import type { Workflow } from '@shared/types/workflow';
import { WorkflowStatus } from '@shared/types/workflow';

export const WorkflowLibrary: React.FC = () => {
  const navigate = useNavigate();
  const {
    workflowLibrary = [],
    libraryFilters,
    isLoadingLibrary,
    setWorkflowLibrary,
    setLibraryFilters,
    setLoadingLibrary,
    updateWorkflowInLibrary,
  } = useWorkflowStore();

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');

  // Fetch available product lines
  const { data: productLinesData } = useProductLines({ isActive: true });
  const productLines = productLinesData?.data || [];

  // Load library on mount and filter changes
  useEffect(() => {
    loadLibrary();
  }, [libraryFilters]);

  const loadLibrary = async () => {
    try {
      setLoadingLibrary(true);
      setError(null);
      const result = await workflowService.getWorkflowLibrary(libraryFilters);
      setWorkflowLibrary(result.workflows, result.total);
    } catch (err: any) {
      setError(err.message || 'Failed to load workflow library');
    } finally {
      setLoadingLibrary(false);
    }
  };

  // Product line filter
  const handleProductLineChange = (_event: React.SyntheticEvent, newValue: string) => {
    setLibraryFilters({
      ...libraryFilters,
      productLine: newValue === 'All' ? undefined : (newValue as any),
    });
  };

  // Status filter
  const handleStatusToggle = (status: WorkflowStatus) => {
    setLibraryFilters({
      ...libraryFilters,
      status: libraryFilters.status === status ? undefined : status,
    });
  };

  // Search
  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSearchInput(event.target.value);
  };

  const handleSearchSubmit = () => {
    setLibraryFilters({
      ...libraryFilters,
      searchQuery: searchInput || undefined,
    });
  };

  const handleSearchKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      handleSearchSubmit();
    }
  };

  // Row actions menu
  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, workflow: Workflow) => {
    setAnchorEl(event.currentTarget);
    setSelectedWorkflow(workflow);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedWorkflow(null);
  };

  const handleView = () => {
    if (selectedWorkflow) {
      navigate(`/workflows/${selectedWorkflow.id}`);
    }
    handleMenuClose();
  };

  const handleEdit = () => {
    if (selectedWorkflow) {
      navigate(`/workflows/${selectedWorkflow.id}/edit`);
    }
    handleMenuClose();
  };

  const handleArchive = async () => {
    if (!selectedWorkflow) return;

    try {
      const updated = await workflowService.archiveWorkflow(selectedWorkflow.id);
      updateWorkflowInLibrary(updated);
      handleMenuClose();
    } catch (err: any) {
      setError(err.message || 'Failed to archive workflow');
      handleMenuClose();
    }
  };

  const handlePublish = async () => {
    if (!selectedWorkflow) return;

    try {
      const updated = await workflowService.publishWorkflow(selectedWorkflow.id);
      updateWorkflowInLibrary(updated);
      handleMenuClose();
    } catch (err: any) {
      setError(err.message || 'Failed to publish workflow');
      handleMenuClose();
    }
  };

  const handleExport = async () => {
    if (!selectedWorkflow) return;

    try {
      const exportData = await workflowService.exportWorkflow(selectedWorkflow.id);

      // Download as JSON file
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `workflow-${selectedWorkflow.name}-v${selectedWorkflow.version}-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      handleMenuClose();
    } catch (err: any) {
      setError(err.message || 'Failed to export workflow');
      handleMenuClose();
    }
  };

  const handleAnalytics = () => {
    if (selectedWorkflow) {
      navigate(`/workflows/${selectedWorkflow.id}/analytics`);
    }
    handleMenuClose();
  };

  const handleVersionHistory = () => {
    if (selectedWorkflow) {
      navigate(`/workflows/${selectedWorkflow.id}/versions`);
    }
    handleMenuClose();
  };

  const handleImport = () => {
    navigate('/workflows/import');
  };

  // DataGrid columns
  const columns: GridColDef[] = [
    {
      field: 'name',
      headerName: 'Name',
      flex: 1,
      minWidth: 200,
    },
    {
      field: 'productLine',
      headerName: 'Product Line',
      width: 150,
      renderCell: (params) => (
        <Chip label={params.value} size="small" variant="outlined" />
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => {
        const colorMap: any = {
          Draft: 'default',
          Published: 'success',
          Archived: 'warning',
        };
        return (
          <Chip label={params.value} size="small" color={colorMap[params.value] || 'default'} />
        );
      },
    },
    {
      field: 'version',
      headerName: 'Version',
      width: 100,
      align: 'center',
      headerAlign: 'center',
    },
    {
      field: 'createdBy',
      headerName: 'Created By',
      width: 150,
      valueGetter: (params) => {
        const workflow = params.row;
        return workflow.creator?.name || workflow.createdBy || 'Unknown';
      },
    },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 150,
      valueGetter: (params) => {
        const workflow = params.row;
        return workflow.createdAt ? new Date(workflow.createdAt).toLocaleDateString() : 'Unknown';
      },
    },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 80,
      getActions: (params) => [
        <GridActionsCellItem
          icon={<MoreVertIcon />}
          label="More"
          onClick={(e) => handleMenuOpen(e as any, params.row)}
        />,
      ],
    },
  ];

  const productLineValue = libraryFilters.productLine || 'All';

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom>
            Workflow Library
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Manage and organize production workflow templates
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <Tooltip title="Refresh">
            <IconButton onClick={() => loadLibrary()} color="primary">
              <RefreshIcon />
            </IconButton>
          </Tooltip>
          <Button
            variant="outlined"
            startIcon={<ImportIcon />}
            onClick={handleImport}
          >
            Import
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => navigate('/workflows/new')}
          >
            New Workflow
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Card>
        <Box sx={{ p: 3, borderBottom: 1, borderColor: 'divider' }}>
          {/* Product Line Tabs */}
          <Tabs
            value={productLineValue}
            onChange={handleProductLineChange}
            sx={{ mb: 2 }}
          >
            <Tab label="All" value="All" />
            {productLines.map((pl) => (
              <Tab key={pl.id} label={pl.name} value={pl.name} />
            ))}
          </Tabs>

          {/* Status Filters and Search */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Chip
                label="Draft"
                clickable
                color={libraryFilters.status === WorkflowStatus.Draft ? 'primary' : 'default'}
                onClick={() => handleStatusToggle(WorkflowStatus.Draft)}
              />
              <Chip
                label="Published"
                clickable
                color={libraryFilters.status === WorkflowStatus.Published ? 'primary' : 'default'}
                onClick={() => handleStatusToggle(WorkflowStatus.Published)}
              />
              <Chip
                label="Archived"
                clickable
                color={libraryFilters.status === WorkflowStatus.Archived ? 'primary' : 'default'}
                onClick={() => handleStatusToggle(WorkflowStatus.Archived)}
              />
            </Box>

            <TextField
              size="small"
              placeholder="Search workflows..."
              value={searchInput}
              onChange={handleSearchChange}
              onKeyPress={handleSearchKeyPress}
              onBlur={handleSearchSubmit}
              sx={{ width: 300 }}
            />
          </Box>
        </Box>

        {/* DataGrid */}
        <DataGrid
          rows={workflowLibrary}
          columns={columns}
          loading={isLoadingLibrary}
          autoHeight
          pageSizeOptions={[10, 25, 50]}
          initialState={{
            pagination: {
              paginationModel: { pageSize: 25 },
            },
          }}
          disableRowSelectionOnClick
          sx={{
            border: 0,
            '& .MuiDataGrid-cell:focus': {
              outline: 'none',
            },
          }}
        />
      </Card>

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleView}>
          <ListItemIcon>
            <VisibilityIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>View</ListItemText>
        </MenuItem>
        <MenuItem onClick={handleEdit}>
          <ListItemIcon>
            <EditIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Edit</ListItemText>
        </MenuItem>
        {selectedWorkflow?.status !== 'Published' && (
          <MenuItem onClick={handlePublish}>
            <ListItemIcon>
              <PublishIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Publish</ListItemText>
          </MenuItem>
        )}
        {selectedWorkflow?.status !== 'Archived' && (
          <MenuItem onClick={handleArchive}>
            <ListItemIcon>
              <ArchiveIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Archive</ListItemText>
          </MenuItem>
        )}
        <MenuItem onClick={handleVersionHistory}>
          <ListItemIcon>
            <HistoryIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Version History</ListItemText>
        </MenuItem>
        <MenuItem onClick={handleAnalytics}>
          <ListItemIcon>
            <AnalyticsIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Analytics</ListItemText>
        </MenuItem>
        <MenuItem onClick={handleExport}>
          <ListItemIcon>
            <ExportIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Export</ListItemText>
        </MenuItem>
      </Menu>
    </Container>
  );
};

export default WorkflowLibrary;
