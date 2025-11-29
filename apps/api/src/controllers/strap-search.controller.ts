/**
 * Strap Search Controller
 * Story 5.3: Advanced Component Search
 *
 * HTTP request handlers for strap search endpoints
 */

import { Request, Response, NextFunction } from 'express';
import { StrapSearchService } from '../services/strap-search.service';
import { prisma } from '../utils/prisma';
import { strapSearchSchema } from '../schemas/strap-search.schema';

const strapSearchService = new StrapSearchService(prisma);

/**
 * POST /api/v1/straps/search
 * Search straps by component combinations
 * AC #7: Performance target <1 second for 10,000 records
 */
export async function searchStraps(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validatedData = strapSearchSchema.parse(req.body);

    // Execute search
    const result = await strapSearchService.searchStrapsOptimized(
      validatedData.componentFilters,
      validatedData.statusFilters,
      validatedData.limit,
      validatedData.offset
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/straps/search/export
 * Export search results to CSV
 * AC #4: CSV export functionality
 */
export async function exportSearchResults(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validatedData = strapSearchSchema.parse(req.body);

    // Generate CSV
    const csv = await strapSearchService.exportToCSV(
      validatedData.componentFilters,
      validatedData.statusFilters
    );

    // Set headers for CSV download
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="strap-search-export.csv"');
    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
}
