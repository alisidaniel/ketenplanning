import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as path from 'path';

export class ForecastApiStack extends Construct {
  public readonly forecastsBucket: s3.Bucket;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    // S3 Bucket for Forecasts
    this.forecastsBucket = new s3.Bucket(this, 'ForecastsBucket', {
      encryption: s3.BucketEncryption.S3_MANAGED,
      versioned: true,
    });

    // Forecast Processor Lambda
    const forecastProcessor = new lambda.Function(this, 'ForecastProcessor', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/forecast-processor'),
      timeout: cdk.Duration.minutes(2),
      memorySize: 512,
      environment: {
        FORECASTS_BUCKET: this.forecastsBucket.bucketName,
      },
    });

    this.forecastsBucket.grantWrite(forecastProcessor);

    // API Gateway
    const api = new apigateway.RestApi(this, 'ForecastApi', {
      restApiName: 'PostNL Forecast API',
      description: 'API for submitting forecasts to the Ketenplanning platform',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
      },
    });

    const forecastIntegration = new apigateway.LambdaIntegration(forecastProcessor);
    api.root.addResource('forecast').addMethod('POST', forecastIntegration);
  }
}