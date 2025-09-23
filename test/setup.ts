import * as AWS from 'aws-sdk';

// Create global mocks
const mockS3Instance = {
  getObject: jest.fn().mockReturnThis(),
  putObject: jest.fn().mockReturnThis(),
  listObjectsV2: jest.fn().mockReturnThis(),
  promise: jest.fn(),
};

const mockDynamoDBInstance = {
  put: jest.fn().mockReturnThis(),
  get: jest.fn().mockReturnThis(),
  query: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  scan: jest.fn().mockReturnThis(),
  promise: jest.fn(),
};

const mockKinesisInstance = {
  putRecord: jest.fn().mockReturnThis(),
  promise: jest.fn(),
};

// Mock AWS services for local testing
jest.mock('aws-sdk', () => ({
  S3: jest.fn(() => mockS3Instance),
  DynamoDB: {
    DocumentClient: jest.fn(() => mockDynamoDBInstance),
  },
  Kinesis: jest.fn(() => mockKinesisInstance),
  config: {
    update: jest.fn(),
  },
}));


process.env.APP_ENV = 'development';
process.env.CAPACITY_TABLE = 'test-capacity-table';
process.env.ROLL_CONTAINER_TABLE = 'test-roll-container-table';
process.env.PROCESSED_BUCKET = 'test-processed-bucket';
process.env.FORECASTS_BUCKET = 'test-forecasts-bucket';
process.env.ENRICHED_STREAM = 'test-enriched-stream';
process.env.USE_DAX_CLIENT = 'false';


beforeEach(() => {
  jest.clearAllMocks();
  
  mockS3Instance.promise.mockResolvedValue({});
  mockDynamoDBInstance.promise.mockResolvedValue({});
  mockKinesisInstance.promise.mockResolvedValue({});
});

export { 
  mockS3Instance as mockS3, 
  mockDynamoDBInstance as mockDynamoDB, 
  mockKinesisInstance as mockKinesis 
};