/**
 * Saved Search Service
 * Story 5.3: Advanced Component Search - AC #5
 *
 * Business logic for managing user saved searches.
 * Uses username as the user identifier (not UUID).
 */

import { PrismaClient } from '@prisma/client';
import { SavedSearch } from '@shared/types';
import { AppError } from '../utils/errors';
import { ensureUserExists } from './user.service';

interface SavedSearchFilters {
  componentFilters: string[];
  statusFilters?: string[];
}

export class SavedSearchService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new saved search for a user
   * Auto-creates User record if it doesn't exist
   */
  async createSavedSearch(
    username: string,
    name: string,
    filters: SavedSearchFilters
  ): Promise<SavedSearch> {
    // Ensure user exists in database (creates if needed)
    await ensureUserExists(username);

    // Check if user already has a search with this name
    const existing = await this.prisma.savedSearch.findUnique({
      where: {
        username_name: {
          username,
          name,
        },
      },
    });

    if (existing) {
      throw new AppError('A saved search with this name already exists', 400);
    }

    // Validate component IDs exist
    if (filters.componentFilters.length > 0) {
      const componentCount = await this.prisma.component.count({
        where: {
          id: { in: filters.componentFilters },
        },
      });

      if (componentCount !== filters.componentFilters.length) {
        throw new AppError('One or more component IDs are invalid', 400);
      }
    }

    const savedSearch = await this.prisma.savedSearch.create({
      data: {
        username,
        name,
        filters: filters as any,
      },
    });

    return this.mapToSavedSearch(savedSearch);
  }

  /**
   * Get all saved searches for a user
   */
  async getSavedSearches(username: string): Promise<SavedSearch[]> {
    const searches = await this.prisma.savedSearch.findMany({
      where: { username },
      orderBy: { updatedAt: 'desc' },
    });

    return searches.map(this.mapToSavedSearch);
  }

  /**
   * Get a specific saved search by ID
   */
  async getSavedSearchById(
    searchId: string,
    username: string
  ): Promise<SavedSearch | null> {
    const search = await this.prisma.savedSearch.findFirst({
      where: {
        id: searchId,
        username,
      },
    });

    return search ? this.mapToSavedSearch(search) : null;
  }

  /**
   * Update a saved search
   */
  async updateSavedSearch(
    searchId: string,
    username: string,
    updates: {
      name?: string;
      filters?: SavedSearchFilters;
    }
  ): Promise<SavedSearch> {
    // Check that the saved search exists and belongs to the user
    const existing = await this.prisma.savedSearch.findFirst({
      where: {
        id: searchId,
        username,
      },
    });

    if (!existing) {
      throw new AppError('Saved search not found', 404);
    }

    // If name is being changed, check for duplicates
    if (updates.name && updates.name !== existing.name) {
      const duplicate = await this.prisma.savedSearch.findUnique({
        where: {
          username_name: {
            username,
            name: updates.name,
          },
        },
      });

      if (duplicate) {
        throw new AppError('A saved search with this name already exists', 400);
      }
    }

    // Validate component IDs if filters are being updated
    if (updates.filters && updates.filters.componentFilters.length > 0) {
      const componentCount = await this.prisma.component.count({
        where: {
          id: { in: updates.filters.componentFilters },
        },
      });

      if (componentCount !== updates.filters.componentFilters.length) {
        throw new AppError('One or more component IDs are invalid', 400);
      }
    }

    const updatedSearch = await this.prisma.savedSearch.update({
      where: { id: searchId },
      data: {
        ...(updates.name && { name: updates.name }),
        ...(updates.filters && { filters: updates.filters as any }),
      },
    });

    return this.mapToSavedSearch(updatedSearch);
  }

  /**
   * Delete a saved search
   */
  async deleteSavedSearch(searchId: string, username: string): Promise<void> {
    // Check that the saved search exists and belongs to the user
    const existing = await this.prisma.savedSearch.findFirst({
      where: {
        id: searchId,
        username,
      },
    });

    if (!existing) {
      throw new AppError('Saved search not found', 404);
    }

    await this.prisma.savedSearch.delete({
      where: { id: searchId },
    });
  }

  /**
   * Map Prisma model to shared type
   */
  private mapToSavedSearch(prismaSearch: any): SavedSearch {
    const filters = prismaSearch.filters as SavedSearchFilters;
    return {
      id: prismaSearch.id,
      userId: prismaSearch.username, // Map username back to userId for API compatibility
      name: prismaSearch.name,
      filters: {
        componentFilters: filters.componentFilters,
        statusFilters: filters.statusFilters as any,
      },
      createdAt: prismaSearch.createdAt,
      updatedAt: prismaSearch.updatedAt,
    };
  }
}
