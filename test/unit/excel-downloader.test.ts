import { handler } from '../../lambda/excel-downloader';
import { ScheduledEvent } from 'aws-lambda';
import AWS from 'aws-sdk';

// Mock axios
jest.mock('axios', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

describe('Excel Downloader Lambda', () => {
  let mockS3: jest.Mocked<AWS.S3>;

  beforeEach(() => {
    jest.resetModules(); // This is crucial!
    jest.clearAllMocks();
    
    process.env.APP_ENV = 'development';
    process.env.RAW_BUCKET = 'test-raw-bucket';
    process.env.MOCK_MS_GRAPH = 'true'; // Default to mock mode
    process.env.ONEDRIVE_CAPACITY_PATH = '/test/capacity.csv';
    process.env.ONEDRIVE_FORECAST_PATH = '/test/forecast.csv';

    mockS3 = new AWS.S3() as jest.Mocked<AWS.S3>;
    mockS3.putObject.mockReturnValue({
      promise: jest.fn().mockResolvedValue({}),
    } as any);
  });

  test('should download daily capacity file in mock mode', async () => {
    const event: ScheduledEvent = {
      version: '0',
      id: 'test-id',
      'detail-type': 'Scheduled Event',
      source: 'aws.events',
      account: '123456789012',
      time: '2024-01-15T10:00:00Z',
      region: 'eu-west-1',
      resources: [],
      detail: {},
    };

    const { handler } = await import('../../lambda/excel-downloader');
    await handler(event);

    expect(mockS3.putObject).toHaveBeenCalledWith({
      Bucket: 'test-raw-bucket',
      Key: expect.stringContaining('capacity/capacity-'),
      Body: expect.any(Buffer),
      ContentType: 'text/csv',
    });
  });

  test('should throw error when mock is disabled', async () => {
    const event: ScheduledEvent = {
      version: '0',
      id: 'test-id',
      'detail-type': 'Scheduled Event',
      source: 'aws.events',
      account: '123456789012',
      time: '2024-01-15T10:00:00Z',
      region: 'eu-west-1',
      resources: [],
      detail: {},
    };

    // Set to false string to trigger real implementation
    process.env.MOCK_MS_GRAPH = 'false';

    const { handler } = await import('../../lambda/excel-downloader');
    await expect(handler(event)).rejects.toThrow(
      'Real Microsoft Graph API not implemented for testing'
    );

    // Restore mock mode for other tests
    process.env.MOCK_MS_GRAPH = 'true';
  });

  test('should throw error when APP_ENV is not test and mock is false', async () => {
    const event: ScheduledEvent = {
      version: '0',
      id: 'test-id',
      'detail-type': 'Scheduled Event',
      source: 'aws.events',
      account: '123456789012',
      time: '2024-01-15T10:00:00Z',
      region: 'eu-west-1',
      resources: [],
      detail: {},
    };

    // Simulate production environment without mock
    process.env.APP_ENV = 'production';
    process.env.MOCK_MS_GRAPH = 'false';

    await expect(handler(event)).rejects.toThrow(
      'Real Microsoft Graph API not implemented for testing'
    );

    // Restore test environment
    process.env.APP_ENV = 'test';
    process.env.MOCK_MS_GRAPH = 'true';
  });

  test('should handle S3 upload errors', async () => {
    const event: ScheduledEvent = {
      version: '0',
      id: 'test-id',
      'detail-type': 'Scheduled Event',
      source: 'aws.events',
      account: '123456789012',
      time: '2024-01-15T10:00:00Z',
      region: 'eu-west-1',
      resources: [],
      detail: {},
    };

    // Mock S3 to throw error
    mockS3.putObject.mockReturnValue({
      promise: jest.fn().mockRejectedValue(new Error('S3 upload failed')),
    } as any);

    await expect(handler(event)).rejects.toThrow('S3 upload failed');
  });
});
