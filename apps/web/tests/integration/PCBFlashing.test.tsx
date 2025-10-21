import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PCBFlashingPage from '@/pages/Inventory/PCBFlashing';
import * as pcbService from '@/services/api/pcbService';
import * as componentService from '@/services/api/componentService';

// Mock services
vi.mock('@/services/api/pcbService', () => ({
  getNextSerial: vi.fn(),
  createPCB: vi.fn(),
  createBulkPCBs: vi.fn(),
}));

vi.mock('@/services/api/componentService', () => ({
  getComponents: vi.fn(),
}));

const mockComponents = [
  {
    id: 'comp-1',
    sku: 'PCB-001',
    name: 'Main PCB Rev A',
    category: 'PCB',
    unitOfMeasure: 'ea',
    currentStock: 100,
    reorderThreshold: 20,
    isActive: true,
    createdAt: '2025-10-21T00:00:00Z',
    updatedAt: '2025-10-21T00:00:00Z',
  },
  {
    id: 'comp-2',
    sku: 'PCB-002',
    name: 'Main PCB Rev B',
    category: 'PCB',
    unitOfMeasure: 'ea',
    currentStock: 50,
    reorderThreshold: 10,
    isActive: true,
    createdAt: '2025-10-21T00:00:00Z',
    updatedAt: '2025-10-21T00:00:00Z',
  },
];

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
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{children}</BrowserRouter>
    </QueryClientProvider>
  );
};

