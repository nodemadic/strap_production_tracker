# Security and Performance

## Security Requirements

**Frontend Security:**
- CSP Headers: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' wss: https://api.straptracker.com`
- XSS Prevention: React's automatic escaping, DOMPurify for user-generated content, input validation with Zod schemas
- Secure Storage: JWT in memory with refresh token in httpOnly cookie, no sensitive data in localStorage

**Backend Security:**
- Input Validation: Zod schemas on all endpoints, SQL injection prevention via Prisma parameterized queries
- Rate Limiting: 100 req/min per user, 20 req/min for auth endpoints, WebSocket connection limits
- CORS Policy: Strict origin validation, credentials support for production domains only

**Authentication Security:**
- Token Storage: Access token in memory (15 min expiry), refresh token in httpOnly cookie (7 days)
- Session Management: Redis session store with sliding expiration, device fingerprinting for anomaly detection
- Password Policy: Minimum 8 characters, complexity requirements, bcrypt with 12 salt rounds

## Performance Optimization

**Frontend Performance:**
- Bundle Size Target: < 250KB initial JS, < 100KB initial CSS
- Loading Strategy: Code splitting by route, lazy loading for modals/heavy components, progressive image loading
- Caching Strategy: Cache-first for static assets (1 year), stale-while-revalidate for API responses, optimistic UI updates

**Backend Performance:**
- Response Time Target: p50 < 100ms, p95 < 500ms, p99 < 1s
- Database Optimization: Connection pooling (10 connections), prepared statements, strategic indexes, query result caching
- Caching Strategy: Redis for session data, 5-minute cache for inventory levels, invalidation on updates
