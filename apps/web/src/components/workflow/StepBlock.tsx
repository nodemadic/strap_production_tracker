/**
 * Step Block Component
 * Story 3.2: Drag-and-Drop Workflow Builder - AC #1
 * Individual draggable step block
 */

import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Card, CardContent, Typography, Chip, Box } from '@mui/material';
import {
  Build as ManualIcon,
  Inventory as ResourceIcon,
  CheckCircle as QualityIcon,
  Memory as PCBIcon,
  Error as ErrorIcon,
} from '@mui/icons-material';
import type { WorkflowStep } from '@shared/types/workflow';

interface StepBlockProps {
  step: WorkflowStep;
  onClick: () => void;
  hasError?: boolean;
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
export const StepBlock: React.FC<StepBlockProps> = React.memo(({ step, onClick, hasError }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: step.id,
    data: { type: 'step', step },
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        opacity: isDragging ? 0.5 : 1,
      }
    : undefined;

  const StepIcon = stepTypeIcons[step.type] || ManualIcon;

  return (
    <Card
      ref={setNodeRef}
      style={style}
      onClick={onClick}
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
            <StepIcon color="primary" />
            <Typography variant="h6">{step.name}</Typography>
          </Box>

          <Box display="flex" gap={1}>
            <Chip label={step.type} size="small" />
            {step.estimatedDuration > 0 && (
              <Chip label={`${step.estimatedDuration}min`} size="small" variant="outlined" />
            )}
            {hasError && <ErrorIcon color="error" />}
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
