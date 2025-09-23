import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';

interface MonitoringStackProps {
  excelPipeline?: any;
  eventProcessing?: any;
  forecastApi?: any;
  graphqlApi?: any;
  enableDetailedMetrics?: boolean;
}

export class MonitoringStack extends Construct {
  constructor(scope: Construct, id: string, props: MonitoringStackProps = {}) {
    super(scope, id);

    // Only create alarms if detailed metrics are enabled and functions exist
    if (props.enableDetailedMetrics) {
      this.createLambdaAlarms(props);
    }
  }

  private createLambdaAlarms(props: MonitoringStackProps) {
    // Safely create alarms only for functions that exist and have names
    const functions = [];

    // Check if functions exist and have functionName before creating alarms
    if (props.excelPipeline?.functionName) {
      functions.push(props.excelPipeline);
    }
    
    if (props.eventProcessing?.functionName) {
      functions.push(props.eventProcessing);
    }
    
    if (props.forecastApi?.functionName) {
      functions.push(props.forecastApi);
    }
    
    if (props.graphqlApi?.functionName) {
      functions.push(props.graphqlApi);
    }

    // Create alarms only for valid functions
    functions.forEach((lambdaFunction, index) => {
      if (!lambdaFunction.functionName) {
        console.warn(`Lambda function at index ${index} has no functionName, skipping alarm creation`);
        return;
      }

      // Error rate alarm
      const errorRateAlarm = new cloudwatch.Alarm(this, `LambdaErrorRate-${index}`, {
        alarmDescription: `High error rate for ${lambdaFunction.functionName}`,
        metric: new cloudwatch.Metric({
          namespace: 'AWS/Lambda',
          metricName: 'Errors',
          dimensionsMap: {
            FunctionName: lambdaFunction.functionName,
          },
          statistic: 'Sum',
          period: cdk.Duration.minutes(5),
        }),
        threshold: 5,
        evaluationPeriods: 2,
      });

      // Throttles alarm
      const throttleAlarm = new cloudwatch.Alarm(this, `LambdaThrottles-${index}`, {
        alarmDescription: `High throttle rate for ${lambdaFunction.functionName}`,
        metric: new cloudwatch.Metric({
          namespace: 'AWS/Lambda',
          metricName: 'Throttles',
          dimensionsMap: {
            FunctionName: lambdaFunction.functionName,
          },
          statistic: 'Sum',
          period: cdk.Duration.minutes(5),
        }),
        threshold: 10,
        evaluationPeriods: 2,
      });
    });
  }
}