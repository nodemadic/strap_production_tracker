import { Chip } from '@mui/material';
import DeveloperModeIcon from '@mui/icons-material/DeveloperMode';

/**
 * DevBadge - Development Environment Indicator
 *
 * Displays a visual badge to indicate when the application is running in development mode.
 * Shows in both local dev (import.meta.env.DEV) and deployed dev environments (VITE_ENV=development).
 * Never shows in production (VITE_ENV=production or unset in production builds).
 *
 * Features:
 * - Prominent but non-intrusive visual indicator
 * - Shows "DEV MODE" with developer icon
 * - Positioned to be visible but not interfere with workflow
 */
export const DevBadge = () => {
  // Show in local dev server OR when VITE_ENV is explicitly set to 'development'
  const isDevEnvironment = import.meta.env.DEV || import.meta.env.VITE_ENV === 'development';

  if (!isDevEnvironment) {
    return null;
  }

  return (
    <Chip
      icon={<DeveloperModeIcon />}
      label="DEV MODE"
      color="warning"
      variant="outlined"
      size="small"
      sx={{
        fontWeight: 'bold',
        borderWidth: 2,
        fontSize: '0.75rem',
        '& .MuiChip-icon': {
          fontSize: '1rem',
        },
      }}
    />
  );
};
