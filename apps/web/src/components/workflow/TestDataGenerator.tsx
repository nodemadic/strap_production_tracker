/**
 * Test Data Generator Component
 * Story 3.4: Workflow Validation and Testing (AC #3)
 * Generate test data for workflow simulation
 */

import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  FormControl,
  FormLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  TextField,
  Card,
  CardContent,
  Alert,
  AlertTitle,
  Chip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  PlayArrow as PlayArrowIcon,
  Science as ScienceIcon,
  Inventory as InventoryIcon,
  Settings as SettingsIcon,
} from '@mui/icons-material';
import type { TestDataResult, ProductLine } from '@shared/types/workflow';

interface TestDataGeneratorProps {
  workflowId: string;
  productLine: ProductLine;
  testDataResult: TestDataResult | null;
  isGenerating: boolean;
  onGenerate: (scenario: 'normal' | 'edge-case' | 'error', parameters?: Record<string, any>) => void;
  onGenerateAndRun: (scenario: 'normal' | 'edge-case' | 'error', parameters?: Record<string, any>) => void;
}

export const TestDataGenerator: React.FC<TestDataGeneratorProps> = ({
  workflowId,
  productLine,
  testDataResult,
  isGenerating,
  onGenerate,
  onGenerateAndRun,
}) => {
  const [scenario, setScenario] = useState<'normal' | 'edge-case' | 'error'>('normal');
  const [customParameters, setCustomParameters] = useState<Record<string, string>>({});
  const [expandedSection, setExpandedSection] = useState<string | false>('config');

  const handleAccordionChange = (panel: string) => (_event: React.SyntheticEvent, isExpanded: boolean) => {
    setExpandedSection(isExpanded ? panel : false);
  };

  const handleParameterChange = (key: string, value: string) => {
    setCustomParameters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleGenerate = () => {
    const params = Object.keys(customParameters).length > 0 ? customParameters : undefined;
    onGenerate(scenario, params);
  };

  const handleGenerateAndRun = () => {
    const params = Object.keys(customParameters).length > 0 ? customParameters : undefined;
    onGenerateAndRun(scenario, params);
  };

  const getScenarioDescription = (scenarioType: string) => {
    switch (scenarioType) {
      case 'normal':
        return 'Sufficient inventory, valid components, no errors';
      case 'edge-case':
        return 'Low inventory, boundary conditions, special cases';
      case 'error':
        return 'Insufficient inventory, incompatible components, invalid parameters';
      default:
        return '';
    }
  };

  const renderTestDataPreview = () => {
    if (!testDataResult) {
      return (
        <Alert severity="info">
          <AlertTitle>No Test Data Generated</AlertTitle>
          Select a scenario and click "Generate Test Data" to preview.
        </Alert>
      );
    }

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Components Preview */}
        <Accordion defaultExpanded>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <InventoryIcon color="primary" />
              <Typography>Components ({testDataResult.components.length})</Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>SKU</TableCell>
                    <TableCell>Name</TableCell>
                    <TableCell align="right">Stock</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {testDataResult.components.map((component) => (
                    <TableRow key={component.id}>
                      <TableCell>{component.sku}</TableCell>
                      <TableCell>{component.name}</TableCell>
                      <TableCell align="right">
                        <Chip
                          label={component.currentStock}
                          size="small"
                          color={component.currentStock > 10 ? 'success' : component.currentStock > 0 ? 'warning' : 'error'}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </AccordionDetails>
        </Accordion>

        {/* Strap Configuration Preview */}
        <Accordion>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SettingsIcon color="primary" />
              <Typography>Strap Configuration</Typography>
            </Box>
          </AccordionSummary>
          <AccordionDetails>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Chip label={`Product Line: ${testDataResult.strap.productLine}`} />
                {testDataResult.strap.uid && <Chip label={`UID: ${testDataResult.strap.uid}`} />}
              </Box>
              {testDataResult.strap.parameters && Object.keys(testDataResult.strap.parameters).length > 0 && (
                <Box>
                  <Typography variant="body2" fontWeight="medium" gutterBottom>
                    Parameters:
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {Object.entries(testDataResult.strap.parameters).map(([key, value]) => (
                      <Chip key={key} label={`${key}: ${value}`} size="small" variant="outlined" />
                    ))}
                  </Box>
                </Box>
              )}
            </Box>
          </AccordionDetails>
        </Accordion>

        {/* Additional Parameters */}
        {testDataResult.parameters && Object.keys(testDataResult.parameters).length > 0 && (
          <Accordion>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ScienceIcon color="primary" />
                <Typography>Additional Parameters</Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {Object.entries(testDataResult.parameters).map(([key, value]) => (
                  <Chip key={key} label={`${key}: ${value}`} variant="outlined" />
                ))}
              </Box>
            </AccordionDetails>
          </Accordion>
        )}
      </Box>
    );
  };

  return (
    <Paper elevation={2} sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" fontWeight="bold">
          Test Data Generator
        </Typography>
        <Chip label={productLine} color="primary" />
      </Box>

      {/* Configuration */}
      <Accordion expanded={expandedSection === 'config'} onChange={handleAccordionChange('config')}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography>Test Scenario Configuration</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Scenario Selection */}
            <FormControl component="fieldset">
              <FormLabel component="legend">Test Scenario</FormLabel>
              <RadioGroup value={scenario} onChange={(e) => setScenario(e.target.value as typeof scenario)}>
                <FormControlLabel
                  value="normal"
                  control={<Radio />}
                  label={
                    <Box>
                      <Typography variant="body2" fontWeight="medium">
                        Normal Flow
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {getScenarioDescription('normal')}
                      </Typography>
                    </Box>
                  }
                />
                <FormControlLabel
                  value="edge-case"
                  control={<Radio />}
                  label={
                    <Box>
                      <Typography variant="body2" fontWeight="medium">
                        Edge Cases
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {getScenarioDescription('edge-case')}
                      </Typography>
                    </Box>
                  }
                />
                <FormControlLabel
                  value="error"
                  control={<Radio />}
                  label={
                    <Box>
                      <Typography variant="body2" fontWeight="medium">
                        Error Conditions
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {getScenarioDescription('error')}
                      </Typography>
                    </Box>
                  }
                />
              </RadioGroup>
            </FormControl>

            {/* Custom Parameters */}
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Custom Parameters (Optional)
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <TextField
                  label="Quantity"
                  type="number"
                  size="small"
                  value={customParameters.quantity || ''}
                  onChange={(e) => handleParameterChange('quantity', e.target.value)}
                  placeholder="e.g., 10"
                />
                <TextField
                  label="Length (mm)"
                  type="number"
                  size="small"
                  value={customParameters.length || ''}
                  onChange={(e) => handleParameterChange('length', e.target.value)}
                  placeholder="e.g., 1500"
                />
              </Box>
            </Box>

            {/* Action Buttons */}
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Button
                variant="outlined"
                startIcon={isGenerating ? <CircularProgress size={20} /> : <ScienceIcon />}
                onClick={handleGenerate}
                disabled={isGenerating || !workflowId}
              >
                Generate Test Data
              </Button>
              <Button
                variant="contained"
                color="primary"
                startIcon={isGenerating ? <CircularProgress size={20} color="inherit" /> : <PlayArrowIcon />}
                onClick={handleGenerateAndRun}
                disabled={isGenerating || !workflowId}
              >
                Generate & Run Dry-Run
              </Button>
            </Box>
          </Box>
        </AccordionDetails>
      </Accordion>

      {/* Test Data Preview */}
      <Box sx={{ mt: 3 }}>{renderTestDataPreview()}</Box>
    </Paper>
  );
};

export default TestDataGenerator;
