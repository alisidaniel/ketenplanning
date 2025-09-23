import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { ExcelPipelineStack } from './excel-pipeline-stack';
import { EventProcessingStack } from './event-processing-stack';
import { ForecastApiStack } from './forecast-api-stack';
import { GraphQLApiStack } from './graphql-api-stack';
import { MonitoringStack } from './monitoring-stack';

export class PostnlKetenplanningStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Excel Ingestion Pipeline
    const excelPipeline = new ExcelPipelineStack(this, 'ExcelPipeline');

    // Real-time Event Processing
    const eventProcessing = new EventProcessingStack(this, 'EventProcessing');

    // Forecast API
    const forecastApi = new ForecastApiStack(this, 'ForecastApi');

    // GraphQL API with DAX Caching
    const graphqlApi = new GraphQLApiStack(this, 'GraphQLApi', {
      capacityTable: excelPipeline.capacityTable,
      rollContainerTable: eventProcessing.rollContainerTable,
      forecastsBucket: forecastApi.forecastsBucket,
    });

    // Monitoring and Observability
    new MonitoringStack(this, 'Monitoring', {
      excelPipeline,
      eventProcessing,
      forecastApi,
      graphqlApi,
    });
  }
}