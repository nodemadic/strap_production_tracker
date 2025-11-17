import { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  Stack,
  Paper,
  Tabs,
  Tab,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import {
  CompatibilityMatrixGrid,
  RuleEditor,
  BulkRuleCreator,
  ImportExportPanel,
} from '@/components/inventory/CompatibilityMatrix';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel = ({ children, value, index }: TabPanelProps) => {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`compatibility-tabpanel-${index}`}
      aria-labelledby={`compatibility-tab-${index}`}
    >
      {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
    </div>
  );
};

/**
 * Compatibility Management Page
 * Story 2.4: Component Compatibility Matrix - Task 12
 * AC #1, #5: Visual matrix view with interactive editing
 * AC #3: Bulk rule creation
 * AC #7: Import/export functionality
 */
export const CompatibilityPage = () => {
  const [tabValue, setTabValue] = useState(0);
  const [showRuleEditor, setShowRuleEditor] = useState(false);
  const [showBulkCreator, setShowBulkCreator] = useState(false);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleCreateRule = () => {
    setShowRuleEditor(true);
  };

  const handleBulkCreate = () => {
    setShowBulkCreator(true);
  };

  return (
    <Box>
      {/* Page Header */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" gutterBottom>
            Component Compatibility Matrix
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Define and manage compatibility rules between components
          </Typography>
        </Box>

        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            startIcon={<GroupAddIcon />}
            onClick={handleBulkCreate}
          >
            Bulk Create Rules
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleCreateRule}
          >
            Create Rule
          </Button>
        </Stack>
      </Box>

      {/* Tabs Navigation */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          aria-label="compatibility tabs"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="Compatibility Matrix" id="compatibility-tab-0" />
          <Tab label="Import / Export" id="compatibility-tab-1" />
        </Tabs>
      </Paper>

      {/* Tab Panels */}
      <TabPanel value={tabValue} index={0}>
        <CompatibilityMatrixGrid />
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <ImportExportPanel />
      </TabPanel>

      {/* Dialogs */}
      <RuleEditor
        open={showRuleEditor}
        onClose={() => setShowRuleEditor(false)}
      />

      <BulkRuleCreator
        open={showBulkCreator}
        onClose={() => setShowBulkCreator(false)}
      />
    </Box>
  );
};
