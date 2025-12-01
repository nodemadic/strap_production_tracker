import { Router } from 'express';
import healthRoutes from './health.routes';
import authRoutes from '../auth.routes';
import bootstrapRoutes from './bootstrap.routes';
import componentRoutes from './component.routes';
import pcbRoutes from './pcb.routes';
import inventoryRoutes from './inventory.routes';
import compatibilityRoutes from './compatibility.routes';
import workflowRoutes from './workflow.routes';
import strapRoutes from './strap.routes';
import strapSearchRoutes from './strap-search.routes';
import strapSignOutRoutes from './strap-sign-out.routes';
import savedSearchRoutes from './saved-search.routes';
import userRoutes from './user.routes';
import productionRoutes from './production.routes';
import standingInventoryRoutes from './standing-inventory.routes';
import orderRoutes from './order.routes';
import productLineRoutes from './productLine.routes';

const router = Router();

// Mount v1 routes
router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use(bootstrapRoutes); // Story 6.1: Bootstrap and seed routes
router.use(inventoryRoutes); // Mount inventory routes (includes both /components/:id/adjust and /inventory/* paths)
router.use(standingInventoryRoutes); // Mount standing inventory routes at /standing-inventory
router.use('/components', componentRoutes);
router.use('/pcbs', pcbRoutes);
router.use('/compatibility', compatibilityRoutes);
router.use('/workflows', workflowRoutes);
router.use('/straps', strapSignOutRoutes); // Story 5.7: Sign-out routes (must be before strapRoutes)
router.use('/straps', strapRoutes);
router.use('/straps/search', strapSearchRoutes);
router.use('/saved-searches', savedSearchRoutes);
router.use('/users', userRoutes);
router.use('/production', productionRoutes);
router.use('/orders', orderRoutes);
router.use('/product-lines', productLineRoutes);

// Root v1 endpoint
router.get('/', (_req, res) => {
  res.json({
    message: 'Strap Production Tracker API v1',
    version: '1.0.0',
    documentation: '/api-docs',
  });
});

export default router;
