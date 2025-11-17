import { Box, Typography, CircularProgress } from '@mui/material';
import { useInventoryLevels } from '@/hooks/useInventory';

/**
 * Minimal test version to identify errors
 */
export const InventoryDashboardTest = () => {
  const { data, isLoading, error } = useInventoryLevels();

  if (isLoading) {
    return (
      <Box sx={{ p: 3, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography color="error">Error: {String(error)}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Inventory Dashboard Test
      </Typography>
      <Typography>
        Loaded {data?.length || 0} components successfully!
      </Typography>
      <pre>{JSON.stringify(data?.slice(0, 2), null, 2)}</pre>
    </Box>
  );
};