describe('PCB Flashing Page Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(componentService.getComponents).mockResolvedValue(mockComponents);
  });

  describe('Page Load and Navigation', () => {
    it('should fetch next serial number on page load', async () => {
      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000042',
      });

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(pcbService.getNextSerial).toHaveBeenCalled();
        expect(screen.getByDisplayValue('000042')).toBeInTheDocument();
      });
    });

    it('should render both Single and Bulk tabs', async () => {
      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /single/i })).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /bulk/i })).toBeInTheDocument();
      });
    });

    it('should switch between Single and Bulk modes', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /single/i })).toBeInTheDocument();
      });

      const bulkTab = screen.getByRole('tab', { name: /bulk/i });
      await user.click(bulkTab);

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });
    });
  });

  describe('Single PCB Registration Workflow', () => {
    it('should complete full single PCB registration workflow', async () => {
      const user = userEvent.setup();

      const mockCreatedPCB = {
        id: 'pcb-1',
        serialNumber: '000042',
        firmwareVersion: 'v2.1.0',
        componentId: 'comp-1',
        status: 'Flashed' as const,
        flashedAt: '2025-10-21T10:30:00Z',
        flashedBy: 'user-123',
        createdAt: '2025-10-21T10:30:00Z',
        updatedAt: '2025-10-21T10:30:00Z',
      };

      vi.mocked(pcbService.getNextSerial)
        .mockResolvedValueOnce({ serialNumber: '000042' })
        .mockResolvedValueOnce({ serialNumber: '000043' }); // After creation

      vi.mocked(pcbService.createPCB).mockResolvedValue(mockCreatedPCB);

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      // Wait for page to load
      await waitFor(() => {
        expect(screen.getByDisplayValue('000042')).toBeInTheDocument();
      });

      // Fill in firmware version
      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v2.1.0');

      // Select component
      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);

      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      // Submit form
      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      // Verify API was called correctly
      await waitFor(() => {
        expect(pcbService.createPCB).toHaveBeenCalledWith({
          serialNumber: '000042',
          firmwareVersion: 'v2.1.0',
          componentId: 'comp-1',
        });
      });

      // Verify success message appears
      await waitFor(() => {
        expect(screen.getByText(/successfully registered PCB/i)).toBeInTheDocument();
      });

      // Verify form resets with new serial number
      await waitFor(() => {
        expect(screen.getByDisplayValue('000043')).toBeInTheDocument();
      });
    });

    it('should create PCB with suggested serial number', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const mockCreatedPCB = {
        id: 'pcb-1',
        serialNumber: '000001',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-1',
        status: 'Flashed' as const,
        flashedAt: '2025-10-21T00:00:00Z',
        flashedBy: 'user-123',
        createdAt: '2025-10-21T00:00:00Z',
        updatedAt: '2025-10-21T00:00:00Z',
      };

      vi.mocked(pcbService.createPCB).mockResolvedValue(mockCreatedPCB);

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Use suggested serial (don't change it)
      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(pcbService.createPCB).toHaveBeenCalledWith(
          expect.objectContaining({
            serialNumber: '000001',
          })
        );
      });
    });

    it('should create PCB with manually entered serial number', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const mockCreatedPCB = {
        id: 'pcb-1',
        serialNumber: '999999',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-1',
        status: 'Flashed' as const,
        flashedAt: '2025-10-21T00:00:00Z',
        flashedBy: 'user-123',
        createdAt: '2025-10-21T00:00:00Z',
        updatedAt: '2025-10-21T00:00:00Z',
      };

      vi.mocked(pcbService.createPCB).mockResolvedValue(mockCreatedPCB);

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Manually enter different serial
      const serialInput = screen.getByLabelText(/serial number/i);
      await user.clear(serialInput);
      await user.type(serialInput, '999999');

      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(pcbService.createPCB).toHaveBeenCalledWith(
          expect.objectContaining({
            serialNumber: '999999',
          })
        );
      });
    });

    it('should prevent duplicate serial numbers', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const duplicateError = {
        response: {
          status: 409,
          data: {
            error: {
              message: 'Serial number 000001 already exists',
            },
          },
        },
      };

      vi.mocked(pcbService.createPCB).mockRejectedValue(duplicateError);

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      // Verify error message is displayed
      await waitFor(() => {
        expect(screen.getByText(/serial number 000001 already exists/i)).toBeInTheDocument();
      });
    });

    it('should validate serial number format before submission', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Enter invalid serial
      const serialInput = screen.getByLabelText(/serial number/i);
      await user.clear(serialInput);
      await user.type(serialInput, '123'); // Too short

      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      // Validation error should prevent API call
      await waitFor(() => {
        expect(screen.getByText(/must be exactly 6 digits/i)).toBeInTheDocument();
      });

      expect(pcbService.createPCB).not.toHaveBeenCalled();
    });
  });

  describe('Bulk PCB Registration Workflow', () => {
    it('should complete full bulk PCB registration workflow', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000100',
      });

      const mockCreatedPCBs = [
        {
          id: 'pcb-1',
          serialNumber: '000100',
          firmwareVersion: 'v3.0.0',
          componentId: 'comp-2',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
        {
          id: 'pcb-2',
          serialNumber: '000101',
          firmwareVersion: 'v3.0.0',
          componentId: 'comp-2',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
        {
          id: 'pcb-3',
          serialNumber: '000102',
          firmwareVersion: 'v3.0.0',
          componentId: 'comp-2',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
      ];

      vi.mocked(pcbService.createBulkPCBs).mockResolvedValue(mockCreatedPCBs);

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      // Switch to bulk tab
      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /bulk/i })).toBeInTheDocument();
      });

      const bulkTab = screen.getByRole('tab', { name: /bulk/i });
      await user.click(bulkTab);

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Enter batch size
      const batchSizeInput = screen.getByLabelText(/batch size/i);
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '3');

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      // Verify sequential serials generated
      await waitFor(() => {
        expect(screen.getByDisplayValue('000100')).toBeInTheDocument();
        expect(screen.getByDisplayValue('000101')).toBeInTheDocument();
        expect(screen.getByDisplayValue('000102')).toBeInTheDocument();
      });

      // Set common firmware version
      const commonFirmwareInput = screen.getByLabelText(/common firmware version/i);
      await user.type(commonFirmwareInput, 'v3.0.0');

      // Set common component
      const commonComponentSelect = screen.getByLabelText(/common component/i);
      await user.click(commonComponentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev B/i);
      await user.click(pcbOption);

      // Apply common values
      const applyButton = screen.getByRole('button', { name: /apply to all/i });
      await user.click(applyButton);

      // Submit batch
      const submitButton = screen.getByRole('button', { name: /flash batch/i });
      await user.click(submitButton);

      // Verify bulk API call
      await waitFor(() => {
        expect(pcbService.createBulkPCBs).toHaveBeenCalledWith([
          {
            serialNumber: '000100',
            firmwareVersion: 'v3.0.0',
            componentId: 'comp-2',
          },
          {
            serialNumber: '000101',
            firmwareVersion: 'v3.0.0',
            componentId: 'comp-2',
          },
          {
            serialNumber: '000102',
            firmwareVersion: 'v3.0.0',
            componentId: 'comp-2',
          },
        ]);
      });

      // Verify success message
      await waitFor(() => {
        expect(screen.getByText(/successfully registered 3 PCBs/i)).toBeInTheDocument();
      });
    });

    it('should handle bulk validation errors', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const bulkError = {
        response: {
          status: 400,
          data: {
            error: {
              message: 'Duplicate serial number in batch: 000001',
            },
          },
        },
      };

      vi.mocked(pcbService.createBulkPCBs).mockRejectedValue(bulkError);

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      // Switch to bulk tab
      const bulkTab = screen.getByRole('tab', { name: /bulk/i });
      await user.click(bulkTab);

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Generate batch
      const batchSizeInput = screen.getByLabelText(/batch size/i);
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '2');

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

      // Submit and expect error
      const submitButton = screen.getByRole('button', { name: /flash batch/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/duplicate serial number in batch/i)).toBeInTheDocument();
      });
    });

    it('should enforce batch size limit of 100 PCBs', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      const bulkTab = screen.getByRole('tab', { name: /bulk/i });
      await user.click(bulkTab);

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      const batchSizeInput = screen.getByLabelText(/batch size/i);
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '150');

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByText(/batch size cannot exceed 100/i)).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle network errors gracefully', async () => {
      const user = userEvent.setup();

      vi.mocked(pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      const networkError = {
        message: 'Network error',
      };

      vi.mocked(pcbService.createPCB).mockRejectedValue(networkError);

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/failed to register PCB/i)).toBeInTheDocument();
      });
    });

    it('should display error when next serial fetch fails', async () => {
      vi.mocked(pcbService.getNextSerial).mockRejectedValue(
        new Error('Database connection failed')
      );

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/failed to load next serial/i)).toBeInTheDocument();
      });
    });
  });
});
