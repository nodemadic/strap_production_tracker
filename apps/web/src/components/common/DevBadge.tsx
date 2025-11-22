import { Chip } from '@mui/material';
import DeveloperModeIcon from '@mui/icons-material/DeveloperMode';

/**
 * DevBadge - Development Environment Indicator
 *
 * Displays a visual badge to indicate when the application is running in development mode.
 * Only renders in development builds (import.meta.env.DEV === true).
 *
 * Features:
 * - Prominent but non-intrusive visual indicator
 * - Shows "DEV MODE" with developer icon
 * - Positioned to be visible but not interfere with workflow
 */
export const DevBadge = () => {
  // Only render in development mode
  if (!import.meta.env.DEV) {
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
