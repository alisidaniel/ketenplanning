import { handler } from '../../lambda/excel-parser';
import { mockS3Event } from '../mocks/test-data';
import AWS from 'aws-sdk';
import { parse } from 'csv-parse';

// Mock csv-parse
jest.mock('csv-parse');

describe('Excel Parser Lambda', () => {
  let mockS3: jest.Mocked<AWS.S3>;
  let mockDynamoDB: jest.Mocked<AWS.DynamoDB.DocumentClient>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockS3 = new AWS.S3() as jest.Mocked<AWS.S3>;
    mockDynamoDB = new AWS.DynamoDB.DocumentClient() as jest.Mocked<AWS.DynamoDB.DocumentClient>;

    // Mock S3 getObject to return CSV data
    const mockCsvData = `depotId,depotName,region,date,capacity,utilizationRate,latitude,longitude,operatingHours,status
DEP001,Amsterdam Central,North Holland,2024-01-15,15000,0.85,52.3676,4.9041,07:00-22:00,OPERATIONAL`;

    mockS3.getObject.mockReturnValue({
      promise: jest.fn().mockResolvedValue({
        Body: mockCsvData,
      }),
    } as any);

    mockS3.putObject.mockReturnValue({
      promise: jest.fn().mockResolvedValue({}),
    } as any);

    mockDynamoDB.put.mockReturnValue({
      promise: jest.fn().mockResolvedValue({}),
    } as any);

    (parse as jest.Mock).mockImplementation((data, options, callback) => {
      const records = [
        {
          depotId: 'DEP001',
          depotName: 'Amsterdam Central',
          region: 'North Holland',
          date: '2024-01-15',
          capacity: '15000',
          utilizationRate: '0.85',
          latitude: '52.3676',
          longitude: '4.9041',
          operatingHours: '07:00-22:00',
          status: 'OPERATIONAL',
        },
      ];
      callback(null, records);
    });
  });

  test('should process capacity CSV file successfully', async () => {
    const event = { ...mockS3Event };
    event.Records[0].s3.object.key = 'capacity/test-capacity.csv';

    await handler(event as any);

    // Verify S3 getObject was called
    expect(mockS3.getObject).toHaveBeenCalledWith({
      Bucket: 'test-bucket',
      Key: 'capacity/test-capacity.csv',
    });

    // Verify DynamoDB put was called with proper types (numbers, not strings)
    expect(mockDynamoDB.put).toHaveBeenCalledWith({
      TableName: 'test-capacity-table',
      Item: expect.objectContaining({
        depotId: 'DEP001',
        date: '2024-01-15',
        capacity: 15000,
        utilizationRate: 0.85,
        latitude: 52.3676,
        longitude: 4.9041,
        depotName: 'Amsterdam Central',
        region: 'North Holland',
        operatingHours: '07:00-22:00',
        status: 'OPERATIONAL',
        timestamp: expect.any(Number),
        processedAt: expect.any(String),
      }),
    });

    // Verify S3 putObject was called to move to processed bucket
    expect(mockS3.putObject).toHaveBeenCalledWith({
      Bucket: 'test-processed-bucket',
      Key: expect.stringContaining('processed/'),
      Body: expect.any(String),
      ContentType: 'application/json',
    });
  });

  test('should handle errors gracefully', async () => {
    // Mock S3 to throw an error
    mockS3.getObject.mockReturnValue({
      promise: jest.fn().mockRejectedValue(new Error('S3 error')),
    } as any);

    // In test environment, errors should be thrown
    process.env.APP_ENV = 'development';

    await expect(handler(mockS3Event as any)).rejects.toThrow('S3 error');
  });

  test('should skip invalid records', async () => {
    // Mock csv-parse to return invalid record
    (parse as jest.Mock).mockImplementation((data, options, callback) => {
      const records = [
        {
          // Missing required fields
          depotName: 'Amsterdam Central',
          region: 'North Holland',
        },
      ];
      callback(null, records);
    });

    await handler(mockS3Event as any);

    // Verify no DynamoDB put for invalid record
    expect(mockDynamoDB.put).not.toHaveBeenCalled();
  });

  test('should handle empty CSV files', async () => {
    // Mock empty CSV
    mockS3.getObject.mockReturnValue({
      promise: jest.fn().mockResolvedValue({
        Body: 'depotId,depotName,region,date,capacity\n', // Only headers
      }),
    } as any);

    (parse as jest.Mock).mockImplementation((data, options, callback) => {
      callback(null, []); // Empty records
    });

    await handler(mockS3Event as any);

    // Verify no DynamoDB put for empty records
    expect(mockDynamoDB.put).not.toHaveBeenCalled();
  });
});
