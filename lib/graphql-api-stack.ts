import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as appsync from 'aws-cdk-lib/aws-appsync';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as dax from 'aws-cdk-lib/aws-dax';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as path from 'path';

interface GraphQLApiStackProps {
  capacityTable: dynamodb.Table;
  rollContainerTable: dynamodb.Table;
  forecastsBucket: s3.Bucket;
}

export class GraphQLApiStack extends Construct {
  public readonly graphqlApi: appsync.CfnGraphQLApi;

  constructor(scope: Construct, id: string, props: GraphQLApiStackProps) {
    super(scope, id);

    // DAX Cluster for DynamoDB acceleration
    const daxCluster = new dax.CfnCluster(this, 'DaxCluster', {
      clusterName: 'postnl-dax-cluster',
      nodeType: 'dax.t3.small',
      replicationFactor: 2,
      iamRoleArn: new iam.Role(this, 'DaxRole', {
        assumedBy: new iam.ServicePrincipal('dax.amazonaws.com'),
        managedPolicies: [
          iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonDynamoDBFullAccess'),
        ],
      }).roleArn,
    });

    // DynamoDB Resolver Lambda
    const dynamodbResolver = new lambda.Function(this, 'DynamoDBResolver', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/dynamodb-resolver'),
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      environment: {
        CAPACITY_TABLE: props.capacityTable.tableName,
        ROLL_CONTAINER_TABLE: props.rollContainerTable.tableName,
        DAX_ENDPOINT: daxCluster.attrClusterDiscoveryEndpoint,
      },
    });

    props.capacityTable.grantReadData(dynamodbResolver);
    props.rollContainerTable.grantReadData(dynamodbResolver);

    // S3 Resolver Lambda
    const s3Resolver = new lambda.Function(this, 'S3Resolver', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/s3-resolver'),
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      environment: {
        FORECASTS_BUCKET: props.forecastsBucket.bucketName,
      },
    });

    props.forecastsBucket.grantRead(s3Resolver);

    // AppSync GraphQL API
    this.graphqlApi = new appsync.CfnGraphQLApi(this, 'KetenplanningApi', {
      name: 'postnl-ketenplanning-api',
      authenticationType: 'API_KEY',
      xrayEnabled: true,
    });

    const schema = new appsync.CfnGraphQLSchema(this, 'GraphQLSchema', {
      apiId: this.graphqlApi.attrApiId,
      definition: path.join(__dirname, 'schema.graphql'),
    });
  }
}