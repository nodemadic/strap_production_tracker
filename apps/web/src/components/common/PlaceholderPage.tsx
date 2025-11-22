import { Box, Typography, Paper } from '@mui/material';

interface PlaceholderPageProps {
  title: string;
  description?: string;
}

/**
 * Placeholder page component for routes under development
 */
export const PlaceholderPage = ({ title, description }: PlaceholderPageProps) => {
  return (
    <Box p={3}>
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h4" gutterBottom>
          {title}
        </Typography>
        {description && (
          <Typography variant="body1" color="text.secondary">
            {description}
          </Typography>
        )}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          This feature will be implemented in a future story.
        </Typography>
      </Paper>
    </Box>
  );
};
