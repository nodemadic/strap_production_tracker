/**
 * Step Library Palette Component
 * Story 3.2: Task 8 - Step Library Palette
 * Displays available step types that can be dragged onto the workflow canvas
 */

import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Chip,
  Tooltip,
} from '@mui/material';
import {
  Build as ManualIcon,
  Inventory as ResourceIcon,
  CheckCircle as QualityIcon,
  Memory as PCBIcon,
} from '@mui/icons-material';

/**
 * Step type definitions
 */
export type StepType = 'Manual' | 'ResourceConsumption' | 'QualityGate' | 'PCBAssignment';

export interface StepTypeInfo {
  type: StepType;
  label: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}

/**
 * Available step types with metadata
 */
const STEP_TYPES: StepTypeInfo[] = [
  {
    type: 'Manual',
    label: 'Manual Action',
    description: 'Manual task performed by technician',
    icon: <ManualIcon />,
    color: '#1976d2', // blue
  },
  {
    type: 'ResourceConsumption',
    label: 'Resource Usage',
    description: 'Automatic component consumption',
    icon: <ResourceIcon />,
    color: '#9c27b0', // purple
  },
  {
    type: 'QualityGate',
    label: 'Quality Gate',
    description: 'Inspection or testing checkpoint',
    icon: <QualityIcon />,
    color: '#2e7d32', // green
  },
  {
    type: 'PCBAssignment',
    label: 'PCB Assignment',
    description: 'Assign PCB to strap',
    icon: <PCBIcon />,
    color: '#ed6c02', // orange
  },
];

/**
 * Draggable Step Template
 */
interface DraggableStepTemplateProps {
  stepTypeInfo: StepTypeInfo;
}

const DraggableStepTemplate: React.FC<DraggableStepTemplateProps> = ({ stepTypeInfo }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `template-${stepTypeInfo.type}`,
    data: {
      type: 'step-template',
      stepType: stepTypeInfo.type,
    },
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        opacity: isDragging ? 0.5 : 1,
      }
    : undefined;

  return (
    <Tooltip title={stepTypeInfo.description} placement="right" arrow>
      <Paper
        ref={setNodeRef}
        {...listeners}
        {...attributes}
        sx={{
          p: 2,
          cursor: 'grab',
          borderLeft: `4px solid ${stepTypeInfo.color}`,
          '&:hover': {
            bgcolor: 'action.hover',
            transform: 'translateX(4px)',
            transition: 'all 0.2s',
          },
          '&:active': {
            cursor: 'grabbing',
          },
          ...style,
        }}
        elevation={isDragging ? 6 : 1}
      >
        <Box display="flex" alignItems="center" gap={1}>
          <Box sx={{ color: stepTypeInfo.color, display: 'flex' }}>
            {stepTypeInfo.icon}
          </Box>
          <Box flex={1}>
            <Typography variant="body2" fontWeight="medium">
              {stepTypeInfo.label}
            </Typography>
          </Box>
        </Box>
      </Paper>
    </Tooltip>
  );
};

/**
 * Step Library Component
 */
export const StepLibrary: React.FC = () => {
  return (
    <Paper sx={{ p: 2, height: '600px', overflow: 'auto' }}>
      <Typography variant="h6" mb={1}>
        Step Library
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block" mb={3}>
        Drag step types to the canvas
      </Typography>

      <Stack spacing={2}>
        {STEP_TYPES.map((stepTypeInfo) => (
          <DraggableStepTemplate key={stepTypeInfo.type} stepTypeInfo={stepTypeInfo} />
        ))}
      </Stack>

      {/* Instructions */}
      <Box mt={4} p={2} bgcolor="action.hover" borderRadius={1}>
        <Typography variant="caption" color="text.secondary">
          <strong>How to use:</strong><br />
          1. Drag a step type to the canvas<br />
          2. Click on a step to configure it<br />
          3. Connect steps to define workflow flow
        </Typography>
      </Box>
    </Paper>
  );
};

export default StepLibrary;
