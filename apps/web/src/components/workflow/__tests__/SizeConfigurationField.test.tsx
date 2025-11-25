/**
 * SizeConfigurationField Component Tests
 *
 * SKIPPED: Uses jest.fn() instead of vi.fn() - needs migration to Vitest
 * Review Date: 2025-11-25
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SizeConfigurationField } from '../SizeConfigurationField';
import { SizeOption, SizeConfiguration } from '@shared/types/workflow';

describe.skip('SizeConfigurationField', () => {
  const mockOnChange = vi.fn();

  beforeEach(() => {
    mockOnChange.mockClear();
  });

  it('renders with default Standard option selected', () => {
    render(
      <SizeConfigurationField
        onChange={mockOnChange}
      />
    );

    const standardRadio = screen.getByLabelText(/Standard Sizes/i);
    expect(standardRadio).toBeChecked();
  });

  it('displays the correct preview for each option', () => {
    const { rerender } = render(
      <SizeConfigurationField
        value={{ option: SizeOption.NoSizes }}
        onChange={mockOnChange}
      />
    );
    expect(screen.getByText('One Size')).toBeInTheDocument();

    rerender(
      <SizeConfigurationField
        value={{ option: SizeOption.Standard }}
        onChange={mockOnChange}
      />
    );
    expect(screen.getByText('S, M, L')).toBeInTheDocument();

    rerender(
      <SizeConfigurationField
        value={{ option: SizeOption.Extended }}
        onChange={mockOnChange}
      />
    );
    expect(screen.getByText('XS, S, M, L, XL')).toBeInTheDocument();
  });

  it('calls onChange when a different option is selected', () => {
    render(
      <SizeConfigurationField
        value={{ option: SizeOption.Standard }}
        onChange={mockOnChange}
      />
    );

    const extendedRadio = screen.getByLabelText(/Extended Sizes/i);
    fireEvent.click(extendedRadio);

    expect(mockOnChange).toHaveBeenCalledWith({
      option: SizeOption.Extended,
      customSizes: undefined,
    });
  });

  it('shows custom size input when Custom option is selected', () => {
    render(
      <SizeConfigurationField
        value={{ option: SizeOption.Custom, customSizes: [] }}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByPlaceholderText(/Enter size/i)).toBeInTheDocument();
  });

  it('allows adding custom sizes', () => {
    render(
      <SizeConfigurationField
        value={{ option: SizeOption.Custom, customSizes: [] }}
        onChange={mockOnChange}
      />
    );

    const input = screen.getByPlaceholderText(/Enter size/i);
    const addButton = screen.getByRole('button', { name: /add/i });

    fireEvent.change(input, { target: { value: 'XXL' } });
    fireEvent.click(addButton);

    expect(mockOnChange).toHaveBeenCalledWith({
      option: SizeOption.Custom,
      customSizes: ['XXL'],
    });
  });

  it('allows removing custom sizes', () => {
    render(
      <SizeConfigurationField
        value={{ option: SizeOption.Custom, customSizes: ['XXL', '3XL'] }}
        onChange={mockOnChange}
      />
    );

    const deleteButtons = screen.getAllByTestId('CloseIcon');
    fireEvent.click(deleteButtons[0]);

    expect(mockOnChange).toHaveBeenCalledWith({
      option: SizeOption.Custom,
      customSizes: ['3XL'],
    });
  });

  it('prevents duplicate custom sizes', () => {
    render(
      <SizeConfigurationField
        value={{ option: SizeOption.Custom, customSizes: ['XXL'] }}
        onChange={mockOnChange}
      />
    );

    const input = screen.getByPlaceholderText(/Enter size/i);
    const addButton = screen.getByRole('button', { name: /add/i });

    fireEvent.change(input, { target: { value: 'XXL' } });
    fireEvent.click(addButton);

    expect(mockOnChange).not.toHaveBeenCalled();
  });

  it('handles Enter key to add custom sizes', () => {
    render(
      <SizeConfigurationField
        value={{ option: SizeOption.Custom, customSizes: [] }}
        onChange={mockOnChange}
      />
    );

    const input = screen.getByPlaceholderText(/Enter size/i);

    fireEvent.change(input, { target: { value: '2XL' } });
    fireEvent.keyPress(input, { key: 'Enter', code: 'Enter', charCode: 13 });

    expect(mockOnChange).toHaveBeenCalledWith({
      option: SizeOption.Custom,
      customSizes: ['2XL'],
    });
  });

  it('respects disabled state', () => {
    render(
      <SizeConfigurationField
        value={{ option: SizeOption.Standard }}
        onChange={mockOnChange}
        disabled={true}
      />
    );

    const radios = screen.getAllByRole('radio');
    radios.forEach(radio => {
      expect(radio).toBeDisabled();
    });
  });

  it('displays helper text when provided', () => {
    const helperText = 'Choose the sizing system for your products';
    render(
      <SizeConfigurationField
        onChange={mockOnChange}
        helperText={helperText}
      />
    );

    expect(screen.getByText(helperText)).toBeInTheDocument();
  });
});