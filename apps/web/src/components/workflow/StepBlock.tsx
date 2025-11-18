/**
 * Step Block Component
 * Story 3.2: Drag-and-Drop Workflow Builder - AC #1
 * Individual draggable step block
 */

import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card, CardContent, Typography, Chip, Box, IconButton } from '@mui/material';
import {
  Build as ManualIcon,
  Inventory as ResourceIcon,
  CheckCircle as QualityIcon,
  Memory as PCBIcon,
  Error as ErrorIcon,
  DragIndicator,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import type { WorkflowStep } from '@shared/types/workflow';

interface StepBlockProps {
  step: WorkflowStep;
  onClick: () => void;
  onDelete?: () => void;
  hasError?: boolean;
  isSortable?: boolean;
}

const stepTypeIcons = {
  Manual: ManualIcon,
  ResourceConsumption: ResourceIcon,
  QualityGate: QualityIcon,
  PCBAssignment: PCBIcon,
};

/**
 * StepBlock - Draggable workflow step component
 * Memoized to prevent unnecessary re-renders in large workflows
 */
export const StepBlock: React.FC<StepBlockProps> = React.memo(({ step, onClick, onDelete, hasError, isSortable = false }) => {
  // Only use sortable for canvas steps (isSortable=true)
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: step.id,
    data: { type: 'step', step },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const StepIcon = stepTypeIcons[step.type] || ManualIcon;

  // Handle click only when not dragging
  const handleClick = (e: React.MouseEvent) => {
    // Don't trigger onClick if clicking on drag handle or delete button
    if ((e.target as HTMLElement).closest('.drag-handle') ||
        (e.target as HTMLElement).closest('.delete-button')) {
      return;
    }
    onClick();
  };

  // Handle delete click
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete();
    }
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      onClick={handleClick}
      sx={{
        cursor: 'pointer',
        border: hasError ? '2px solid error.main' : '1px solid',
        borderColor: hasError ? 'error.main' : 'grey.300',
        '&:hover': {
          borderColor: 'primary.main',
          boxShadow: 2,
        },
      }}
    >
      <CardContent>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box display="flex" alignItems="center" gap={1}>
            {/* Drag handle for sortable steps */}
            {isSortable && (
              <IconButton
                size="small"
                className="drag-handle"
                {...attributes}
                {...listeners}
                sx={{
                  cursor: 'grab',
                  '&:active': { cursor: 'grabbing' },
                  touchAction: 'none',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <DragIndicator />
              </IconButton>
            )}
            <StepIcon color="primary" />
            <Typography variant="h6">{step.name}</Typography>
          </Box>

          <Box display="flex" gap={1} alignItems="center">
            <Chip label={step.type} size="small" />
            {step.estimatedDuration > 0 && (
              <Chip label={`${step.estimatedDuration}min`} size="small" variant="outlined" />
            )}
            {hasError && <ErrorIcon color="error" />}
            {/* Delete button for sortable (canvas) steps */}
            {isSortable && onDelete && (
              <IconButton
                size="small"
                className="delete-button"
                onClick={handleDelete}
                sx={{
                  color: 'error.main',
                  '&:hover': {
                    backgroundColor: 'error.light',
                    color: 'error.dark',
                  },
                }}
                aria-label="Delete step"
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            )}
          </Box>
        </Box>

        {step.requiredComponents.length > 0 && (
          <Typography variant="body2" color="text.secondary" mt={1}>
            {step.requiredComponents.length} component(s) required
          </Typography>
        )}
      </CardContent>
    </Card>
  );
});
