import { useParams } from 'react-router-dom';
import { Box, CircularProgress, Alert } from '@mui/material';
import { ComponentForm } from '@/components/ComponentForm';
import { useComponent } from '@/hooks/useComponents';

/**
 * Edit Component Page
 * Story 2.1: Component Type Management
 */
export const EditComponentPage = () => {
  const { id } = useParams<{ id: string }>();
  const { data: component, isLoading, error } = useComponent(id!);

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box p={3}>
        <Alert severity="error">
          Failed to load component. Please try again later.
        </Alert>
      </Box>
    );
  }

  if (!component) {
    return (
      <Box p={3}>
        <Alert severity="warning">Component not found.</Alert>
      </Box>
    );
  }

  return <ComponentForm component={component} mode="edit" />;
};
