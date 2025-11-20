/**
 * Production Page
 * Story 4.5.2: Dashboard & Production Page Enhancements - Phase 3
 * Displays workflow metrics and kanban board (AC #4, #5, #6, #10)
 */

import { Box, Typography, Paper, Divider } from '@mui/material';
import { WorkflowMetrics } from '@/components/production/WorkflowMetrics';
import { KanbanBoard } from './KanbanBoard';

interface ProductionPageProps {
  workflowId?: string;
}

export const ProductionPage: React.FC<ProductionPageProps> = ({ workflowId }) => {
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Production Dashboard
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Monitor workflow metrics and manage production
      </Typography>

      {/* Workflow Metrics Section (AC #4, #5, #6, #10) */}
      <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
        <WorkflowMetrics workflowId={workflowId} />
      </Paper>

      <Divider sx={{ my: 3 }} />

      {/* Kanban Board Section */}
      <Box>
        <KanbanBoard workflowId={workflowId} />
      </Box>
    </Box>
  );
};
