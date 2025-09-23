import { handler } from '../../lambda/forecast-processor';
import { APIGatewayProxyEvent } from 'aws-lambda';

// Mock AWS SDK
jest.mock('aws-sdk', () => {
  const mockS3 = {
    putObject: jest.fn().mockReturnThis(),
    promise: jest.fn().mockResolvedValue({}),
  };

  return {
    S3: jest.fn(() => mockS3),
    config: {
      update: jest.fn(),
    },
  };
});

describe('Forecast Processor Lambda', () => {
  let mockS3: any;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.APP_ENV = 'development';
    process.env.FORECASTS_BUCKET = 'test-forecasts-bucket';

    // Get the mock S3 instance
    const AWS = require('aws-sdk');
    mockS3 = new AWS.S3();
  });

  test('should handle partial failures', async () => {
    const event: APIGatewayProxyEvent = {
      body: JSON.stringify({
        forecasts: [
          {
            // Invalid forecast - missing required fields
            depotId: 'DEP001',
            week: '2024-W03',
            expectedVolume: 16500,
            //  MISSING: depotName, region - this should cause validation failure
            confidence: 0.92,
            trend: 'INCREASING',
            generatedAt: '2024-01-15T14:00:00Z',
            modelVersion: 'v2.1.0',
          },
          {
            // Valid forecast - has all required fields
            depotId: 'DEP002',
            depotName: 'Rotterdam South',
            region: 'South Holland',
            week: '2024-W03',
            expectedVolume: 13500,
            confidence: 0.88,
            trend: 'STABLE',
            generatedAt: '2024-01-15T14:00:00Z',
            modelVersion: 'v2.1.0',
          },
        ],
        generatedAt: '2024-01-15T14:00:00Z',
        modelVersion: 'v2.1.0',
      }),
      headers: {},
      multiValueHeaders: {},
      httpMethod: 'POST',
      isBase64Encoded: false,
      path: '/forecast',
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    };

    const response = await handler(event);

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);

    // Should have 1 successful and 1 failed
    expect(body.summary.successful).toBe(1);
    expect(body.summary.failed).toBe(1);

    // Should only store the valid forecast
    expect(mockS3.putObject).toHaveBeenCalledTimes(1);
  });

  test('should reject forecast with invalid trend', async () => {
    const event: APIGatewayProxyEvent = {
      body: JSON.stringify({
        forecasts: [
          {
            depotId: 'DEP001',
            depotName: 'Amsterdam Central',
            region: 'North Holland',
            week: '2024-W03',
            expectedVolume: 16500,
            confidence: 0.92,
            trend: 'INVALID_TREND', // Invalid trend value
            generatedAt: '2024-01-15T14:00:00Z',
            modelVersion: 'v2.1.0',
          },
        ],
        generatedAt: '2024-01-15T14:00:00Z',
        modelVersion: 'v2.1.0',
      }),
      headers: {},
      multiValueHeaders: {},
      httpMethod: 'POST',
      isBase64Encoded: false,
      path: '/forecast',
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    };

    const response = await handler(event);

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.summary.successful).toBe(0);
    expect(body.summary.failed).toBe(1);
  });

  test('should process valid forecasts successfully', async () => {
    const event: APIGatewayProxyEvent = {
      body: JSON.stringify({
        forecasts: [
          {
            depotId: 'DEP001',
            depotName: 'Amsterdam Central',
            region: 'North Holland',
            week: '2024-W03',
            expectedVolume: 16500,
            confidence: 0.92,
            trend: 'INCREASING',
            generatedAt: '2024-01-15T14:00:00Z',
            modelVersion: 'v2.1.0',
          },
        ],
        generatedAt: '2024-01-15T14:00:00Z',
        modelVersion: 'v2.1.0',
      }),
      headers: {},
      multiValueHeaders: {},
      httpMethod: 'POST',
      isBase64Encoded: false,
      path: '/forecast',
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    };

    const response = await handler(event);

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.summary.successful).toBe(1);
    expect(body.summary.failed).toBe(0);
    expect(mockS3.putObject).toHaveBeenCalledTimes(1);
  });
});
