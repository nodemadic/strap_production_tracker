/**
 * Production Page
 * Story 4.5.2: Dashboard & Production Page Enhancements - Phase 3
 * Story 4.5.4: Production Page Consolidation - Standing Inventory
 * Displays standing inventory, workflow metrics and kanban board
 * AC #2: Production page displays only workflows with status="Published"
 * AC #3: Standing Inventory section appears at top of Production page above workflow cards
 */

import { useState } from 'react';
import { Box, Typography, Paper, Alert } from '@mui/material';
import { WorkflowSelector } from '@/components/production/WorkflowSelector';
import { KanbanBoard } from './KanbanBoard';
import StandingInventorySection from '@/components/production/StandingInventorySection';

interface ProductionPageProps {
  workflowId?: string;
}

export const ProductionPage: React.FC<ProductionPageProps> = ({ workflowId: propWorkflowId }) => {
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | undefined>(propWorkflowId);
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" sx={{ mb: 1.5 }}>
        Production Dashboard
      </Typography>

      {/* Standing Inventory Section - Story 4.5.4 AC #3 */}
      <StandingInventorySection />

      {/* Workflow Selection */}
      <Paper elevation={2} sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 500, flex: 0, minWidth: 'auto' }}>
            Select Workflow:
          </Typography>
          <Box sx={{ flex: 1, maxWidth: 400 }}>
            <WorkflowSelector
              value={selectedWorkflowId}
              onChange={setSelectedWorkflowId}
              fullWidth
            />
          </Box>
        </Box>
      </Paper>

      {/* Kanban Board Section */}
      <Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
          Production Kanban Board
        </Typography>
        <KanbanBoard workflowId={selectedWorkflowId} />
      </Box>
    </Box>
  );
};
