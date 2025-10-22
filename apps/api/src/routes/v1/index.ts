import { Router } from 'express';
import healthRoutes from './health.routes';
import authRoutes from '../auth.routes';
import componentRoutes from './component.routes';
import pcbRoutes from './pcb.routes';
import inventoryRoutes from './inventory.routes';

const router = Router();

// Mount v1 routes
router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use(inventoryRoutes); // Mount inventory routes (includes both /components/:id/adjust and /inventory/* paths)
router.use('/components', componentRoutes);
router.use('/pcbs', pcbRoutes);

// Root v1 endpoint
router.get('/', (_req, res) => {
  res.json({
    message: 'Strap Production Tracker API v1',
    version: '1.0.0',
    documentation: '/api-docs',
  });
});

export default router;
