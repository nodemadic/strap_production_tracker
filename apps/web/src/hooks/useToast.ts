import { useCallback } from 'react';

/**
 * Hook for displaying toast notifications
 * Simple implementation using console for now
 * TODO: Integrate with proper notification system (notistack or MUI Snackbar)
 */
export const useToast = () => {
  const showSuccess = useCallback((message: string) => {
    console.log(`✅ SUCCESS: ${message}`);
    // TODO: Show actual toast notification
  }, []);

  const showError = useCallback((message: string) => {
    console.error(`❌ ERROR: ${message}`);
    // TODO: Show actual toast notification
  }, []);

  const showWarning = useCallback((message: string) => {
    console.warn(`⚠️ WARNING: ${message}`);
    // TODO: Show actual toast notification
  }, []);

  const showInfo = useCallback((message: string) => {
    console.info(`ℹ️ INFO: ${message}`);
    // TODO: Show actual toast notification
  }, []);

  return {
    showSuccess,
    showError,
    showWarning,
    showInfo,
  };
};