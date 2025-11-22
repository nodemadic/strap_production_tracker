/**
 * Dashboard Page
 * Story 4.5.2: Dashboard & Production Page Enhancements
 * Displays completed inventory as the default view (AC #1)
 */

import { Box, Typography, Paper } from '@mui/material';
import { CompletedInventoryTable } from '@/components/inventory/CompletedInventoryTable';

export const DashboardPage = () => {
  return (
    <Box sx={{
      display: 'flex',
      flexDirection: 'column',
      height: 'calc(100vh - 64px)', // Full height minus AppBar
      p: 3
    }}>
      <Typography variant="h4" gutterBottom>
        Dashboard - Completed Inventory
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        View all completed end products (straps that finished workflows)
      </Typography>

      <Paper elevation={2} sx={{
        p: 3,
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        <CompletedInventoryTable />
      </Paper>
    </Box>
  );
};
