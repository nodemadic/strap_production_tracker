/**
 * SST Monitoring Stack
 *
 * Story 6.5.8: Monitoring Stack
 *
 * Creates:
 * - CloudWatch Dashboard with Lambda/SQS metrics
 * - CloudWatch Alarms for error rates and DLQ messages
 * - SNS Topic for alarm notifications
 * - Cost Budgets ($5 warning, $20 limit) for production
 */

import { readerFunction } from './Api';
import { writerFunction, dlq } from './Writer';
import * as aws from '@pulumi/aws';

// SNS Topic for alarm notifications
export const alertsTopic = new sst.aws.SnsTopic('AlertsTopic');

// CloudWatch Dashboard
// Note: SST v3 doesn't have a native Dashboard construct, so we use Pulumi AWS provider
export const dashboard = new aws.cloudwatch.Dashboard('StrapTrackerDashboard', {
  dashboardName: $interpolate`strap-tracker-${$app.stage}`,
  dashboardBody: $interpolate`{
    "widgets": [
      {
        "type": "metric",
        "x": 0,
        "y": 0,
        "width": 12,
        "height": 6,
        "properties": {
          "title": "Lambda Invocations",
          "metrics": [
            ["AWS/Lambda", "Invocations", "FunctionName", "${readerFunction.name}"],
            ["AWS/Lambda", "Invocations", "FunctionName", "${writerFunction.name}"]
          ],
          "period": 300,
          "stat": "Sum",
          "region": "us-east-1"
        }
      },
      {
        "type": "metric",
        "x": 12,
        "y": 0,
        "width": 12,
        "height": 6,
        "properties": {
          "title": "Lambda Errors",
          "metrics": [
            ["AWS/Lambda", "Errors", "FunctionName", "${readerFunction.name}"],
            ["AWS/Lambda", "Errors", "FunctionName", "${writerFunction.name}"]
          ],
          "period": 300,
          "stat": "Sum",
          "region": "us-east-1"
        }
      },
      {
        "type": "metric",
        "x": 0,
        "y": 6,
        "width": 12,
        "height": 6,
        "properties": {
          "title": "Lambda Duration",
          "metrics": [
            ["AWS/Lambda", "Duration", "FunctionName", "${readerFunction.name}", {"stat": "p50"}],
            ["AWS/Lambda", "Duration", "FunctionName", "${readerFunction.name}", {"stat": "p99"}],
            ["AWS/Lambda", "Duration", "FunctionName", "${writerFunction.name}", {"stat": "p50"}],
            ["AWS/Lambda", "Duration", "FunctionName", "${writerFunction.name}", {"stat": "p99"}]
          ],
          "period": 300,
          "region": "us-east-1"
        }
      },
      {
        "type": "metric",
        "x": 12,
        "y": 6,
        "width": 12,
        "height": 6,
        "properties": {
          "title": "SQS DLQ Messages",
          "metrics": [
            ["AWS/SQS", "ApproximateNumberOfMessagesVisible", "QueueName", "${dlq.name}"]
          ],
          "period": 300,
          "stat": "Maximum",
          "region": "us-east-1"
        }
      }
    ]
  }`,
});

// Lambda Error Rate Alarm - Reader
export const readerErrorAlarm = new aws.cloudwatch.MetricAlarm('ReaderErrorAlarm', {
  alarmName: $interpolate`strap-tracker-${$app.stage}-reader-errors`,
  alarmDescription: 'Reader Lambda error rate exceeds threshold',
  metricName: 'Errors',
  namespace: 'AWS/Lambda',
  dimensions: {
    FunctionName: readerFunction.name,
  },
  statistic: 'Sum',
  period: 300,
  evaluationPeriods: 2,
  threshold: 1,
  comparisonOperator: 'GreaterThanOrEqualToThreshold',
  treatMissingData: 'notBreaching',
  alarmActions: [alertsTopic.arn],
  okActions: [alertsTopic.arn],
});

