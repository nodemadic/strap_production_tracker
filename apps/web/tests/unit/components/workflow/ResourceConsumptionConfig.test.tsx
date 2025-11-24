/**
 * Unit Tests for ResourceConsumptionConfig Component
 * Story 3.3: Task 17 - Frontend Unit Tests
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ResourceConsumptionConfig } from '@/components/workflow/ResourceConsumptionConfig';
import type { RequiredComponent, ConditionalConsumption } from '@shared/types/workflow';

const mockAvailableComponents = [
  { id: 'comp-1', name: 'Enclosure', sku: 'ENC-001' },
  { id: 'comp-2', name: 'PCB Board', sku: 'PCB-RESP-V2' },
  { id: 'comp-3', name: 'Cable Assembly', sku: 'CAB-100' },
];

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('ResourceConsumptionConfig', () => {
  const mockOnChange = vi.fn();

  beforeEach(() => {
    mockOnChange.mockClear();
  });

  it('renders with empty required components', () => {
    render(
      <ResourceConsumptionConfig
        requiredComponents={[]}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    expect(screen.getByText(/Resource Consumption Configuration/i)).toBeInTheDocument();
    expect(screen.getByText(/No required components configured/i)).toBeInTheDocument();
  });

  it('renders existing required components', () => {
    const requiredComponents: RequiredComponent[] = [
      { componentId: 'comp-1', quantity: 5, consumeOnComplete: true },
      { componentId: 'comp-2', quantity: 2, consumeOnComplete: false },
    ];

    render(
      <ResourceConsumptionConfig
        requiredComponents={requiredComponents}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    // Should have component selectors
    expect(screen.getAllByRole('button', { name: /component/i })).toHaveLength(2);
  });

  it('adds a new required component when Add Component is clicked', async () => {
    const user = userEvent.setup();

    render(
      <ResourceConsumptionConfig
        requiredComponents={[]}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    const addButton = screen.getByRole('button', { name: /Add Component/i });
    await user.click(addButton);

    expect(mockOnChange).toHaveBeenCalledWith(
      [{ componentId: '', quantity: 1, consumeOnComplete: true }],
      []
    );
  });

  it('removes a required component when delete is clicked', async () => {
    const user = userEvent.setup();
    const requiredComponents: RequiredComponent[] = [
      { componentId: 'comp-1', quantity: 5, consumeOnComplete: true },
      { componentId: 'comp-2', quantity: 2, consumeOnComplete: false },
    ];

    render(
      <ResourceConsumptionConfig
        requiredComponents={requiredComponents}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    const deleteButtons = screen.getAllByRole('button', { name: '' });
    const deleteButton = deleteButtons.find(btn => btn.querySelector('svg')?.getAttribute('data-testid') === 'DeleteIcon');

    if (deleteButton) {
      await user.click(deleteButton);
      expect(mockOnChange).toHaveBeenCalled();
    }
  });

  it('validates formula syntax for quantity field', async () => {
    const user = userEvent.setup();
    const requiredComponents: RequiredComponent[] = [
      { componentId: 'comp-1', quantity: 'quantity * 2', consumeOnComplete: true },
    ];

    render(
      <ResourceConsumptionConfig
        requiredComponents={requiredComponents}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    // Valid formula should not show error
    expect(screen.queryByText(/Invalid formula/i)).not.toBeInTheDocument();
  });

  it('shows formula icon for string quantity values', () => {
    const requiredComponents: RequiredComponent[] = [
      { componentId: 'comp-1', quantity: 'quantity * 2', consumeOnComplete: true },
    ];

    render(
      <ResourceConsumptionConfig
        requiredComponents={requiredComponents}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    // Should display formula icon
    expect(screen.getByTestId('FunctionsIcon')).toBeInTheDocument();
  });

  it('adds a conditional component when Add Conditional is clicked', async () => {
    const user = userEvent.setup();

    render(
      <ResourceConsumptionConfig
        requiredComponents={[]}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    const addConditionalButton = screen.getByRole('button', { name: /Add Conditional/i });
    await user.click(addConditionalButton);

    expect(mockOnChange).toHaveBeenCalledWith(
      [],
      [{ condition: '', componentId: '', quantity: 1 }]
    );
  });

  it('renders conditional components in accordions', () => {
    const conditionalComponents: ConditionalConsumption[] = [
      { condition: 'productLine == "Respiration"', componentId: 'comp-1', quantity: 2 },
      { condition: 'quantity > 10', componentId: 'comp-2', quantity: 5 },
    ];

    render(
      <ResourceConsumptionConfig
        requiredComponents={[]}
        conditionalComponents={conditionalComponents}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    expect(screen.getByText(/Condition 1:/i)).toBeInTheDocument();
    expect(screen.getByText(/Condition 2:/i)).toBeInTheDocument();
  });

  it('validates conditional expression syntax', () => {
    const conditionalComponents: ConditionalConsumption[] = [
      { condition: 'productLine == "Respiration"', componentId: 'comp-1', quantity: 1 },
    ];

    render(
      <ResourceConsumptionConfig
        requiredComponents={[]}
        conditionalComponents={conditionalComponents}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    // Valid condition should not show error
    expect(screen.queryByText(/Invalid formula/i)).not.toBeInTheDocument();
  });

  it('displays formula help text', () => {
    render(
      <ResourceConsumptionConfig
        requiredComponents={[]}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    expect(screen.getByText(/Formula Examples:/i)).toBeInTheDocument();
    expect(screen.getByText(/quantity \* 2/)).toBeInTheDocument();
  });

  it('updates component selection', async () => {
    const user = userEvent.setup();
    const requiredComponents: RequiredComponent[] = [
      { componentId: '', quantity: 1, consumeOnComplete: true },
    ];

    render(
      <ResourceConsumptionConfig
        requiredComponents={requiredComponents}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    const componentSelect = screen.getByLabelText(/Component/i);
    await user.click(componentSelect);

    const option = screen.getByText(/Enclosure \(ENC-001\)/i);
    await user.click(option);

    expect(mockOnChange).toHaveBeenCalledWith(
      [{ componentId: 'comp-1', quantity: 1, consumeOnComplete: true }],
      []
    );
  });

  it('toggles consumeOnComplete switch', async () => {
    const user = userEvent.setup();
    const requiredComponents: RequiredComponent[] = [
      { componentId: 'comp-1', quantity: 1, consumeOnComplete: false },
    ];

    render(
      <ResourceConsumptionConfig
        requiredComponents={requiredComponents}
        conditionalComponents={[]}
        onChange={mockOnChange}
        availableComponents={mockAvailableComponents}
      />
    );

    const consumeSwitch = screen.getByRole('checkbox', { name: /Consume/i });
    await user.click(consumeSwitch);

    expect(mockOnChange).toHaveBeenCalledWith(
      [{ componentId: 'comp-1', quantity: 1, consumeOnComplete: true }],
      []
    );
  });
});
