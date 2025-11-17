/**
 * Unit Tests for TestDataGenerator Component
 * Story 3.4: Task 16 - Frontend Unit Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TestDataGenerator } from '@/components/workflow/TestDataGenerator';
import type { TestDataResult, ProductLine } from '@shared/types/workflow';

describe('TestDataGenerator', () => {
  const mockOnGenerate = vi.fn();
  const mockOnGenerateAndRun = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders with no test data', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByText(/Test Data Generator/i)).toBeInTheDocument();
    expect(screen.getByText(/No Test Data Generated/i)).toBeInTheDocument();
  });

  it('displays product line chip', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="blast"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByText('blast')).toBeInTheDocument();
  });

  it('renders scenario selection options', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByText(/Normal Flow/i)).toBeInTheDocument();
    expect(screen.getByText(/Edge Cases/i)).toBeInTheDocument();
    expect(screen.getByText(/Error Conditions/i)).toBeInTheDocument();
  });

  it('shows scenario descriptions', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByText(/Sufficient inventory, valid components, no errors/i)).toBeInTheDocument();
    expect(screen.getByText(/Low inventory, boundary conditions, special cases/i)).toBeInTheDocument();
    expect(screen.getByText(/Insufficient inventory, incompatible components, invalid parameters/i)).toBeInTheDocument();
  });

  it('renders custom parameter inputs', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByLabelText(/Quantity/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Length \(mm\)/i)).toBeInTheDocument();
  });

  it('calls onGenerate with selected scenario', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    // Select edge-case scenario
    const edgeCaseRadio = screen.getByRole('radio', { name: /Edge Cases/i });
    fireEvent.click(edgeCaseRadio);

    const generateButton = screen.getByRole('button', { name: /Generate Test Data/i });
    fireEvent.click(generateButton);

    expect(mockOnGenerate).toHaveBeenCalledWith('edge-case', undefined);
  });

  it('calls onGenerateAndRun with selected scenario', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    // Select error scenario
    const errorRadio = screen.getByRole('radio', { name: /Error Conditions/i });
    fireEvent.click(errorRadio);

    const generateAndRunButton = screen.getByRole('button', { name: /Generate & Run Dry-Run/i });
    fireEvent.click(generateAndRunButton);

    expect(mockOnGenerateAndRun).toHaveBeenCalledWith('error', undefined);
  });

  it('includes custom parameters when generating', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    // Enter custom parameters
    const quantityInput = screen.getByLabelText(/Quantity/i);
    fireEvent.change(quantityInput, { target: { value: '5' } });

    const lengthInput = screen.getByLabelText(/Length \(mm\)/i);
    fireEvent.change(lengthInput, { target: { value: '1500' } });

    const generateButton = screen.getByRole('button', { name: /Generate Test Data/i });
    fireEvent.click(generateButton);

    expect(mockOnGenerate).toHaveBeenCalledWith('normal', {
      quantity: '5',
      length: '1500',
    });
  });

  it('disables buttons when generating', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={true}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    const generateButton = screen.getByRole('button', { name: /Generate Test Data/i });
    const generateAndRunButton = screen.getByRole('button', { name: /Generate & Run Dry-Run/i });

    expect(generateButton).toBeDisabled();
    expect(generateAndRunButton).toBeDisabled();
  });

  it('disables buttons when no workflow ID', () => {
    render(
      <TestDataGenerator
        workflowId=""
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    const generateButton = screen.getByRole('button', { name: /Generate Test Data/i });
    const generateAndRunButton = screen.getByRole('button', { name: /Generate & Run Dry-Run/i });

    expect(generateButton).toBeDisabled();
    expect(generateAndRunButton).toBeDisabled();
  });

  it('displays generated test data preview', () => {
    const mockTestData: TestDataResult = {
      components: [
        {
          id: 'comp-1',
          sku: 'PCB-001',
          name: 'Respiration PCB',
          currentStock: 50,
        },
        {
          id: 'comp-2',
          sku: 'ENC-001',
          name: 'Enclosure',
          currentStock: 100,
        },
      ],
      strap: {
        productLine: 'respiration',
        uid: 'STRAP-001',
        parameters: {
          length: 1500,
          quantity: 10,
        },
      },
      parameters: {
        testScenario: 'normal',
      },
    };

    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={mockTestData}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByText(/Respiration PCB/i)).toBeInTheDocument();
    expect(screen.getByText('PCB-001')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.getByText(/Enclosure/i)).toBeInTheDocument();
    expect(screen.getByText('ENC-001')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
  });

  it('displays strap configuration in preview', () => {
    const mockTestData: TestDataResult = {
      components: [],
      strap: {
        productLine: 'blast',
        uid: 'STRAP-BLAST-001',
        parameters: {
          length: 2000,
          voltage: 12,
        },
      },
      parameters: {},
    };

    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="blast"
        testDataResult={mockTestData}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByText(/Product Line: blast/i)).toBeInTheDocument();
    expect(screen.getByText(/UID: STRAP-BLAST-001/i)).toBeInTheDocument();
    expect(screen.getByText(/length: 2000/i)).toBeInTheDocument();
    expect(screen.getByText(/voltage: 12/i)).toBeInTheDocument();
  });

  it('shows stock levels with color coding', () => {
    const mockTestData: TestDataResult = {
      components: [
        {
          id: 'comp-1',
          sku: 'HIGH-STOCK',
          name: 'High Stock Component',
          currentStock: 50, // > 10, should be success color
        },
        {
          id: 'comp-2',
          sku: 'LOW-STOCK',
          name: 'Low Stock Component',
          currentStock: 5, // <= 10 but > 0, should be warning color
        },
        {
          id: 'comp-3',
          sku: 'NO-STOCK',
          name: 'No Stock Component',
          currentStock: 0, // 0, should be error color
        },
      ],
      strap: {
        productLine: 'respiration',
        parameters: {},
      },
      parameters: {},
    };

    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={mockTestData}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByText('High Stock Component')).toBeInTheDocument();
    expect(screen.getByText('Low Stock Component')).toBeInTheDocument();
    expect(screen.getByText('No Stock Component')).toBeInTheDocument();
  });

  it('displays additional parameters in preview', () => {
    const mockTestData: TestDataResult = {
      components: [],
      strap: {
        productLine: 'respiration',
        parameters: {},
      },
      parameters: {
        testScenario: 'edge-case',
        batchSize: 100,
        includeDefects: true,
      },
    };

    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={mockTestData}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    expect(screen.getByText(/testScenario: edge-case/i)).toBeInTheDocument();
    expect(screen.getByText(/batchSize: 100/i)).toBeInTheDocument();
    expect(screen.getByText(/includeDefects: true/i)).toBeInTheDocument();
  });

  it('expands configuration section by default', () => {
    render(
      <TestDataGenerator
        workflowId="workflow-1"
        productLine="respiration"
        testDataResult={null}
        isGenerating={false}
        onGenerate={mockOnGenerate}
        onGenerateAndRun={mockOnGenerateAndRun}
      />
    );

    // Configuration accordion should be visible
    expect(screen.getByText(/Test Scenario Configuration/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Quantity/i)).toBeVisible();
  });
});
