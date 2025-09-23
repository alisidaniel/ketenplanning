import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as kinesis from 'aws-cdk-lib/aws-kinesis';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';

export class LocalStack extends Construct {
  constructor(scope: Construct, id: string) {
    super(scope, id);

    // Override AWS endpoint for LocalStack
    if (process.env.APP_ENV === 'development' || process.env.MOCK_AWS_SERVICES === 'true') {
      this.setupLocalStackOverrides();
    }

    // Create resources with local-specific configuration
    this.createLocalResources();
  }

  private setupLocalStackOverrides() {
    // These overrides will be applied to all AWS SDK clients
    process.env.AWS_ENDPOINT_URL = 'http://localhost:4566';
    process.env.AWS_ACCESS_KEY_ID = 'test';
    process.env.AWS_SECRET_ACCESS_KEY = 'test';
    process.env.AWS_REGION = 'eu-west-1';
  }

  private createLocalResources() {
    // S3 Buckets with local configuration
    const excelRawBucket = new s3.Bucket(this, 'ExcelRawBucketLocal', {
      bucketName: 'excel-raw-bucket',
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const excelProcessedBucket = new s3.Bucket(this, 'ExcelProcessedBucketLocal', {
      bucketName: 'excel-processed-bucket',
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // DynamoDB Tables
    const capacityTable = new dynamodb.Table(this, 'CapacityTableLocal', {
      tableName: 'CapacityTable',
      partitionKey: { name: 'depotId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'date', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Kinesis Streams
    const iotStream = new kinesis.Stream(this, 'IotStreamLocal', {
      streamName: 'iot-stream',
      shardCount: 3,
      retentionPeriod: cdk.Duration.hours(24),
    });

    // Local-specific Lambda configurations
    const excelParserLocal = new lambda.Function(this, 'ExcelParserLocal', {
      functionName: 'ExcelParserLocal',
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/excel-parser'),
      environment: {
        AWS_ENDPOINT_URL: 'http://localhost:4566',
        AWS_ACCESS_KEY_ID: 'test',
        AWS_SECRET_ACCESS_KEY: 'test',
        APP_ENV: 'development',
        MOCK_MS_GRAPH: 'true',
      },
      timeout: cdk.Duration.minutes(5),
    });
  }
}