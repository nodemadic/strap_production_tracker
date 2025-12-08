import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Chip,
  Divider,
} from '@mui/material';
import { useDroppable } from '@dnd-kit/core';
import type { WorkflowStep, Strap } from '@shared/types';
import { StrapCard } from './StrapCard';

interface KanbanColumnProps {
  step: WorkflowStep;
  stepIndex: number;
  straps: Strap[];
  width: number;
  onWidthChange: (width: number) => void;
  productLine: 'Respiration' | 'Blast' | 'Internal';
}

export const KanbanColumn: React.FC<KanbanColumnProps> = ({
  step,
  stepIndex,
  straps,
  width,
  onWidthChange,
  productLine,
}) => {
  const [isDraggingResize, setIsDraggingResize] = useState(false);
  const columnRef = useRef<HTMLDivElement>(null);
  const resizeStartX = useRef<number>(0);
  const resizeStartWidth = useRef<number>(0);

  // Setup droppable
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${stepIndex}`,
    data: {
      type: 'column',
      stepIndex,
    },
  });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingResize) return;

      const delta = e.clientX - resizeStartX.current;
      const newWidth = Math.max(180, Math.min(400, resizeStartWidth.current + delta));
      onWidthChange(newWidth);
    };

    const handleMouseUp = () => {
      setIsDraggingResize(false);
      document.body.style.cursor = 'default';
      document.body.style.userSelect = 'auto';
    };

    if (isDraggingResize) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingResize, onWidthChange]);

  const handleResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingResize(true);
    resizeStartX.current = e.clientX;
    resizeStartWidth.current = width;
  };

  return (
    <Paper
      ref={columnRef}
      elevation={2}
      sx={{
        width: `${width}px`,
        minWidth: `${width}px`,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        position: 'relative',
        transition: isDraggingResize ? 'none' : 'width 0.2s ease',
      }}
    >
      {/* Column Header */}
      <Box
        sx={{
          px: 1.5,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
        }}
      >
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="body2" fontWeight="medium" noWrap sx={{ fontSize: '0.8rem' }}>
            {step.name}
          </Typography>
          <Chip
            label={straps.length}
            size="small"
            sx={{
              bgcolor: 'primary.light',
              color: 'primary.contrastText',
              fontWeight: 'bold',
              height: 18,
              fontSize: '0.7rem',
            }}
          />
        </Box>
        <Typography variant="caption" sx={{ opacity: 0.9, fontSize: '0.65rem' }}>
          Step {stepIndex + 1} • {step.type}
        </Typography>
      </Box>

      {/* Column Content - Scrollable */}
      <Box
        ref={setNodeRef}
        sx={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          p: 0.75,
          bgcolor: isOver ? 'action.hover' : 'grey.50',
          transition: 'background-color 0.2s ease',
          border: isOver ? '2px dashed' : 'none',
          borderColor: 'primary.main',
          minHeight: 0,  // Critical: allows flex item to shrink below content size for scrolling
        }}
      >
        {straps.length === 0 ? (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              minHeight: '100px',
              color: 'text.secondary',
            }}
          >
            <Typography variant="caption">Empty</Typography>
          </Box>
        ) : (
          <Box display="flex" flexDirection="column" gap={0.75}>
            {straps.map((strap) => (
              <StrapCard
                key={strap.uid}
                strap={strap}
                workflowStep={step}
                productLine={productLine}
              />
            ))}
          </Box>
        )}
      </Box>

      {/* Column Footer - Stats */}
      <Divider />
      <Box
        sx={{
          px: 1,
          py: 0.5,
          bgcolor: 'background.paper',
          borderTop: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>
          Est: {step.estimatedDuration ? `${step.estimatedDuration}m` : 'N/A'}
        </Typography>
      </Box>

      {/* Resize Handle */}
      <Box
        onMouseDown={handleResizeStart}
        sx={{
          position: 'absolute',
          top: 0,
          right: -4,
          bottom: 0,
          width: '8px',
          cursor: 'ew-resize',
          zIndex: 10,
          '&:hover': {
            bgcolor: 'primary.main',
            opacity: 0.3,
          },
          '&:active': {
            bgcolor: 'primary.main',
            opacity: 0.5,
          },
        }}
      />
    </Paper>
  );
};

export default KanbanColumn;
