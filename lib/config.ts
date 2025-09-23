// import * as dotenv from 'dotenv';
// import * as path from 'path';

// // Load environment variables based on NODE_ENV
// const env = process.env.NODE_ENV || 'development';
// const envFile = `.env.${env}`;

// dotenv.config({ path: path.resolve(process.cwd(), envFile) });
// dotenv.config(); 

// export interface AppConfig {
//   // AWS Configuration
//   aws: {
//     accountId: string;
//     region: string;
//     profile?: string;
//   };
  
//   // Application
//   app: {
//     env: string;
//     name: string;
//     version: string;
//   };
  
//   // Microsoft Graph API
//   microsoft: {
//     clientId?: string;
//     clientSecret?: string;
//     tenantId?: string;
//     excelPath?: string;
//   };
  
//   // Feature Flags
//   features: {
//     enableDaxCache: boolean;
//     enableXrayTracing: boolean;
//     enableDetailedMetrics: boolean;
//     useLocalstack: boolean;
//     useDaxClient: boolean;
//   };
  
//   // Performance
//   performance: {
//     lambdaMemorySize: number;
//     lambdaTimeout: number;
//   };
  
//   // Local Development
//   localstack?: {
//     endpoint: string;
//   };
  
//   // DAX Configuration
//   dax?: {
//     endpoint: string;
//     region: string;
//   };
// }

// export const config: AppConfig = {
//   aws: {
//     accountId: process.env.AWS_ACCOUNT_ID || '123456789012',
//     region: process.env.AWS_REGION || 'eu-west-1',
//     profile: process.env.AWS_PROFILE,
//   },
  
//   app: {
//     env: process.env.APP_ENV || 'development',
//     name: process.env.APP_NAME || 'postnl-ketenplanning',
//     version: process.env.APP_VERSION || '1.0.0',
//   },
  
//   microsoft: {
//     clientId: process.env.MS_GRAPH_CLIENT_ID,
//     clientSecret: process.env.MS_GRAPH_CLIENT_SECRET,
//     tenantId: process.env.MS_GRAPH_TENANT_ID,
//     excelPath: process.env.ONEDRIVE_EXCEL_PATH,
//   },
  
//   features: {
//     enableDaxCache: process.env.ENABLE_DAX_CACHE === 'true',
//     enableXrayTracing: process.env.ENABLE_XRAY_TRACING === 'true',
//     enableDetailedMetrics: process.env.ENABLE_DETAILED_METRICS === 'true',
//     useLocalstack: process.env.USE_LOCALSTACK === 'true',
//     useDaxClient: process.env.USE_DAX_CLIENT !== 'false', // Default to true
//   },
  
//   performance: {
//     lambdaMemorySize: parseInt(process.env.LAMBDA_MEMORY_SIZE || '512'),
//     lambdaTimeout: parseInt(process.env.LAMBDA_TIMEOUT || '300'),
//   },
  
//   localstack: process.env.USE_LOCALSTACK === 'true' ? {
//     endpoint: process.env.LOCALSTACK_ENDPOINT || 'http://localhost:4566',
//   } : undefined,
  
//   dax: process.env.DAX_ENDPOINT ? {
//     endpoint: process.env.DAX_ENDPOINT,
//     region: process.env.AWS_REGION || 'eu-west-1',
//   } : undefined,
// };

// // Validate required configuration
// export function validateConfig(): void {
//   const required = [
//     'AWS_REGION',
//   ];

//   if (config.features.useLocalstack) {
//     required.push('LOCALSTACK_ENDPOINT');
//   }

//   const missing = required.filter(key => !process.env[key]);
  
//   if (missing.length > 0) {
//     throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
//   }
// }

// // Get AWS SDK configuration
// export function getAwsConfig() {
//   if (config.features.useLocalstack && config.localstack) {
//     return {
//       region: config.aws.region,
//       endpoint: config.localstack.endpoint,
//       credentials: {
//         accessKeyId: 'test',
//         secretAccessKey: 'test',
//       },
//     };
//   }
  
//   return {
//     region: config.aws.region,
//   };
// }

// // Get DAX client configuration
// export function getDaxConfig() {
//   if (config.features.useDaxClient && config.dax) {
//     try {
//       // This will only work in AWS environment with DAX cluster
//       const { AmazonDaxClient } = require('amazon-dax-client');
//       return new AmazonDaxClient({
//         endpoints: [config.dax.endpoint],
//         region: config.dax.region,
//       });
//     } catch (error: any) {
//       console.warn('DAX client not available, falling back to regular DynamoDB:', error.message);
//       return null;
//     }
//   }
//   return null;
// }