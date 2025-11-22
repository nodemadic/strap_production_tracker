/**
 * API Documentation Routes
 * Serves Swagger UI with OpenAPI specification
 */

import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { readFileSync } from 'fs';
import { join } from 'path';
import YAML from 'yaml';

const router = Router();

// Load OpenAPI specification
const openApiPath = join(__dirname, '../openapi.yaml');
const openApiContent = readFileSync(openApiPath, 'utf8');
const openApiSpec = YAML.parse(openApiContent);

// Serve Swagger UI
router.use('/', swaggerUi.serve);
router.get('/', swaggerUi.setup(openApiSpec, {
  customSiteTitle: 'Strap Tracker API Documentation',
  customCss: '.swagger-ui .topbar { display: none }',
}));

export default router;
