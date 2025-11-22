import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SerialAssignment } from '@/components/pcb/SerialAssignment';
import * as pcbService from '@/services/api/pcbService';

// Mock PCB service
vi.mock('@/services/api/pcbService', () => ({
  pcbService: {
    getNextSerial: vi.fn(),
    createPCB: vi.fn(),
  },
}));

// Mock component service for component dropdown
vi.mock('@/services/api/componentService', () => ({
  componentService: {
    getComponents: vi.fn().mockResolvedValue([
      {
        id: 'comp-1',
        sku: 'PCB-001',
        name: 'Main PCB Rev A',
        category: 'PCB',
        isActive: true,
      },
      {
        id: 'comp-2',
        sku: 'PCB-002',
        name: 'Main PCB Rev B',
        category: 'PCB',
        isActive: true,
      },
    ]),
  },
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

describe('SerialAssignment Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Initial Rendering', () => {
    it('should render component with loading state while fetching next serial', () => {
      vi.mocked(pcbService.pcbService.getNextSerial).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<SerialAssignment />, { wrapper: createWrapper() });

      expect(screen.getByText(/loading next serial/i)).toBeInTheDocument();
    });

    it('should display next suggested serial number after fetch', async () => {
      vi.mocked(pcbService.pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000042',
      });

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/suggested serial/i)).toBeInTheDocument();
        expect(screen.getByDisplayValue('000042')).toBeInTheDocument();
      });
    });

    it('should render all form fields', async () => {
      vi.mocked(pcbService.pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/firmware version/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/component/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /flash & register/i })).toBeInTheDocument();
      });
    });

    it('should display format hint for serial number', async () => {
      vi.mocked(pcbService.pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/6 digits, zero-padded/i)).toBeInTheDocument();
      });
    });
  });

  describe('Serial Number Validation', () => {
    beforeEach(() => {
      vi.mocked(pcbService.pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });
    });

    it('should validate serial number format on input', async () => {
      const user = userEvent.setup();

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
      });

      const serialInput = screen.getByLabelText(/serial number/i);

      // Enter invalid serial (too short)
      await user.clear(serialInput);
      await user.type(serialInput, '123');
      await user.tab(); // Blur to trigger validation

      await waitFor(() => {
        expect(screen.getByText(/must be exactly 6 digits/i)).toBeInTheDocument();
      });
    });

    it('should accept valid 6-digit serial numbers', async () => {
      const user = userEvent.setup();

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
      });

      const serialInput = screen.getByLabelText(/serial number/i);

      await user.clear(serialInput);
      await user.type(serialInput, '123456');
      await user.tab();

      // No error should appear
      await waitFor(() => {
        expect(screen.queryByText(/must be exactly 6 digits/i)).not.toBeInTheDocument();
      });
    });

    it('should reject serial numbers with non-numeric characters', async () => {
      const user = userEvent.setup();

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
      });

      const serialInput = screen.getByLabelText(/serial number/i);

      await user.clear(serialInput);
      await user.type(serialInput, '12345a');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText(/must be exactly 6 digits/i)).toBeInTheDocument();
      });
    });

    it('should auto-pad serial numbers less than 6 digits on blur', async () => {
      const user = userEvent.setup();

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
      });

      const serialInput = screen.getByLabelText(/serial number/i);

      await user.clear(serialInput);
      await user.type(serialInput, '42');
      await user.tab();

      await waitFor(() => {
        expect(serialInput).toHaveValue('000042');
      });
    });
  });

  describe('Form Submission', () => {
    beforeEach(() => {
      vi.mocked(pcbService.pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });
    });

    it('should successfully submit form with valid data', async () => {
      const user = userEvent.setup();
      const mockCreatedPCB = {
        id: '1',
        serialNumber: '000001',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-1',
        status: 'Flashed' as const,
        flashedAt: '2025-10-21T00:00:00Z',
        flashedBy: 'user-123',
        createdAt: '2025-10-21T00:00:00Z',
        updatedAt: '2025-10-21T00:00:00Z',
      };

      vi.mocked(pcbService.pcbService.createPCB).mockResolvedValue(mockCreatedPCB);

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
      });

      // Fill in firmware version
      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      // Select component
      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);

      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      // Submit form
      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(pcbService.createPCB).toHaveBeenCalledWith({
          serialNumber: '000001',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-1',
        });
      });
    });

    it('should display validation errors for required fields', async () => {
      const user = userEvent.setup();

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /flash & register/i })).toBeInTheDocument();
      });

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/firmware version is required/i)).toBeInTheDocument();
        expect(screen.getByText(/component is required/i)).toBeInTheDocument();
      });
    });

    it('should handle API errors and display error message', async () => {
      const user = userEvent.setup();
      const errorMessage = 'Serial number already exists';

      vi.mocked(pcbService.pcbService.createPCB).mockRejectedValue({
        response: {
          data: {
            error: {
              message: errorMessage,
            },
          },
        },
      });

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
      });

      // Fill in all required fields
      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      // Submit form
      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(errorMessage)).toBeInTheDocument();
      });
    });

    it('should disable submit button while submitting', async () => {
      const user = userEvent.setup();

      // Make create hang to test loading state
      vi.mocked(pcbService.pcbService.createPCB).mockImplementation(
        () => new Promise(() => {})
      );

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
      });

      // Fill in required fields
      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      // Submit form
      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      // Button should be disabled during submission
      await waitFor(() => {
        expect(submitButton).toBeDisabled();
      });
    });

    it('should reset form after successful submission', async () => {
      const user = userEvent.setup();
      const onSuccess = vi.fn();
      const mockCreatedPCB = {
        id: '1',
        serialNumber: '000001',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-1',
        status: 'Flashed' as const,
        flashedAt: '2025-10-21T00:00:00Z',
        flashedBy: 'user-123',
        createdAt: '2025-10-21T00:00:00Z',
        updatedAt: '2025-10-21T00:00:00Z',
      };

      vi.mocked(pcbService.pcbService.createPCB).mockResolvedValue(mockCreatedPCB);
      vi.mocked(pcbService.pcbService.getNextSerial)
        .mockResolvedValueOnce({ serialNumber: '000001' })
        .mockResolvedValueOnce({ serialNumber: '000002' }); // Next serial after creation

      render(<SerialAssignment onSuccess={onSuccess} />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByLabelText(/serial number/i)).toBeInTheDocument();
      });

      // Fill and submit form
      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalledWith(mockCreatedPCB);
      });

      // Form should reset to new next serial
      await waitFor(() => {
        expect(screen.getByDisplayValue('000002')).toBeInTheDocument();
      });
    });
  });

  describe('User Experience', () => {
    beforeEach(() => {
      vi.mocked(pcbService.pcbService.getNextSerial).mockResolvedValue({
        serialNumber: '000001',
      });
    });

    it('should allow manual override of suggested serial', async () => {
      const user = userEvent.setup();

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      const serialInput = screen.getByLabelText(/serial number/i);
      await user.clear(serialInput);
      await user.type(serialInput, '999999');

      expect(serialInput).toHaveValue('999999');
    });

    it('should show error state when fetching next serial fails', async () => {
      vi.mocked(pcbService.pcbService.getNextSerial).mockRejectedValue(
        new Error('Failed to fetch')
      );

      render(<SerialAssignment />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/failed to load next serial/i)).toBeInTheDocument();
      });
    });
  });
});
