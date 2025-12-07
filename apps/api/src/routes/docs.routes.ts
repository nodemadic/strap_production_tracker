/**
 * API Documentation Routes
 * Serves Swagger UI with OpenAPI specification
 *
 * Note: In Lambda environments, the OpenAPI file may not be bundled.
 * This route will return a fallback message in that case.
 */

import { Router, Request, Response } from 'express';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const router = Router();

// Try to load OpenAPI specification (may not exist in Lambda)
let openApiSpec: object | null = null;
let loadError: string | null = null;

try {
  const openApiPath = join(__dirname, '../openapi.yaml');

  if (existsSync(openApiPath)) {
    // Dynamic imports to avoid bundling issues
    const YAML = require('yaml');
    const openApiContent = readFileSync(openApiPath, 'utf8');
    openApiSpec = YAML.parse(openApiContent);
  } else {
    loadError = 'OpenAPI specification file not found. API docs unavailable in this environment.';
  }
} catch (error) {
  loadError = `Failed to load API documentation: ${error instanceof Error ? error.message : String(error)}`;
}

// Only set up swagger if spec loaded successfully
if (openApiSpec) {
  try {
    const swaggerUi = require('swagger-ui-express');
    router.use('/', swaggerUi.serve);
    router.get('/', swaggerUi.setup(openApiSpec, {
      customSiteTitle: 'Strap Tracker API Documentation',
      customCss: '.swagger-ui .topbar { display: none }',
    }));
  } catch (error) {
    loadError = `Failed to set up Swagger UI: ${error instanceof Error ? error.message : String(error)}`;
  }
}

// Fallback handler if docs couldn't be loaded
if (loadError) {
  router.get('/', (_req: Request, res: Response) => {
    res.status(503).json({
      error: 'API Documentation Unavailable',
      message: loadError,
      hint: 'API docs are available in local development. For production, use the API directly.',
    });
  });
}

export default router;
