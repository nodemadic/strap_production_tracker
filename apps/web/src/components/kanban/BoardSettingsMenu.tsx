import React, { useState } from 'react';
import {
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  FormControl,
  FormLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  Box,
  Typography,
  CircularProgress,
} from '@mui/material';
import {
  Settings as SettingsIcon,
  Save as SaveIcon,
  RestartAlt as ResetIcon,
  Sort as SortIcon,
} from '@mui/icons-material';
import { useKanbanStore } from '../../stores/kanbanStore';

interface BoardSettingsMenuProps {
  userId: string;
}

export const BoardSettingsMenu: React.FC<BoardSettingsMenuProps> = ({ userId }) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const {
    preferences,
    preferencesSaving,
    setSortOrder,
    savePreferences,
    resetPreferences,
  } = useKanbanStore();

  const handleOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleSortOrderChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSortOrder(event.target.value as 'priority' | 'duration' | 'uid');
  };

  const handleSave = async () => {
    try {
      await savePreferences(userId);
      handleClose();
    } catch (error) {
      console.error('Failed to save preferences:', error);
    }
  };

  const handleReset = () => {
    resetPreferences();
  };

  return (
    <>
      <IconButton
        onClick={handleOpen}
        color="inherit"
        aria-label="Board settings"
        data-testid="board-settings-button"
      >
        <SettingsIcon />
      </IconButton>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        PaperProps={{
          sx: { minWidth: 280, p: 1 },
        }}
      >
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="subtitle2" fontWeight="medium" gutterBottom>
            Board Settings
          </Typography>
        </Box>

        <Divider />

        <Box sx={{ px: 2, py: 2 }}>
          <FormControl component="fieldset" fullWidth>
            <FormLabel component="legend" sx={{ mb: 1, fontSize: '0.875rem' }}>
              <ListItemIcon sx={{ display: 'inline-flex', minWidth: 'auto', mr: 1 }}>
                <SortIcon fontSize="small" />
              </ListItemIcon>
              Sort Order
            </FormLabel>
            <RadioGroup
              value={preferences.sortOrder}
              onChange={handleSortOrderChange}
            >
              <FormControlLabel
                value="priority"
                control={<Radio size="small" />}
                label="Priority (High → Low)"
              />
              <FormControlLabel
                value="duration"
                control={<Radio size="small" />}
                label="Duration (Longest → Shortest)"
              />
              <FormControlLabel
                value="uid"
                control={<Radio size="small" />}
                label="UID (A → Z)"
              />
            </RadioGroup>
          </FormControl>
        </Box>

        <Divider />

        <MenuItem onClick={handleSave} disabled={preferencesSaving}>
          <ListItemIcon>
            {preferencesSaving ? (
              <CircularProgress size={20} />
            ) : (
              <SaveIcon fontSize="small" />
            )}
          </ListItemIcon>
          <ListItemText>Save Preferences</ListItemText>
        </MenuItem>

        <MenuItem onClick={handleReset}>
          <ListItemIcon>
            <ResetIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Reset to Defaults</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

export default BoardSettingsMenu;
