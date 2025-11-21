import { Request, Response } from 'express';
import standingInventoryService from '../services/standing-inventory.service';
import {
  createStandingInventorySchema,
  updateStandingInventorySchema,
  adjustInventorySchema,
  getAllStandingInventorySchema
} from '../schemas/standing-inventory.schema';
import { logger } from '../utils/logger';

/**
 * Story 4.5.4: Standing Inventory Controller
 * AC #8: Engineers see "Edit" button on inventory items; clicking opens modal dialog for count adjustment
 * AC #9: Non-engineer roles can view but not modify standing inventory
 * AC #10: Modal dialog allows setting current count and target count with save/cancel actions
 */

class StandingInventoryController {
  /**
   * GET /api/v1/standing-inventory
   * Fetch all standing inventory items (all roles)
   */
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      // Validate query parameters
      const { query } = getAllStandingInventorySchema.parse({ query: req.query });

      const items = await standingInventoryService.getAll(query);

      res.json({
        success: true,
        data: items
      });
    } catch (error) {
      logger.error('Error fetching standing inventory:', error);

      if (error instanceof Error && error.name === 'ZodError') {
        res.status(400).json({
          success: false,
          error: 'Invalid query parameters',
          details: error
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: 'Failed to fetch standing inventory'
      });
    }
  }

  /**
   * GET /api/v1/standing-inventory/:id
   * Fetch specific standing inventory item (all roles)
   */
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const item = await standingInventoryService.getById(id);

      if (!item) {
        res.status(404).json({
          success: false,
          error: 'Standing inventory item not found'
        });
        return;
      }

      res.json({
        success: true,
        data: item
      });
    } catch (error) {
      logger.error(`Error fetching standing inventory item ${req.params.id}:`, error);

      res.status(500).json({
        success: false,
        error: 'Failed to fetch standing inventory item'
      });
    }
  }

  /**
   * POST /api/v1/standing-inventory
   * Create new standing inventory target (Engineer/Admin only)
   */
  async create(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const { body } = createStandingInventorySchema.parse({ body: req.body });

      const item = await standingInventoryService.create(body);

      res.status(201).json({
        success: true,
        data: item
      });
    } catch (error) {
      logger.error('Error creating standing inventory:', error);

      if (error instanceof Error) {
        if (error.name === 'ZodError') {
          res.status(400).json({
            success: false,
            error: 'Invalid request data',
            details: error
          });
          return;
        }

        if (error.message.includes('already exists')) {
          res.status(409).json({
            success: false,
            error: error.message
          });
          return;
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create standing inventory'
      });
    }
  }

  /**
   * PUT /api/v1/standing-inventory/:id
   * Update standing inventory counts (Engineer/Admin only)
   */
  async updateCounts(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      // Validate request body
      const { body } = updateStandingInventorySchema.parse({ body: req.body });

      // Get user ID from request (set by auth middleware)
      const userId = (req as any).user?.id;

      const item = await standingInventoryService.updateCounts(
        id,
        body.currentCount,
        body.targetCount,
        userId,
        body.reason
      );

      res.json({
        success: true,
        data: item
      });
    } catch (error) {
      logger.error(`Error updating standing inventory ${req.params.id}:`, error);

      if (error instanceof Error) {
        if (error.name === 'ZodError') {
          res.status(400).json({
            success: false,
            error: 'Invalid request data',
            details: error
          });
          return;
        }

        if (error.message.includes('not found')) {
          res.status(404).json({
            success: false,
            error: error.message
          });
          return;
        }

        if (error.message.includes('not active')) {
          res.status(400).json({
            success: false,
            error: error.message
          });
          return;
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to update standing inventory'
      });
    }
  }

  /**
   * POST /api/v1/standing-inventory/:id/adjust
   * Adjust standing inventory count by delta (Engineer/Admin only)
   */
  async adjustCount(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      // Validate request body
      const { body } = adjustInventorySchema.parse({ body: req.body });

      // Get user ID from request (set by auth middleware)
      const userId = (req as any).user?.id;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'User authentication required for inventory adjustment'
        });
        return;
      }

      const item = await standingInventoryService.adjustCount(
        id,
        body.delta,
        userId,
        body.reason
      );

      res.json({
        success: true,
        data: item
      });
    } catch (error) {
      logger.error(`Error adjusting standing inventory ${req.params.id}:`, error);

      if (error instanceof Error) {
        if (error.name === 'ZodError') {
          res.status(400).json({
            success: false,
            error: 'Invalid request data',
            details: error
          });
          return;
        }

        if (error.message.includes('not found')) {
          res.status(404).json({
            success: false,
            error: error.message
          });
          return;
        }

        if (error.message.includes('not active')) {
          res.status(400).json({
            success: false,
            error: error.message
          });
          return;
        }

        if (error.message.includes('negative count')) {
          res.status(400).json({
            success: false,
            error: error.message
          });
          return;
        }
      }

      res.status(500).json({
        success: false,
        error: 'Failed to adjust standing inventory'
      });
    }
  }

  /**
   * DELETE /api/v1/standing-inventory/:id
   * Deactivate standing inventory item (Engineer/Admin only)
   */
  async deactivate(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const item = await standingInventoryService.deactivate(id);

      res.json({
        success: true,
        data: item
      });
    } catch (error) {
      logger.error(`Error deactivating standing inventory ${req.params.id}:`, error);

      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          error: 'Standing inventory item not found'
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: 'Failed to deactivate standing inventory'
      });
    }
  }
}

export default new StandingInventoryController();