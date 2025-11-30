import { useState } from 'react';
import {
  Box,
  Typography,
  Tabs,
  Tab,
  Paper,
} from '@mui/material';
import { SerialAssignment } from '@/components/pcb/SerialAssignment';
import { BulkSerialAssignment } from '@/components/pcb/BulkSerialAssignment';
import { PCBInventoryTable } from '@/components/pcb/PCBInventoryTable';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`pcb-tabpanel-${index}`}
      aria-labelledby={`pcb-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
    </div>
  );
}

/**
 * PCB Flashing Page - Serial Number Assignment Interface
 * Story 2.2: PCB Serial Number Assignment System
 */
export const PCBFlashingPage = () => {
  const [tabValue, setTabValue] = useState(0);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleSingleSuccess = (pcb: any) => {
    console.log('PCB created successfully:', pcb);
    // Could add toast notification here
  };

  const handleBulkSuccess = (pcbs: any[]) => {
    console.log(`${pcbs.length} PCBs created successfully:`, pcbs);
    // Could add toast notification here
  };

  return (
    <Box p={3}>
      {/* Header */}
      <Box mb={3}>
        <Typography variant="h4" gutterBottom>
          PCB Serial Number Assignment
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Assign unique serial numbers to PCBs during DFU flashing
        </Typography>
      </Box>

      {/* Tab Navigation */}
      <Paper sx={{ mb: 3 }}>
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          aria-label="PCB flashing mode tabs"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="PCB Inventory" id="pcb-tab-0" aria-controls="pcb-tabpanel-0" />
          <Tab label="Single PCB" id="pcb-tab-1" aria-controls="pcb-tabpanel-1" />
          <Tab label="Bulk PCBs" id="pcb-tab-2" aria-controls="pcb-tabpanel-2" />
        </Tabs>
      </Paper>

      {/* Tab Panels */}
      <TabPanel value={tabValue} index={0}>
        <Box sx={{ height: 'calc(100vh - 280px)', minHeight: 500 }}>
          <PCBInventoryTable />
        </Box>
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <SerialAssignment onSuccess={handleSingleSuccess} />
      </TabPanel>

      <TabPanel value={tabValue} index={2}>
        <BulkSerialAssignment onSuccess={handleBulkSuccess} />
      </TabPanel>
    </Box>
  );
};

export default PCBFlashingPage;
