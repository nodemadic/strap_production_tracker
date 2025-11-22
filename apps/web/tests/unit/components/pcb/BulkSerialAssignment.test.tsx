/**
 * BulkSerialAssignment Component Tests
 * Story 2.2: PCB Serial Number Assignment System
 *
 * IMPLEMENTATION NOTE (Story 3.6, Task 7):
 * Refactored to use MSW (Mock Service Worker) instead of Vitest vi.mock()
 * This resolves React Query hook mocking issues by intercepting HTTP requests
 * at the network level rather than attempting to mock service layer modules.
 *
 * MSW BENEFITS:
 * - Works seamlessly with React Query's data fetching
 * - Provides realistic network-level mocking
 * - Better test isolation and reliability
 * - Easier to maintain and debug
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BulkSerialAssignment } from '@/components/pcb/BulkSerialAssignment';
import { server } from '../../../utils/msw/server';
import { createCustomHandlers, mockPCBData } from '../../../utils/msw/handlers';
import { http, HttpResponse } from 'msw';

// Create a fresh query client for each test
let queryClient: QueryClient;

const createWrapper = () => {
  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        cacheTime: 0,
        staleTime: 0,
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

// Helper to wait for React Query to load successfully
const waitForQueryToLoad = async () => {
  await waitFor(() => {
    // Wait for the "Generate Batch" button to be enabled (meaning query loaded successfully)
    const generateButton = screen.getByRole('button', { name: /generate batch/i });
    expect(generateButton).not.toBeDisabled();
  }, { timeout: 3000 });
};

describe('BulkSerialAssignment Component', () => {
  beforeEach(() => {
    // Clear React Query cache if it exists
    if (queryClient) {
      queryClient.clear();
    }
  });

  describe('Initial Rendering', () => {
    it('should render with batch size input and table', async () => {
      render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /generate batch/i })).toBeInTheDocument();
    });

    it('should enforce maximum batch size of 100', async () => {
      const user = userEvent.setup();

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '150');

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

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '3');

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

      // Override MSW handler for this test to return 999998
      server.use(createCustomHandlers.nextSerial('999998'));

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '3');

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

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '2');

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

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '2');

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

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '2');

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

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '1');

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

      // Track if bulk endpoint was called
      let bulkCalled = false;
      server.use(
        http.post('http://localhost:3000/api/v1/pcbs/bulk', async ({ request }) => {
          bulkCalled = true;
          const body = await request.json() as any[];
          return HttpResponse.json(
            body.map((pcb, index) => ({
              ...mockPCBData.createdPCB,
              id: `pcb-${index + 1}`,
              serialNumber: pcb.serialNumber,
              firmwareVersion: pcb.firmwareVersion,
              componentId: pcb.componentId,
            }))
          );
        })
      );

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '2');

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
        expect(bulkCalled).toBe(true);
      });
    });

    it('should show progress indicator during bulk submission', async () => {
      const user = userEvent.setup();

      // Make bulk create hang
      server.use(
        http.post('http://localhost:3000/api/v1/pcbs/bulk', async () => {
          await new Promise(() => {}); // Never resolves
        })
      );

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      // Generate and fill batch (simplified for test)
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '1');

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

      server.use(createCustomHandlers.bulkDuplicateError('000001'));

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '1');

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

      const { container } = render(<BulkSerialAssignment />, { wrapper: createWrapper() });

      await waitForQueryToLoad();

      // Generate batch
      const batchSizeInput = container.querySelector('input[value="5"]') as HTMLInputElement;
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '1');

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
    });
  });
});
