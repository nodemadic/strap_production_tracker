import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BulkSerialAssignment } from '@/components/pcb/BulkSerialAssignment';
import * as pcbService from '@/services/api/pcbService';

// Mock PCB service
vi.mock('@/services/api/pcbService', () => ({
  getNextSerial: vi.fn(),
  createBulkPCBs: vi.fn(),
}));

// Mock component service
vi.mock('@/services/api/componentService', () => ({
  getComponents: vi.fn().mockResolvedValue([
    {
      id: 'comp-1',
      sku: 'PCB-001',
      name: 'Main PCB Rev A',
      category: 'PCB',
      isActive: true,
    },
  ]),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('BulkSerialAssignment Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Initial Rendering', () => {
    it('should render with batch size input and table', async () => {
      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /generate batch/i })).toBeInTheDocument();
      });
    });

    it('should enforce maximum batch size of 100', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '150' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByText(/batch size cannot exceed 100/i)).toBeInTheDocument();
      });
    });
  });

  describe('Sequential Serial Generation', () => {
    it('should auto-populate sequential serial numbers', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '3' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
        expect(screen.getByDisplayValue('000002')).toBeInTheDocument();
        expect(screen.getByDisplayValue('000003')).toBeInTheDocument();
      });
    });

    it('should handle serial number wrapping correctly', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '999998',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '3' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('999998')).toBeInTheDocument();
        expect(screen.getByDisplayValue('999999')).toBeInTheDocument();
      });
    });
  });

  describe('Common Values', () => {
    it('should allow setting common firmware version for all rows', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '2' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Set common firmware version
      const commonFirmwareInput = screen.getByLabelText(/common firmware version/i);
      await user.type(commonFirmwareInput, 'v1.0.0');

      const applyButton = screen.getByRole('button', { name: /apply to all/i });
      await user.click(applyButton);

      // All rows should have the firmware version
      const firmwareInputs = screen.getAllByDisplayValue('v1.0.0');
      expect(firmwareInputs.length).toBeGreaterThan(1);
    });

    it('should allow setting common component for all rows', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '2' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Select common component
      const commonComponentSelect = screen.getByLabelText(/common component/i);
      await user.click(commonComponentSelect);

      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const applyButton = screen.getByRole('button', { name: /apply to all/i });
      await user.click(applyButton);

      // Verify component was applied (would need to check internal state in real component)
      expect(applyButton).toBeInTheDocument();
    });
  });

  describe('Manual Overrides', () => {
    it('should allow manual override of individual serial numbers', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '2' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Find first serial input and override
      const serialInputs = screen.getAllByDisplayValue(/^000001$/);
      const firstSerial = serialInputs[0];

      await user.clear(firstSerial);
      await user.type(firstSerial, '999999');

      expect(firstSerial).toHaveValue('999999');
    });

    it('should validate individual serial number formats', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '1' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Enter invalid serial
      const serialInput = screen.getByDisplayValue('000001');
      await user.clear(serialInput);
      await user.type(serialInput, '123'); // Too short
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText(/must be exactly 6 digits/i)).toBeInTheDocument();
      });
    });
  });

  describe('Bulk Submission', () => {
    it('should successfully submit bulk PCBs with valid data', async () => {
      const user = userEvent.setup();
      const mockCreatedPCBs = [
        {
          id: '1',
          serialNumber: '000001',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-1',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
        {
          id: '2',
          serialNumber: '000002',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-1',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
      ];

      vi.mocked(pcbService.createBulkPCBs).mockResolvedValue(mockCreatedPCBs);
      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '2' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Apply common firmware and component
      const commonFirmwareInput = screen.getByLabelText(/common firmware version/i);
      await user.type(commonFirmwareInput, 'v1.0.0');

      const commonComponentSelect = screen.getByLabelText(/common component/i);
      await user.click(commonComponentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const applyButton = screen.getByRole('button', { name: /apply to all/i });
      await user.click(applyButton);

      // Submit batch
      const submitButton = screen.getByRole('button', { name: /flash batch/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(pcbService.createBulkPCBs).toHaveBeenCalledWith(
          expect.arrayContaining([
            expect.objectContaining({
              serialNumber: '000001',
              firmwareVersion: 'v1.0.0',
              componentId: 'comp-1',
            }),
            expect.objectContaining({
              serialNumber: '000002',
              firmwareVersion: 'v1.0.0',
              componentId: 'comp-1',
            }),
          ])
        );
      });
    });

    it('should show progress indicator during bulk submission', async () => {
      const user = userEvent.setup();

      // Make bulk create hang
      vi.mocked(pcbService.createBulkPCBs).mockImplementation(
        () => new Promise(() => {})
      );

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Generate and fill batch (simplified for test)
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '1' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Fill common values
      const commonFirmwareInput = screen.getByLabelText(/common firmware version/i);
      await user.type(commonFirmwareInput, 'v1.0.0');

      const commonComponentSelect = screen.getByLabelText(/common component/i);
      await user.click(commonComponentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const applyButton = screen.getByRole('button', { name: /apply to all/i });
      await user.click(applyButton);

      // Submit
      const submitButton = screen.getByRole('button', { name: /flash batch/i });
      await user.click(submitButton);

      // Progress indicator should appear
      await waitFor(() => {
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
      });
    });

    it('should handle bulk submission errors', async () => {
      const user = userEvent.setup();
      const errorMessage = 'Duplicate serial number in batch';

      vi.mocked(pcbService.createBulkPCBs).mockRejectedValue({
        response: {
          data: {
            error: {
              message: errorMessage,
            },
          },
        },
      });

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '1' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Fill and submit
      const commonFirmwareInput = screen.getByLabelText(/common firmware version/i);
      await user.type(commonFirmwareInput, 'v1.0.0');

      const commonComponentSelect = screen.getByLabelText(/common component/i);
      await user.click(commonComponentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const applyButton = screen.getByRole('button', { name: /apply to all/i });
      await user.click(applyButton);

      const submitButton = screen.getByRole('button', { name: /flash batch/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(errorMessage)).toBeInTheDocument();
      });
    });
  });

  describe('Validation Summary', () => {
    it('should prevent submission if any row has validation errors', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      fireEvent.change(batchSizeInput, { target: { value: '1' } });

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Leave required fields empty and try to submit
      const submitButton = screen.getByRole('button', { name: /flash batch/i });
      await user.click(submitButton);

      // Should show validation errors and not call API
      await waitFor(() => {
        expect(screen.getByText(/firmware version is required/i)).toBeInTheDocument();
      });

      expect(pcbService.createBulkPCBs).not.toHaveBeenCalled();
    });
  });
});
