/**
 * Connection Line Component
 * Story 3.2: Drag-and-Drop Workflow Builder - AC #2
 * Visual connection between workflow steps
 */

import React from 'react';
import { Box } from '@mui/material';
import { ArrowDownward } from '@mui/icons-material';

interface ConnectionLineProps {
  fromStepId: string;
  toStepId: string;
}

/**
 * ConnectionLine - Shows flow between steps
 */
export const ConnectionLine: React.FC<ConnectionLineProps> = () => {
  return (
    <Box
      display="flex"
      justifyContent="center"
      alignItems="center"
      py={0.5}
    >
      <ArrowDownward color="action" />
    </Box>
  );
};
