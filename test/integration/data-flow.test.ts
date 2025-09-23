import { handler as excelParser } from '../../lambda/excel-parser';
import { handler as eventProcessor } from '../../lambda/event-processor';
import { handler as dynamodbResolver } from '../../lambda/dynamodb-resolver';
import { mockS3Event, mockKinesisEvent, mockIotEvent } from '../mocks/test-data';
import { mockS3, mockDynamoDB, mockKinesis } from '../setup';

// Mock the dax-client properly
jest.mock('../../lambda/dynamodb-resolver/dax-client', () => {
  const mockDaxClient = {
    get: jest.fn(),
    query: jest.fn(),
    scan: jest.fn(),
    put: jest.fn(),
    update: jest.fn(),
  };
  return {
    daxClient: mockDaxClient,
  };
});

import { daxClient } from '../../lambda/dynamodb-resolver/dax-client';

describe('Data Flow Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Setup default mock implementations
    mockS3.promise.mockResolvedValue({});
    mockDynamoDB.promise.mockResolvedValue({});
    mockKinesis.promise.mockResolvedValue({});

    // Setup daxClient mock
    (daxClient.get as jest.Mock).mockResolvedValue({});
    (daxClient.query as jest.Mock).mockResolvedValue({ Items: [] });
  });

  test('should process complete flow from Excel to GraphQL', async () => {
    // 1. Mock Excel processing
    const mockCsvData = `depotId,depotName,region,date,capacity,utilizationRate,latitude,longitude,operatingHours,status
DEP001,Amsterdam Central,North Holland,2024-01-15,15000,0.85,52.3676,4.9041,07:00-22:00,OPERATIONAL`;

    mockS3.getObject.mockReturnValue({
      promise: jest.fn().mockResolvedValue({ Body: mockCsvData }),
    } as any);

    // Process Excel file
    await excelParser(mockS3Event as any);

    // Verify capacity data was stored
    expect(mockDynamoDB.put).toHaveBeenCalledWith(
      expect.objectContaining({
        TableName: 'test-capacity-table',
        Item: expect.objectContaining({
          depotId: 'DEP001',
          capacity: 15000,
        }),
      })
    );

    const iotEvent = { ...mockKinesisEvent };
    const iotEventData = Buffer.from(JSON.stringify(mockIotEvent)).toString('base64');
    iotEvent.Records[0].kinesis.data = iotEventData;

    await eventProcessor(iotEvent as any);

    // Verify roll container data was stored
    expect(mockDynamoDB.put).toHaveBeenCalledWith(
      expect.objectContaining({
        TableName: 'test-roll-container-table',
        Item: expect.objectContaining({
          containerId: 'CONT001',
          eventType: 'LOCATION_UPDATE',
        }),
      })
    );

    // 3. Test GraphQL resolver
    const mockResolverEvent = {
      info: { fieldName: 'getDepotCapacity' },
      arguments: { depotId: 'DEP001', date: '2024-01-15' },
    };

    // Mock daxClient response
    (daxClient.get as jest.Mock).mockResolvedValue({
      Item: { depotId: 'DEP001', date: '2024-01-15', capacity: 15000 },
    });

    const result = await dynamodbResolver(mockResolverEvent as any);

    expect(result).toEqual({
      depotId: 'DEP001',
      date: '2024-01-15',
      capacity: 15000,
    });
  });

  test('should handle errors in the data flow', async () => {
    // Mock S3 error
    mockS3.getObject.mockReturnValue({
      promise: jest.fn().mockRejectedValue(new Error('S3 connection failed')),
    } as any);

    await expect(excelParser(mockS3Event as any)).rejects.toThrow('S3 connection failed');
  });
});
