/**
 * Product Line Create Page
 * Story 5.4: Product Line Management
 *
 * AC #1: CRUD Operations - Create new product line
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
} from '@mui/material';
import { ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import { useCreateProductLine } from '@/hooks/useProductLines';
import { ProductLineForm } from '@/components/productLine/ProductLineForm';
import { getApiErrorMessage } from '@/utils/errors';
import type { CreateProductLineRequest, UpdateProductLineRequest } from '@shared/types';

export const ProductLineCreate: React.FC = () => {
  const navigate = useNavigate();
  const createMutation = useCreateProductLine();

  const handleCreate = async (data: CreateProductLineRequest | UpdateProductLineRequest) => {
    const result = await createMutation.mutateAsync(data as CreateProductLineRequest);
    navigate(`/product-lines/${result.id}`);
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/product-lines')}
          sx={{ mb: 2 }}
        >
          Back to Product Lines
        </Button>
        <Typography variant="h4" component="h1">
          Create New Product Line
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Define a new product line for organizing workflows and tracking inventory
        </Typography>
      </Box>

      {/* Form */}
      <Box sx={{ maxWidth: 800 }}>
        <ProductLineForm
          onSubmit={handleCreate}
          isSubmitting={createMutation.isPending}
          error={
            createMutation.error
              ? getApiErrorMessage(createMutation.error, 'Failed to create product line')
              : null
          }
          mode="create"
        />
      </Box>
    </Box>
  );
};

export default ProductLineCreate;
