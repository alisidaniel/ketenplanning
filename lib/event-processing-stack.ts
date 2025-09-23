import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as kinesis from 'aws-cdk-lib/aws-kinesis';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as path from 'path';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';

export class EventProcessingStack extends Construct {
  public readonly rollContainerTable: dynamodb.Table;
  public readonly iotStream: kinesis.Stream;
  public readonly scanStream: kinesis.Stream;
  public readonly enrichedStream: kinesis.Stream;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    // Kinesis Data Streams
    this.iotStream = new kinesis.Stream(this, 'IotStream', {
      shardCount: 5,
      retentionPeriod: cdk.Duration.hours(24),
    });

    this.scanStream = new kinesis.Stream(this, 'ScanStream', {
      shardCount: 3,
      retentionPeriod: cdk.Duration.hours(24),
    });

    this.enrichedStream = new kinesis.Stream(this, 'EnrichedStream', {
      shardCount: 5,
      retentionPeriod: cdk.Duration.hours(24),
    });

    // DynamoDB RollContainer Table
    this.rollContainerTable = new dynamodb.Table(this, 'RollContainerTable', {
      partitionKey: { name: 'containerId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'timestamp', type: dynamodb.AttributeType.NUMBER },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecovery: true,
      stream: dynamodb.StreamViewType.NEW_IMAGE,
    });

    // GSI for querying by destination depot
    this.rollContainerTable.addGlobalSecondaryIndex({
      indexName: 'byDestinationDepot',
      partitionKey: { name: 'destinationDepot', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'timestamp', type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Event Processor Lambda
    const eventProcessor = new lambda.Function(this, 'EventProcessor', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/event-processor'),
      timeout: cdk.Duration.minutes(2),
      memorySize: 512,
      environment: {
        ROLL_CONTAINER_TABLE: this.rollContainerTable.tableName,
        ENRICHED_STREAM: this.enrichedStream.streamName,
      },
    });

    this.rollContainerTable.grantReadWriteData(eventProcessor);
    this.enrichedStream.grantWrite(eventProcessor);

    eventProcessor.addEventSource(new lambdaEventSources.KinesisEventSource(this.iotStream, {
      batchSize: 100,
      startingPosition: lambda.StartingPosition.LATEST,
    }));
  }
}