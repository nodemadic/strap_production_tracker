# Monitoring and Observability

## Monitoring Stack
- **Frontend Monitoring:** CloudWatch RUM (Real User Monitoring)
- **Backend Monitoring:** CloudWatch Logs, CloudWatch Metrics, X-Ray for tracing
- **Error Tracking:** CloudWatch Logs Insights for error aggregation
- **Performance Monitoring:** CloudWatch Dashboard with custom metrics

## Key Metrics

**Frontend Metrics:**
- Core Web Vitals (LCP, FID, CLS)
- JavaScript error rate
- API response times
- User interaction events
- WebSocket connection stability

**Backend Metrics:**
- Request rate by endpoint
- Error rate (4xx, 5xx)
- Response time (p50, p95, p99)
- Database query performance
- WebSocket concurrent connections
- Component inventory levels
- Production throughput (straps/hour)
