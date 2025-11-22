/**
 * Request Validation Middleware Integration Tests
 * Story 1.4: Core API Framework
 */

import request from 'supertest';
import { Router } from 'express';
import express from 'express';
import { validate } from '../../../src/middleware/validation.middleware';
import { exampleSchema } from '../../../src/schemas/example.schema';
import { errorHandler, notFoundHandler } from '../../../src/middleware/error.middleware';

// Create a test app with validation middleware
const createTestApp = () => {
  const app = express();
  app.use(express.json());

  const router = Router();
  router.post('/test', validate(exampleSchema), (req, res) => {
    res.status(200).json({ success: true, data: req.body });
  });

  app.use('/api/v1', router);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

describe('Validation Middleware', () => {
  let testApp: express.Application;

  beforeEach(() => {
    testApp = createTestApp();
  });

  describe('Valid Input', () => {
    it('should accept valid request body', async () => {
      const validData = {
        name: 'John Doe',
        email: 'john@example.com',
        age: 30,
      };

      const response = await request(testApp)
        .post('/api/v1/test')
        .send(validData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject(validData);
    });

    it('should accept valid request without optional fields', async () => {
      const validData = {
        name: 'Jane Doe',
        email: 'jane@example.com',
      };

      const response = await request(testApp)
        .post('/api/v1/test')
        .send(validData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Invalid Input', () => {
    it('should reject missing required fields', async () => {
      const invalidData = {
        email: 'test@example.com',
        // missing name
      };

      const response = await request(testApp)
        .post('/api/v1/test')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('Validation failed');
      expect(response.body.error.details).toHaveProperty('errors');
    });

    it('should reject invalid email format', async () => {
      const invalidData = {
        name: 'Test User',
        email: 'not-an-email',
      };

      const response = await request(testApp)
        .post('/api/v1/test')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'email',
            message: 'Invalid email address',
          }),
        ])
      );
    });

    it('should reject negative age', async () => {
      const invalidData = {
        name: 'Test User',
        email: 'test@example.com',
        age: -5,
      };

      const response = await request(testApp)
        .post('/api/v1/test')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should provide detailed validation errors', async () => {
      const invalidData = {
        name: '',
        email: 'invalid-email',
      };

      const response = await request(testApp)
        .post('/api/v1/test')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.error.details.errors).toHaveLength(2);
      expect(response.body.error.details.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'name' }),
          expect.objectContaining({ field: 'email' }),
        ])
      );
    });
  });
});
