/**
 * Saved Search Controller
 * Story 5.3: Advanced Component Search - AC #5
 *
 * HTTP request handlers for saved search endpoints.
 *
 * Note: req.user.id contains the username (not UUID) after auth middleware changes.
 * The service uses username as the user identifier.
 */

import { Request, Response, NextFunction } from 'express';
import { SavedSearchService } from '../services/saved-search.service';
import { prisma } from '../utils/prisma';
import {
  createSavedSearchSchema,
  updateSavedSearchSchema,
} from '../schemas/saved-search.schema';

const savedSearchService = new SavedSearchService(prisma);

/**
 * POST /api/v1/saved-searches
 * Create a new saved search
 */
export async function createSavedSearch(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createSavedSearchSchema.parse(req.body);
    const userId = req.user!.id;

    const savedSearch = await savedSearchService.createSavedSearch(
      userId,
      validatedData.name,
      validatedData.filters
    );

    res.status(201).json({
      success: true,
      data: savedSearch,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/saved-searches
 * Get all saved searches for the authenticated user
 */
export async function getSavedSearches(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    const savedSearches = await savedSearchService.getSavedSearches(userId);

    res.status(200).json({
      success: true,
      data: savedSearches,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/saved-searches/:id
 * Get a specific saved search
 */
export async function getSavedSearchById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const savedSearch = await savedSearchService.getSavedSearchById(id, userId);

    if (!savedSearch) {
      res.status(404).json({
        success: false,
        error: { message: 'Saved search not found' },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: savedSearch,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/v1/saved-searches/:id
 * Update a saved search
 */
export async function updateSavedSearch(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const validatedData = updateSavedSearchSchema.parse(req.body);

    const savedSearch = await savedSearchService.updateSavedSearch(
      id,
      userId,
      validatedData
    );

    res.status(200).json({
      success: true,
      data: savedSearch,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/saved-searches/:id
 * Delete a saved search
 */
export async function deleteSavedSearch(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    await savedSearchService.deleteSavedSearch(id, userId);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
