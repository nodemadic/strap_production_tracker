/**
 * Workflow Selector Component
 * Allows selecting a published workflow for the Production page
 */

import React, { useState, useEffect } from 'react';
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  SelectChangeEvent,
  Chip,
  Box,
} from '@mui/material';
import { workflowService } from '@/services/api/workflowService';
import type { Workflow } from '@shared/types/workflow';
import { WorkflowStatus } from '@shared/types/workflow';

interface WorkflowSelectorProps {
  value: string | undefined;
  onChange: (workflowId: string) => void;
  fullWidth?: boolean;
}

export const WorkflowSelector: React.FC<WorkflowSelectorProps> = ({
  value,
  onChange,
  fullWidth = false,
}) => {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch only published workflows
    const fetchWorkflows = async () => {
      try {
        setLoading(true);
        const allWorkflows = await workflowService.getWorkflows({
          isActive: true,
        });

        // Filter for published workflows only
        const publishedWorkflows = allWorkflows.filter(w => w.status === WorkflowStatus.Published);
        setWorkflows(publishedWorkflows);

        // Auto-select first workflow if none selected
        if (!value && publishedWorkflows.length > 0) {
          onChange(publishedWorkflows[0].id);
        }
      } catch (error) {
        console.error('Failed to fetch workflows:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchWorkflows();
  }, []);

  const handleChange = (event: SelectChangeEvent) => {
    onChange(event.target.value);
  };

  // Group workflows by product line
  const groupedWorkflows = workflows.reduce<Record<string, Workflow[]>>((acc, workflow) => {
    const productLine = workflow.productLine || 'Other';
    if (!acc[productLine]) {
      acc[productLine] = [];
    }
    acc[productLine].push(workflow);
    return acc;
  }, {});

  return (
    <FormControl fullWidth={fullWidth} size="small">
      <InputLabel id="workflow-selector-label">Select Workflow</InputLabel>
      <Select
        labelId="workflow-selector-label"
        id="workflow-selector"
        value={value || ''}
        label="Select Workflow"
        onChange={handleChange}
        disabled={loading}
      >
        {Object.entries(groupedWorkflows).map(([productLine, lineWorkflows]) => [
          <MenuItem key={`header-${productLine}`} disabled>
            <Box sx={{ fontWeight: 'bold', fontSize: '0.875rem' }}>
              {productLine}
            </Box>
          </MenuItem>,
          ...lineWorkflows.map((workflow) => (
            <MenuItem key={workflow.id} value={workflow.id}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {workflow.name}
                <Chip
                  label={`v${workflow.version}`}
                  size="small"
                  variant="outlined"
                />
                {workflow.isDefault && (
                  <Chip
                    label="Default"
                    size="small"
                    color="primary"
                  />
                )}
              </Box>
            </MenuItem>
          )),
        ])}

        {workflows.length === 0 && !loading && (
          <MenuItem disabled>
            No published workflows available
          </MenuItem>
        )}
      </Select>
    </FormControl>
  );
};