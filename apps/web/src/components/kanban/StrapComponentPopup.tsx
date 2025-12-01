/**
 * Strap Component Popup
 * Story 5.6: Kanban Enhancements - AC #3, #4, #5, #6, #7
 *
 * Displays consumed and pre-allocated components when user clicks a strap card.
 * Shows PCB assignment status and supports keyboard accessibility (Escape to close).
 */

import React, { useEffect, useState } from 'react';
import {
  Popover,
  Box,
  Typography,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  CircularProgress,
  Chip,
  Stack,
  IconButton,
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  Schedule as ScheduleIcon,
  Memory as MemoryIcon,
  Close as CloseIcon,
  Inventory as InventoryIcon,
} from '@mui/icons-material';
import { StrapComponentsResponse } from '@shared/types';
import strapService from '../../services/api/strapService';
import { formatDistanceToNow } from 'date-fns';

interface StrapComponentPopupProps {
  strapUid: string;
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
}

export const StrapComponentPopup: React.FC<StrapComponentPopupProps> = ({
  strapUid,
  anchorEl,
  open,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [componentData, setComponentData] = useState<StrapComponentsResponse | null>(null);

  // Fetch component data when popup opens
  useEffect(() => {
    if (open && strapUid) {
      setLoading(true);
      setError(null);

      strapService
        .getComponents(strapUid)
        .then((data) => {
          setComponentData(data);
        })
        .catch((err) => {
          setError(err.message || 'Failed to load component data');
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [open, strapUid]);

  // AC #7: Keyboard accessibility - Escape closes popup
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        onClose();
      }
    };

    if (open) {
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{
        vertical: 'center',
        horizontal: 'right',
      }}
      transformOrigin={{
        vertical: 'center',
        horizontal: 'left',
      }}
      slotProps={{
        paper: {
          sx: {
            minWidth: 320,
            maxWidth: 400,
            maxHeight: 500,
            overflow: 'auto',
          },
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          p: 2,
          pb: 1,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
        }}
      >
        <Typography variant="subtitle1" fontWeight="bold">
          {strapUid}
        </Typography>
        <IconButton
          size="small"
          onClick={onClose}
          sx={{ color: 'inherit' }}
          aria-label="Close popup"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Loading State */}
      {loading && (
        <Box display="flex" justifyContent="center" alignItems="center" p={4}>
          <CircularProgress size={32} />
        </Box>
      )}

      {/* Error State */}
      {error && (
        <Box p={2}>
          <Typography color="error" variant="body2">
            {error}
          </Typography>
        </Box>
      )}

      {/* Content */}
      {!loading && !error && componentData && (
        <Box p={2} pt={1}>
          {/* Workflow & Step Info */}
          <Stack spacing={0.5} mb={2}>
            <Typography variant="caption" color="text.secondary">
              Workflow
            </Typography>
            <Typography variant="body2" fontWeight="medium">
              {componentData.workflowName}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
              Current Step
            </Typography>
            <Typography variant="body2" fontWeight="medium">
              {componentData.currentStep}
            </Typography>
          </Stack>

          <Divider sx={{ my: 1.5 }} />

          {/* AC #6: PCB Assignment Indicator */}
          <Box mb={2}>
            <Stack direction="row" spacing={1} alignItems="center" mb={1}>
              <MemoryIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
              <Typography variant="subtitle2">PCB Assignment</Typography>
            </Stack>
            {componentData.pcb ? (
              <Chip
                icon={<CheckCircleIcon />}
                label={`${componentData.pcb.serialNumber} (${componentData.pcb.status})`}
                color="success"
                size="small"
                sx={{ ml: 3 }}
              />
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ ml: 3 }}>
                No PCB assigned
              </Typography>
            )}
          </Box>

          <Divider sx={{ my: 1.5 }} />

          {/* AC #4: Consumed Components */}
          <Box mb={2}>
            <Stack direction="row" spacing={1} alignItems="center" mb={1}>
              <CheckCircleIcon sx={{ fontSize: 18, color: 'success.main' }} />
              <Typography variant="subtitle2">
                Consumed ({componentData.consumed.length})
              </Typography>
            </Stack>
            {componentData.consumed.length > 0 ? (
              <List dense disablePadding sx={{ ml: 2 }}>
                {componentData.consumed.map((comp, idx) => (
                  <ListItem key={idx} disablePadding sx={{ py: 0.25 }}>
                    <ListItemIcon sx={{ minWidth: 28 }}>
                      <InventoryIcon sx={{ fontSize: 16, color: 'success.main' }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Typography variant="body2">
                          {comp.componentName} x{comp.quantity}
                        </Typography>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {comp.stepName} - {formatDistanceToNow(new Date(comp.consumedAt), { addSuffix: true })}
                        </Typography>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ ml: 3 }}>
                No components consumed yet
              </Typography>
            )}
          </Box>

          {/* AC #5: Pre-allocated Components */}
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" mb={1}>
              <ScheduleIcon sx={{ fontSize: 18, color: 'warning.main' }} />
              <Typography variant="subtitle2">
                Pre-allocated ({componentData.preAllocated.length})
              </Typography>
            </Stack>
            {componentData.preAllocated.length > 0 ? (
              <List dense disablePadding sx={{ ml: 2 }}>
                {componentData.preAllocated.map((comp, idx) => (
                  <ListItem key={idx} disablePadding sx={{ py: 0.25 }}>
                    <ListItemIcon sx={{ minWidth: 28 }}>
                      <InventoryIcon sx={{ fontSize: 16, color: 'warning.main' }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Typography variant="body2">
                          {comp.componentName} x{comp.quantity}
                        </Typography>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {comp.stepName}
                        </Typography>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ ml: 3 }}>
                No components pre-allocated
              </Typography>
            )}
          </Box>
        </Box>
      )}
    </Popover>
  );
};

export default StrapComponentPopup;
