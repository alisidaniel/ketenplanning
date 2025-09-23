#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { PostnlKetenplanningStack } from '../lib/stack';

const app = new cdk.App();

const useLocalStack = process.env.AWS_ENDPOINT_URL?.includes('localhost') || 
                     process.env.USE_LOCALSTACK === 'true';

if (useLocalStack) {
  console.log('🚀 Deploying to LocalStack');
  
  // Use LegacyStackSynthesizer which doesn't try to publish assets
  const synthesizer = new cdk.LegacyStackSynthesizer();
  
  new PostnlKetenplanningStack(app, 'KetenStack', {
    env: {
      account: '000000000000',
      region: process.env.AWS_REGION || 'eu-west-1',
    },
    description: 'PostNL Ketenplanning Platform - LocalStack',
    synthesizer: synthesizer
  });
  
} else {
  console.log('🌍 Deploying to real AWS');
  new PostnlKetenplanningStack(app, 'KetenStack', {
    env: {
      account: process.env.CDK_DEFAULT_ACCOUNT,
      region: process.env.CDK_DEFAULT_REGION || 'eu-west-1',
    },
    description: 'PostNL Ketenplanning Platform - Production'
  });
}

app.synth();