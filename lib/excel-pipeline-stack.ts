import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as path from 'path';

export class ExcelPipelineStack extends Construct {
  public readonly capacityTable: dynamodb.Table;
  public readonly excelRawBucket: s3.Bucket;
  public readonly excelProcessedBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props?: { enableXray?: boolean }) {
    super(scope, id);

    // S3 Buckets
    this.excelRawBucket = new s3.Bucket(this, 'ExcelRawBucket', {
      encryption: s3.BucketEncryption.S3_MANAGED,
      lifecycleRules: [{
        expiration: cdk.Duration.days(365),
      }],
    });

    this.excelProcessedBucket = new s3.Bucket(this, 'ExcelProcessedBucket', {
      encryption: s3.BucketEncryption.S3_MANAGED,
      lifecycleRules: [{
        expiration: cdk.Duration.days(365),
      }],
    });

    // DynamoDB Capacity Table
    this.capacityTable = new dynamodb.Table(this, 'CapacityTable', {
      partitionKey: { name: 'depotId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'date', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecovery: true,
    });

    this.capacityTable.addGlobalSecondaryIndex({
      indexName: 'byDate',
      partitionKey: { name: 'date', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'depotId', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });


    const excelParser = new lambda.Function(this, 'ExcelParser', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/excel-parser'),
      timeout: cdk.Duration.minutes(5),
      memorySize: 1024,
      environment: {
        RAW_BUCKET: this.excelRawBucket.bucketName,
        PROCESSED_BUCKET: this.excelProcessedBucket.bucketName,
        CAPACITY_TABLE: this.capacityTable.tableName,
      },
      tracing: props?.enableXray ? lambda.Tracing.ACTIVE : lambda.Tracing.DISABLED,
    });

    this.excelRawBucket.grantRead(excelParser);
    this.excelProcessedBucket.grantWrite(excelParser);
    this.capacityTable.grantReadWriteData(excelParser);

    // EventBridge Schedules (unchanged)
    new events.Rule(this, 'DailyExcelDownload', {
      schedule: events.Schedule.cron({ minute: '0', hour: '10' }),
      targets: [new targets.LambdaFunction(excelParser)],
    });

    new events.Rule(this, 'WeeklyExcelDownload', {
      schedule: events.Schedule.cron({ minute: '0', hour: '14', weekDay: 'THU' }),
      targets: [new targets.LambdaFunction(excelParser)],
    });
  }
}