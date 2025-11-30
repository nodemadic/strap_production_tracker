/**
 * Product Line Detail Page
 * Story 5.4: Product Line Management
 *
 * AC #1: CRUD Operations - View and edit product line
 * AC #3: Workflow Assignment - View associated workflows
 * AC #6: Archive Protection - Check before archiving
 */

import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
  Paper,
  Chip,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  Divider,
  Tab,
  Tabs,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Archive as ArchiveIcon,
  Edit as EditIcon,
  CheckCircle as CheckCircleIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import {
  useProductLine,
  useUpdateProductLine,
  useArchiveProductLine,
  useCanDeleteProductLine,
} from '@/hooks/useProductLines';
import { useAuthStore } from '@/stores/authStore';
import { ProductLineForm } from '@/components/productLine/ProductLineForm';
import { getApiErrorMessage } from '@/utils/errors';
import type { UpdateProductLineRequest } from '@shared/types';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`tabpanel-${index}`}
      aria-labelledby={`tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
}

export const ProductLineDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  // Tabs state
  const [tabValue, setTabValue] = useState(0);

  // Archive dialog state
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);

  // Fetch product line
  const { data: productLine, isLoading, error } = useProductLine(id);

  // Check can delete
  const { data: canDeleteCheck } = useCanDeleteProductLine(id);

  // Mutations
  const updateMutation = useUpdateProductLine();
  const archiveMutation = useArchiveProductLine();

  // Check if user can write
  const canWrite = user?.role === 'Engineer' || user?.role === 'Admin';

  // Handle update
  const handleUpdate = async (data: UpdateProductLineRequest) => {
    if (!id) return;
    await updateMutation.mutateAsync({ id, data });
  };

  // Handle archive
  const handleArchive = async () => {
    if (!id) return;
    await archiveMutation.mutateAsync(id);
    setArchiveDialogOpen(false);
    navigate('/product-lines');
  };

  // Loading state
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  // Error state
  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          Error loading product line: {getApiErrorMessage(error, 'Failed to load product line')}
        </Alert>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/product-lines')}
          sx={{ mt: 2 }}
        >
          Back to List
        </Button>
      </Box>
    );
  }

  // Not found state
  if (!productLine) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="warning">Product line not found</Alert>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/product-lines')}
          sx={{ mt: 2 }}
        >
          Back to List
        </Button>
      </Box>
    );
  }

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
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate('/product-lines')}
          >
            Back
          </Button>
          <Typography variant="h4" component="h1">
            {productLine.name}
          </Typography>
          <Chip
            label={productLine.code}
            variant="outlined"
            color="primary"
          />
          <Chip
            label={productLine.isActive ? 'Active' : 'Archived'}
            color={productLine.isActive ? 'success' : 'default'}
          />
        </Box>

        {canWrite && productLine.isActive && (
          <Button
            variant="outlined"
            color="error"
            startIcon={<ArchiveIcon />}
            onClick={() => setArchiveDialogOpen(true)}
          >
            Archive
          </Button>
        )}
      </Box>

      {/* Tabs */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={tabValue}
          onChange={(_, newValue) => setTabValue(newValue)}
          aria-label="Product line tabs"
        >
          <Tab label="Details" id="tab-0" aria-controls="tabpanel-0" />
          <Tab label="Workflows" id="tab-1" aria-controls="tabpanel-1" />
        </Tabs>
      </Paper>

      {/* Details Tab */}
      <TabPanel value={tabValue} index={0}>
        {canWrite ? (
          <ProductLineForm
            initialData={productLine}
            onSubmit={handleUpdate}
            isSubmitting={updateMutation.isPending}
            error={
              updateMutation.error
                ? getApiErrorMessage(updateMutation.error, 'Failed to update product line')
                : null
            }
            mode="edit"
          />
        ) : (
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'grid', gap: 2 }}>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">
                  Name
                </Typography>
                <Typography variant="body1">{productLine.name}</Typography>
              </Box>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">
                  Code
                </Typography>
                <Typography variant="body1">{productLine.code}</Typography>
              </Box>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">
                  Size Option
                </Typography>
                <Typography variant="body1">
                  {productLine.sizeOption === 'STANDARD'
                    ? 'Standard (Multiple Sizes)'
                    : 'One Size'}
                </Typography>
              </Box>
              {productLine.sizeOption === 'STANDARD' && (
                <Box>
                  <Typography variant="subtitle2" color="text.secondary">
                    Available Sizes
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5 }}>
                    {productLine.availableSizes?.map((size) => (
                      <Chip key={size} label={size} size="small" />
                    ))}
                  </Box>
                </Box>
              )}
              {productLine.description && (
                <Box>
                  <Typography variant="subtitle2" color="text.secondary">
                    Description
                  </Typography>
                  <Typography variant="body1">
                    {productLine.description}
                  </Typography>
                </Box>
              )}
            </Box>
          </Paper>
        )}
      </TabPanel>

      {/* Workflows Tab */}
      <TabPanel value={tabValue} index={1}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Associated Workflows
          </Typography>
          {productLine.workflows && productLine.workflows.length > 0 ? (
            <List>
              {productLine.workflows.map((workflow, index) => (
                <React.Fragment key={workflow.id}>
                  {index > 0 && <Divider />}
                  <ListItem
                    secondaryAction={
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Chip
                          label={`v${workflow.version}`}
                          size="small"
                          variant="outlined"
                        />
                        <Chip
                          label={workflow.status}
                          size="small"
                          color={
                            workflow.status === 'Published'
                              ? 'success'
                              : workflow.status === 'Draft'
                              ? 'default'
                              : 'error'
                          }
                        />
                        {workflow.isDefault && (
                          <Chip label="Default" size="small" color="primary" />
                        )}
                      </Box>
                    }
                  >
                    <ListItemText
                      primary={workflow.name}
                      secondary={`ID: ${workflow.id}`}
                    />
                  </ListItem>
                </React.Fragment>
              ))}
            </List>
          ) : (
            <Typography color="text.secondary">
              No workflows are assigned to this product line yet.
            </Typography>
          )}
        </Paper>
      </TabPanel>

      {/* Archive Confirmation Dialog */}
      <Dialog
        open={archiveDialogOpen}
        onClose={() => setArchiveDialogOpen(false)}
      >
        <DialogTitle>Archive Product Line</DialogTitle>
        <DialogContent>
          {archiveMutation.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {getApiErrorMessage(archiveMutation.error, 'Failed to archive product line')}
            </Alert>
          )}
          {canDeleteCheck && !canDeleteCheck.canDelete ? (
            <>
              <Alert severity="error" sx={{ mb: 2 }}>
                {canDeleteCheck.message}
              </Alert>
              <DialogContentText>
                You cannot archive this product line because it has active
                dependencies:
              </DialogContentText>
              <List dense>
                {canDeleteCheck.activeWorkflowCount > 0 && (
                  <ListItem>
                    <WarningIcon color="warning" sx={{ mr: 1 }} />
                    <ListItemText
                      primary={`${canDeleteCheck.activeWorkflowCount} active workflow(s)`}
                    />
                  </ListItem>
                )}
                {canDeleteCheck.activeStrapCount > 0 && (
                  <ListItem>
                    <WarningIcon color="warning" sx={{ mr: 1 }} />
                    <ListItemText
                      primary={`${canDeleteCheck.activeStrapCount} active strap(s) in production`}
                    />
                  </ListItem>
                )}
              </List>
            </>
          ) : (
            <>
              <Alert severity="success" sx={{ mb: 2 }} icon={<CheckCircleIcon />}>
                This product line can be safely archived.
              </Alert>
              <DialogContentText>
                Are you sure you want to archive "{productLine.name}"? This will
                hide it from active product lines but preserve historical data.
              </DialogContentText>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setArchiveDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleArchive}
            color="error"
            variant="contained"
            disabled={
              archiveMutation.isPending ||
              (canDeleteCheck && !canDeleteCheck.canDelete)
            }
          >
            {archiveMutation.isPending ? 'Archiving...' : 'Archive'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ProductLineDetail;