// Lambda Error Rate Alarm - Writer
export const writerErrorAlarm = new aws.cloudwatch.MetricAlarm('WriterErrorAlarm', {
  alarmName: $interpolate`strap-tracker-${$app.stage}-writer-errors`,
  alarmDescription: 'Writer Lambda error rate exceeds threshold',
  metricName: 'Errors',
  namespace: 'AWS/Lambda',
  dimensions: {
    FunctionName: writerFunction.name,
  },
  statistic: 'Sum',
  period: 300,
  evaluationPeriods: 2,
  threshold: 1,
  comparisonOperator: 'GreaterThanOrEqualToThreshold',
  treatMissingData: 'notBreaching',
  alarmActions: [alertsTopic.arn],
  okActions: [alertsTopic.arn],
});

// DLQ Message Alarm - triggers when any message lands in DLQ
export const dlqAlarm = new aws.cloudwatch.MetricAlarm('DLQAlarm', {
  alarmName: $interpolate`strap-tracker-${$app.stage}-dlq-messages`,
  alarmDescription: 'Messages detected in Dead Letter Queue',
  metricName: 'ApproximateNumberOfMessagesVisible',
  namespace: 'AWS/SQS',
  dimensions: {
    QueueName: dlq.name,
  },
  statistic: 'Maximum',
  period: 300,
  evaluationPeriods: 1,
  threshold: 0,
  comparisonOperator: 'GreaterThanThreshold',
  treatMissingData: 'notBreaching',
  alarmActions: [alertsTopic.arn],
  okActions: [alertsTopic.arn],
});

// Lambda Duration Alarm (cold start / latency indicator)
export const durationAlarm = new aws.cloudwatch.MetricAlarm('DurationAlarm', {
  alarmName: $interpolate`strap-tracker-${$app.stage}-high-latency`,
  alarmDescription: 'Lambda p99 duration exceeds 10 seconds',
  metricName: 'Duration',
  namespace: 'AWS/Lambda',
  dimensions: {
    FunctionName: readerFunction.name,
  },
  extendedStatistic: 'p99',
  period: 300,
  evaluationPeriods: 2,
  threshold: 10000, // 10 seconds in milliseconds
  comparisonOperator: 'GreaterThanOrEqualToThreshold',
  treatMissingData: 'notBreaching',
  alarmActions: [alertsTopic.arn],
});

// Cost Budgets - Only create in prod stage
const isProd = $app.stage === 'prod';

// $5 Warning Budget (80% threshold)
// Filtered by sst:app tag to only track strap-tracker resources
export const warningBudget = isProd
  ? new aws.budgets.Budget('WarningBudget', {
      name: 'strap-tracker-warning',
      budgetType: 'COST',
      limitAmount: '5',
      limitUnit: 'USD',
      timePeriodStart: '2025-01-01_00:00',
      timeUnit: 'MONTHLY',
      costFilters: [
        {
          name: 'TagKeyValue',
          values: ['sst:app$strap-tracker'],
        },
      ],
      notifications: [
        {
          comparisonOperator: 'GREATER_THAN',
          notificationType: 'ACTUAL',
          threshold: 80,
          thresholdType: 'PERCENTAGE',
          subscriberEmailAddresses: [process.env.ALERT_EMAIL || 'admin@straptracker.local'],
        },
      ],
    })
  : undefined;

// $20 Limit Budget (100% threshold)
// Filtered by sst:app tag to only track strap-tracker resources
export const limitBudget = isProd
  ? new aws.budgets.Budget('LimitBudget', {
      name: 'strap-tracker-limit',
      budgetType: 'COST',
      limitAmount: '20',
      limitUnit: 'USD',
      timePeriodStart: '2025-01-01_00:00',
      timeUnit: 'MONTHLY',
      costFilters: [
        {
          name: 'TagKeyValue',
          values: ['sst:app$strap-tracker'],
        },
      ],
      notifications: [
        {
          comparisonOperator: 'GREATER_THAN',
          notificationType: 'ACTUAL',
          threshold: 100,
          thresholdType: 'PERCENTAGE',
          subscriberEmailAddresses: [process.env.ALERT_EMAIL || 'admin@straptracker.local'],
        },
      ],
    })
  : undefined;
