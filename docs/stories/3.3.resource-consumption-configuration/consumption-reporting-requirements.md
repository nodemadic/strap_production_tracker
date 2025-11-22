# Consumption Reporting Requirements

For AC 7 (consumption reports):
- Aggregate planned consumption from workflow definitions
- Aggregate actual consumption from inventory adjustments (type: 'Consumption')
- Calculate variance: actual - planned
- Support filtering: by workflow, date range, component, strap
- Display metrics: total planned, total actual, variance %, components with highest variance
- Visualize trends over time using charts (Recharts library - add to package.json)

**Chart Library:** Install `recharts` package for data visualization
- Widely used React charting library
- Good TypeScript support
- Works well with Material-UI
