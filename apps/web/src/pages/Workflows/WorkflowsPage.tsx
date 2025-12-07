/**
 * Workflows List Page
 * Story 3.4: Workflow Validation and Testing
 * Lists all workflows with validation status
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  CardActions,
  Chip,
  Container,
  Grid,
  Typography,
  IconButton,
  Menu,
  MenuItem,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  MoreVert as MoreVertIcon,
  PlayArrow as PlayArrowIcon,
  CheckCircle as CheckCircleIcon,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import * as workflowService from '@/services/api/workflowService';
import type { Workflow } from '@shared/types/workflow';

export const WorkflowsPage: React.FC = () => {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);

  // Fetch workflows
  const { data: workflows = [], isLoading, error } = useQuery<Workflow[]>({
    queryKey: ['workflows'],
    queryFn: () => workflowService.getWorkflows(),
  });

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, workflowId: string) => {
    setAnchorEl(event.currentTarget);
    setSelectedWorkflowId(workflowId);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedWorkflowId(null);
  };

  const handleEdit = () => {
    if (selectedWorkflowId) {
      navigate(`/workflows/${selectedWorkflowId}/edit`);
    }
    handleMenuClose();
  };

  const handleStartProduction = () => {
    if (selectedWorkflowId) {
      navigate(`/production/kanban/${selectedWorkflowId}`);
    }
    handleMenuClose();
  };

  const getStatusChip = (workflow: Workflow) => {
    const colorMap: Record<string, 'default' | 'success' | 'warning'> = {
      Draft: 'default',
      Published: 'success',
      Archived: 'warning',
    };
    const status = workflow.status || 'Draft';
    const color = colorMap[status] || 'default';
    const icon = status === 'Published' ? <CheckCircleIcon /> : undefined;

    return <Chip label={status} color={color} size="small" icon={icon} />;
  };

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom>
            Workflows
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Create and manage production workflow templates
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/workflows/new')}
        >
          New Workflow
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Failed to load workflows. Please try again.
        </Alert>
      )}

      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {!isLoading && workflows.length === 0 && (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 8 }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No workflows yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Create your first workflow template to get started
            </Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate('/workflows/new')}
            >
              Create Workflow
            </Button>
          </CardContent>
        </Card>
      )}

      <Grid container spacing={3}>
        {workflows.map((workflow) => (
          <Grid item xs={12} sm={6} md={4} key={workflow.id}>
            <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                  <Typography variant="h6" fontWeight="bold">
                    {workflow.name}
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={(e) => handleMenuOpen(e, workflow.id)}
                  >
                    <MoreVertIcon />
                  </IconButton>
                </Box>

                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  {workflow.description || 'No description'}
                </Typography>

                <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                  {getStatusChip(workflow)}
                  {workflow.productLine && (
                    <Chip label={workflow.productLine} size="small" variant="outlined" />
                  )}
                  {workflow.steps && (
                    <Chip label={`${workflow.steps.length} steps`} size="small" variant="outlined" />
                  )}
                </Box>

                {workflow.updatedAt && (
                  <Typography variant="caption" color="text.secondary">
                    Updated: {new Date(workflow.updatedAt).toLocaleDateString()}
                  </Typography>
                )}
              </CardContent>

              <CardActions sx={{ justifyContent: 'space-between', px: 2, pb: 2 }}>
                <Button
                  size="small"
                  startIcon={<EditIcon />}
                  onClick={() => navigate(`/workflows/${workflow.id}/edit`)}
                >
                  Edit
                </Button>
                <Button
                  size="small"
                  startIcon={<PlayArrowIcon />}
                  onClick={() => navigate(`/production/kanban/${workflow.id}`)}
                >
                  Start Production
                </Button>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Context menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleEdit}>
          <EditIcon fontSize="small" sx={{ mr: 1 }} />
          Edit Workflow
        </MenuItem>
        <MenuItem onClick={handleStartProduction}>
          <PlayArrowIcon fontSize="small" sx={{ mr: 1 }} />
          Start Production
        </MenuItem>
      </Menu>
    </Container>
  );
};

export default WorkflowsPage;
