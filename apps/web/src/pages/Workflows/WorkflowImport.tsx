/**
 * Workflow Import Page
 * Story 3.5: Workflow Library Management
 * Standalone page for importing workflows
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container, Box, Typography } from '@mui/material';
import { WorkflowImportDialog } from '@/components/workflow/WorkflowImportDialog';

export const WorkflowImport: React.FC = () => {
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(true);

  const handleClose = () => {
    setDialogOpen(false);
    navigate('/workflows/library');
  };

  const handleImportSuccess = () => {
    setDialogOpen(false);
    navigate('/workflows/library');
  };

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Box sx={{ textAlign: 'center', mb: 4 }}>
        <Typography variant="h4" fontWeight="bold" gutterBottom>
          Import Workflow
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Import a workflow from a JSON export file
        </Typography>
      </Box>

      <WorkflowImportDialog
        open={dialogOpen}
        onClose={handleClose}
        onImportSuccess={handleImportSuccess}
      />
    </Container>
  );
};

export default WorkflowImport;
