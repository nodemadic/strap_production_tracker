import React, { useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  LinearProgress,
  Box,
  IconButton,
  Chip,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import { StandingInventory, TrackingMode } from '@strap-tracker/shared/types';
import { useAuthStore } from '@/stores/authStore';
import InventoryAdjustmentModal from './InventoryAdjustmentModal';

/**
 * Story 4.5.4: Standing Inventory Card Component
 * AC #3: Standing Inventory section appears at top of Production page
 * AC #4: Each inventory item displays: current count / target count (e.g., "8/12")
 * AC #5: Progress bar uses 10-color gradient from dark red (0%) to bold green (100%)
 * AC #6: System supports configurable tracking: per size (S/M/L/XL) OR total across all sizes
 * AC #8: Engineers see "Edit" button on inventory items; clicking opens modal dialog
 * AC #9: Non-engineer roles can view but not modify standing inventory
 */

interface StandingInventoryCardProps {
  inventory: StandingInventory;
  onUpdate?: () => void;
  compact?: boolean;
}

const StandingInventoryCard: React.FC<StandingInventoryCardProps> = ({
  inventory,
  onUpdate,
  compact = false,
}) => {
  const { user } = useAuthStore();
  const [modalOpen, setModalOpen] = useState(false);

  // Check if user can edit (Engineer or Admin role)
  const canEdit = user?.role === 'Engineer' || user?.role === 'Admin';

  // Calculate percentage for progress bar
  const percentage = inventory.targetCount > 0
    ? Math.min((inventory.currentCount / inventory.targetCount) * 100, 100)
    : 0;

  /**
   * Get gradient color based on percentage (AC #5)
   * 10-step gradient from dark red (#8B0000) to bold green (#00AA00)
   */
  const getGradientColor = (percent: number): string => {
    const colors = [
      '#8B0000', // 0-10%: Dark red
      '#A52A2A', // 10-20%: Brown red
      '#CD5C5C', // 20-30%: Indian red
      '#DC143C', // 30-40%: Crimson
      '#FF6347', // 40-50%: Tomato
      '#FFA500', // 50-60%: Orange
      '#FFD700', // 60-70%: Gold
      '#9ACD32', // 70-80%: Yellow green
      '#32CD32', // 80-90%: Lime green
      '#00AA00', // 90-100%: Bold green
    ];

    const index = Math.min(Math.floor(percent / 10), 9);
    return colors[index];
  };

  const progressColor = getGradientColor(percentage);

  // Display label based on tracking mode (AC #6)
  const getDisplayLabel = (): string => {
    if (inventory.trackingMode === TrackingMode.PER_SIZE && inventory.size) {
      // Display size without "Size" prefix for compact display
      return inventory.size;
    }
    // For TOTAL tracking mode, just show as one size
    return 'One Size';
  };

  const handleEditClick = () => {
    setModalOpen(true);
  };

  const handleModalClose = () => {
    setModalOpen(false);
  };

  const handleModalSave = () => {
    setModalOpen(false);
    if (onUpdate) {
      onUpdate();
    }
  };

  // Compact card for horizontal display
  if (compact) {
    return (
      <>
        <Card sx={{ height: '100%', position: 'relative' }}>
          <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
            {/* Size label and edit button */}
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
              <Typography variant="caption" sx={{ fontWeight: 500, fontSize: '0.7rem' }}>
                {getDisplayLabel()}
              </Typography>
              {canEdit && (
                <IconButton
                  size="small"
                  onClick={handleEditClick}
                  aria-label="Edit inventory"
                  sx={{ p: 0, ml: 0.5 }}
                >
                  <EditIcon sx={{ fontSize: 14 }} />
                </IconButton>
              )}
            </Box>

            {/* Current/Target count display */}
            <Typography variant="body2" component="div" align="center" sx={{ mb: 0.25, fontSize: '0.875rem', fontWeight: 500 }}>
              {inventory.currentCount}/{inventory.targetCount}
            </Typography>

            {/* Small progress bar */}
            <LinearProgress
              variant="determinate"
              value={percentage}
              sx={{
                height: 4,
                borderRadius: 2,
                backgroundColor: '#e0e0e0',
                '& .MuiLinearProgress-bar': {
                  backgroundColor: progressColor,
                  borderRadius: 2,
                },
              }}
            />

            {/* Percentage text */}
            <Typography variant="caption" color="text.secondary" display="block" align="center" sx={{ mt: 0.25, fontSize: '0.65rem' }}>
              {percentage.toFixed(0)}%
            </Typography>
          </CardContent>
        </Card>

        {/* Inventory Adjustment Modal */}
        {modalOpen && (
          <InventoryAdjustmentModal
            open={modalOpen}
            inventory={inventory}
            onClose={handleModalClose}
            onSave={handleModalSave}
          />
        )}
      </>
    );
  }

  // Original full-size card
  return (
    <>
      <Card sx={{ minWidth: 200, position: 'relative' }}>
        <CardContent>
          {/* Product line and size/total label */}
          <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                {inventory.productLine}
              </Typography>
              <Chip
                label={getDisplayLabel()}
                size="small"
                color={inventory.trackingMode === TrackingMode.PER_SIZE ? 'primary' : 'default'}
                variant="outlined"
              />
            </Box>

            {/* Edit button - only visible for Engineer/Admin roles (AC #8, #9) */}
            {canEdit && (
              <IconButton
                size="small"
                onClick={handleEditClick}
                aria-label="Edit inventory"
                sx={{ ml: 1 }}
              >
                <EditIcon fontSize="small" />
              </IconButton>
            )}
          </Box>

          {/* Current/Target count display (AC #4) */}
          <Typography variant="h5" component="div" gutterBottom>
            {inventory.currentCount}/{inventory.targetCount}
          </Typography>

          {/* Progress bar with gradient color (AC #5) */}
          <Box sx={{ width: '100%' }}>
            <LinearProgress
              variant="determinate"
              value={percentage}
              sx={{
                height: 10,
                borderRadius: 5,
                backgroundColor: '#e0e0e0',
                '& .MuiLinearProgress-bar': {
                  backgroundColor: progressColor,
                  borderRadius: 5,
                },
              }}
            />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {percentage.toFixed(0)}% of target
            </Typography>
          </Box>

          {/* Status indicator */}
          {inventory.currentCount >= inventory.targetCount && (
            <Chip
              label="Target Met"
              color="success"
              size="small"
              sx={{ mt: 1 }}
            />
          )}
          {inventory.currentCount < inventory.targetCount * 0.25 && (
            <Chip
              label="Low Stock"
              color="error"
              size="small"
              sx={{ mt: 1 }}
            />
          )}
        </CardContent>
      </Card>

      {/* Inventory Adjustment Modal (AC #10) */}
      {modalOpen && (
        <InventoryAdjustmentModal
          open={modalOpen}
          inventory={inventory}
          onClose={handleModalClose}
          onSave={handleModalSave}
        />
      )}
    </>
  );
};

export default StandingInventoryCard;