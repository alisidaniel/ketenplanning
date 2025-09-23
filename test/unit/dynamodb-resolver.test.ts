import { handler } from '../../lambda/dynamodb-resolver';
import AWS from 'aws-sdk';

// Mock the dax-client
jest.mock('../../lambda/dynamodb-resolver/dax-client', () => {
  const mockDaxClient = {
    get: jest.fn(),
    query: jest.fn(),
    scan: jest.fn(),
  };
  return {
    daxClient: mockDaxClient,
  };
});

import { daxClient } from '../../lambda/dynamodb-resolver/dax-client';

describe('DynamoDB Resolver Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should get depot capacity', async () => {
    const mockEvent = {
      info: {
        fieldName: 'getDepotCapacity',
        parentTypeName: 'Query',
        variables: {},
      },
      arguments: {
        depotId: 'DEP001',
        date: '2024-01-15',
      },
    };

    const mockCapacity = {
      depotId: 'DEP001',
      date: '2024-01-15',
      capacity: 15000,
      utilizationRate: 0.85,
    };

    (daxClient.get as jest.Mock).mockResolvedValue({
      Item: mockCapacity,
    });

    const result = await handler(mockEvent as any);

    expect(daxClient.get).toHaveBeenCalledWith({
      TableName: 'test-capacity-table',
      Key: { depotId: 'DEP001', date: '2024-01-15' },
    });
    expect(result).toEqual(mockCapacity);
  });

  test('should list depot capacities by date', async () => {
    const mockEvent = {
      info: {
        fieldName: 'listDepotCapabilitiesByDate',
        parentTypeName: 'Query',
        variables: {},
      },
      arguments: {
        date: '2024-01-15',
      },
    };

    const mockCapacities = [
      { depotId: 'DEP001', date: '2024-01-15', capacity: 15000 },
      { depotId: 'DEP002', date: '2024-01-15', capacity: 12000 },
    ];

    (daxClient.query as jest.Mock).mockResolvedValue({
      Items: mockCapacities,
    });

    const result = await handler(mockEvent as any);

    expect(daxClient.query).toHaveBeenCalledWith({
      TableName: 'test-capacity-table',
      IndexName: 'byDate',
      KeyConditionExpression: '#date = :date',
      ExpressionAttributeNames: { '#date': 'date' },
      ExpressionAttributeValues: { ':date': '2024-01-15' },
    });
    expect(result).toEqual(mockCapacities);
  });

  test('should get current stock levels', async () => {
    const mockEvent = {
      info: {
        fieldName: 'getCurrentStockLevels',
        parentTypeName: 'Query',
        variables: {},
      },
      arguments: {
        depotId: 'DEP001',
      },
    };

    const mockContainers = [
      { containerId: 'CONT001', destinationDepot: 'DEP001', parcelsCount: 45 },
      { containerId: 'CONT002', destinationDepot: 'DEP001', parcelsCount: 35 },
    ];

    (daxClient.query as jest.Mock).mockResolvedValue({
      Items: mockContainers,
    });

    const result = await handler(mockEvent as any);

    expect(result).toEqual([
      {
        depotId: 'DEP001',
        timestamp: expect.any(Number),
        totalContainers: 2,
        totalParcels: 80,
        averageUtilization: 0.4, // 80 / (2 * 100)
      },
    ]);
  });
});
