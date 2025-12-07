import React, { useMemo, useRef, useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Skeleton,
  Alert,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { productionService } from '@/services/api/productionService';
import { standingInventoryService } from '@/services/api/standingInventoryService';
import { workflowService } from '@/services/api/workflowService';
import StandingInventoryCard from './StandingInventoryCard';
import { StandingInventory, TrackingMode, SizeOption, SizeConfiguration, Workflow } from '@strap-tracker/shared/types';

/**
 * Story 4.5.4: Standing Inventory Section Component
 * AC #3: Standing Inventory section appears at top of Production page above workflow cards
 * AC #6: System supports configurable tracking: per size (S/M/L/XL) OR total across all sizes
 */

interface StandingInventorySectionProps {
  productLine?: string;
}

const StandingInventorySection: React.FC<StandingInventorySectionProps> = ({
  productLine,
}) => {
  // State to maintain consistent height after initial load
  const [minHeight, setMinHeight] = useState<number | undefined>(undefined);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Fetch standing inventory targets
  const {
    data: standingInventoryData = [],
    isLoading: isLoadingTargets,
    isError: isErrorTargets,
    error: errorTargets,
    refetch: refetchTargets,
  } = useQuery({
    queryKey: ['standingInventory', productLine],
    queryFn: () =>
      standingInventoryService.getAll({
        productLine,
        isActive: true,
      }),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch completed straps for actual counts
  const {
    data: completedData,
    isLoading: isLoadingCompleted,
    isError: isErrorCompleted,
    error: errorCompleted,
    refetch: refetchCompleted,
  } = useQuery({
    queryKey: ['completedInventory', productLine],
    queryFn: () =>
      productionService.getCompletedInventory({
        productType: productLine, // Filter by product line if provided
        limit: 1000, // Get all completed straps
      }),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch workflows to get size configurations
  const {
    data: workflows = [],
    isLoading: isLoadingWorkflows,
  } = useQuery({
    queryKey: ['workflows', 'published'],
    queryFn: () => workflowService.getWorkflows({ isActive: true }),
    refetchInterval: 60000, // Refresh every minute
  });

  const isLoading = isLoadingTargets || isLoadingCompleted || isLoadingWorkflows;
  const isError = isErrorTargets || isErrorCompleted;
  const error = errorTargets || errorCompleted;

  const refetch = () => {
    refetchTargets();
    refetchCompleted();
  };

  // Capture the height after the first successful load
  useEffect(() => {
    if (!isLoading && !hasLoadedOnce && contentRef.current) {
      const height = contentRef.current.offsetHeight;
      setMinHeight(height);
      setHasLoadedOnce(true);
    }
  }, [isLoading, hasLoadedOnce]);

  // Helper function to get sizes from workflow configuration
  const getSizesFromConfig = (config?: SizeConfiguration): string[] => {
    if (!config) return ['S', 'M', 'L']; // Default to standard

    switch (config.option) {
      case SizeOption.NoSizes:
        return ['One Size'];
      case SizeOption.Standard:
        return ['S', 'M', 'L'];
      case SizeOption.Extended:
        return ['XS', 'S', 'M', 'L', 'XL'];
      case SizeOption.Custom:
        return config.customSizes || [];
      default:
        return ['S', 'M', 'L'];
    }
  };

  // Merge standing inventory targets with actual completed counts
  const inventoryItems = useMemo<StandingInventory[]>(() => {
    // First, count completed straps by product type and size
    const completedCounts = new Map<string, number>();

    if (completedData?.items) {
      completedData.items.forEach(strap => {
        const productType = strap.productType || strap.workflowName || 'Unknown';
        const size = strap.size || 'N/A';
        const key = `${productType}-${size}`;
        completedCounts.set(key, (completedCounts.get(key) || 0) + 1);
      });
    }

    // If we have standing inventory targets, filter and normalize them
    if (standingInventoryData.length > 0) {
      // Build size configuration map from workflows
      const validSizes: Record<string, string[]> = {};

      workflows.forEach((workflow: Workflow) => {
        const sizes = getSizesFromConfig(workflow.sizeConfiguration);
        validSizes[workflow.name] = sizes;
        // Also map by product line if different
        if (workflow.productLine) {
          validSizes[workflow.productLine] = sizes;
        }
      });

      // Add fallback configurations for known product lines
      if (!validSizes['Respiration']) {
        validSizes['Respiration'] = ['S', 'M', 'L'];
      }
      if (!validSizes['Internal']) {
        validSizes['Internal'] = ['S', 'M', 'L'];
      }

      // Filter out invalid entries and ensure we only show the correct sizes
      const filteredItems = standingInventoryData.filter(item => {
        const validForProduct = validSizes[item.productLine];
        if (!validForProduct) return true; // Keep items if no configuration found

        // For size-based products, check if the size is valid
        if (item.trackingMode === TrackingMode.PER_SIZE) {
          return validForProduct.includes(item.size || '');
        }

        // For TOTAL tracking (One Size), it's valid if that's what's expected
        return validForProduct.includes('One Size');
      });

      // Map with actual counts
      const mappedItems = filteredItems.map(item => {
        const key = `${item.productLine}-${item.size || 'N/A'}`;
        const actualCount = completedCounts.get(key) || 0;

        return {
          ...item,
          currentCount: actualCount, // Use actual count from completed straps
        };
      });

      // Check if we need to add missing size configurations
      const existingKeys = new Set(mappedItems.map(item =>
        `${item.productLine}-${item.size || 'One Size'}`
      ));

      // Add missing configurations with default targets
      Object.entries(validSizes).forEach(([productLine, sizes]) => {
        sizes.forEach(size => {
          const key = `${productLine}-${size}`;
          if (!existingKeys.has(key)) {
            const actualCount = completedCounts.get(`${productLine}-${size === 'One Size' ? 'N/A' : size}`) || 0;
            mappedItems.push({
              id: key,
              productLine,
              targetCount: 10, // Default target
              currentCount: actualCount,
              trackingMode: size === 'One Size' ? TrackingMode.TOTAL : TrackingMode.PER_SIZE,
              size: size === 'One Size' ? null : size,
              isActive: true,
              createdAt: new Date(),
              updatedAt: new Date(),
            });
          }
        });
      });

      return mappedItems;
    }

    // Fallback: Create default standing inventory items based on workflows
    const items: StandingInventory[] = [];

    // Build product configurations from workflows
    const productConfigs: { name: string; sizes: string[]; target: number }[] = [];

    workflows.forEach((workflow: Workflow) => {
      const sizes = getSizesFromConfig(workflow.sizeConfiguration);
      const productName = workflow.productLine || workflow.name;

      // Avoid duplicates
      if (!productConfigs.find(c => c.name === productName)) {
        productConfigs.push({
          name: productName,
          sizes,
          target: 10, // Default target
        });
      }
    });

    // Add defaults if no workflows found
    if (productConfigs.length === 0) {
      productConfigs.push(
        { name: 'Respiration', sizes: ['S', 'M', 'L'], target: 10 },
        { name: 'Internal', sizes: ['S', 'M', 'L'], target: 10 }
      );
    }

    productConfigs.forEach(config => {
      config.sizes.forEach(size => {
        const key = `${config.name}-${size === 'One Size' ? 'N/A' : size}`;
        const currentCount = completedCounts.get(key) || 0;

        items.push({
          id: `${config.name}-${size}`,
          productLine: config.name,
          targetCount: config.target,
          currentCount,
          trackingMode: size === 'One Size' ? TrackingMode.TOTAL : TrackingMode.PER_SIZE,
          size: size === 'One Size' ? null : size,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      });
    });

    return items;
  }, [standingInventoryData, completedData, workflows]);

  // Group inventory items by product line
  const groupedInventory = inventoryItems.reduce<Record<string, StandingInventory[]>>(
    (acc, item) => {
      if (!acc[item.productLine]) {
        acc[item.productLine] = [];
      }
      acc[item.productLine].push(item);
      return acc;
    },
    {}
  );

  // Sort inventory within each group (sizes in order XS, S, M, L, XL, then One Size/Total)
  const sortInventory = (items: StandingInventory[]): StandingInventory[] => {
    const sizeOrder = ['XS', 'S', 'M', 'L', 'XL'];
    return items.sort((a, b) => {
      // TOTAL tracking mode (One Size) comes last
      if (a.trackingMode === 'TOTAL') return 1;
      if (b.trackingMode === 'TOTAL') return -1;

      // Sort by size order (XS, S, M, L, XL)
      const aIndex = a.size ? sizeOrder.indexOf(a.size) : -1;
      const bIndex = b.size ? sizeOrder.indexOf(b.size) : -1;

      if (aIndex === -1 && bIndex === -1) return 0;
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;

      return aIndex - bIndex;
    });
  };

  const handleInventoryUpdate = () => {
    refetch();
  };

  // Loading state with skeletons - maintains height after first load
  if (isLoading && !hasLoadedOnce) {
    return (
      <Paper ref={contentRef} sx={{ p: 1.5, mb: 2, minHeight }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
          Completed Straps Inventory
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} variant="rectangular" width={100} height={70} />
          ))}
        </Box>
      </Paper>
    );
  }

  // Error state - maintains height after first load
  if (isError && !hasLoadedOnce) {
    return (
      <Paper ref={contentRef} sx={{ p: 1.5, mb: 2, minHeight }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
          Completed Straps Inventory
        </Typography>
        <Alert severity="error" sx={{ py: 0.5 }}>
          Failed to load inventory: {error instanceof Error ? error.message : 'Unknown error'}
        </Alert>
      </Paper>
    );
  }

  // Empty state - maintains height after first load
  if (inventoryItems.length === 0 && !hasLoadedOnce) {
    return (
      <Paper ref={contentRef} sx={{ p: 1.5, mb: 2, minHeight }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
          Completed Straps Inventory
        </Typography>
        <Alert severity="info" sx={{ py: 0.5 }}>
          No completed straps found. Complete production workflows to see inventory here.
        </Alert>
      </Paper>
    );
  }

  return (
    <Paper ref={contentRef} sx={{ p: 1.5, mb: 2, minHeight, position: 'relative' }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
        Completed Straps Inventory
      </Typography>

      {/* Show loading overlay during refresh if already loaded once */}
      {isLoading && hasLoadedOnce && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            bgcolor: 'rgba(255, 255, 255, 0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1,
            borderRadius: 1,
          }}
        >
          <Box sx={{ display: 'flex', gap: 1 }}>
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} variant="rectangular" width={100} height={70} />
            ))}
          </Box>
        </Box>
      )}

      {/* Show error overlay during refresh if already loaded once */}
      {isError && hasLoadedOnce && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            bgcolor: 'rgba(255, 255, 255, 0.9)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1,
            borderRadius: 1,
          }}
        >
          <Alert severity="error" sx={{ maxWidth: '80%' }}>
            Refresh failed: {error instanceof Error ? error.message : 'Unknown error'}
          </Alert>
        </Box>
      )}

      {/* Show empty state if no items after loading */}
      {inventoryItems.length === 0 && hasLoadedOnce && !isLoading && (
        <Alert severity="info" sx={{ py: 0.5 }}>
          No completed straps found. Complete production workflows to see inventory here.
        </Alert>
      )}

      {/* Render all workflows in a single horizontal scrollable container */}
      {inventoryItems.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            gap: 2,
            overflowX: 'auto',
            pb: 0.5,
            '&::-webkit-scrollbar': {
              height: 6,
            },
            '&::-webkit-scrollbar-track': {
              bgcolor: 'grey.200',
              borderRadius: 1,
            },
            '&::-webkit-scrollbar-thumb': {
              bgcolor: 'grey.400',
              borderRadius: 1,
              '&:hover': {
                bgcolor: 'grey.500',
              },
            },
          }}
        >
          {/* Render each workflow group side by side */}
          {Object.entries(groupedInventory).map(([productLineName, items], index) => (
          <Box
            key={productLineName}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              flexShrink: 0,
              borderRight: index < Object.keys(groupedInventory).length - 1 ? '1px solid' : 'none',
              borderColor: 'divider',
              pr: index < Object.keys(groupedInventory).length - 1 ? 1.5 : 0,
              mr: index < Object.keys(groupedInventory).length - 1 ? 1.5 : 0,
            }}
          >
            {/* Product line header */}
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                mb: 0.5,
                fontWeight: 500,
                textAlign: 'center',
                minHeight: '16px'
              }}
            >
              {productLineName}
            </Typography>

            {/* Cards for this workflow */}
            <Box
              sx={{
                display: 'flex',
                gap: 1,
                flexWrap: 'nowrap',
              }}
            >
              {sortInventory(items).map((item) => (
                <Box
                  key={item.id}
                  sx={{
                    flexShrink: 0,
                    minWidth: 100,
                    maxWidth: 120,
                  }}
                >
                  <StandingInventoryCard
                    inventory={item}
                    onUpdate={handleInventoryUpdate}
                    compact={true}
                  />
                </Box>
              ))}
            </Box>
          </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
};

export default StandingInventorySection;