import { handler } from '../../lambda/event-processor';
import { mockKinesisEvent, mockIotEvent, mockScanEvent } from '../mocks/test-data';
import { mockDynamoDB, mockKinesis } from '../setup';

describe('Event Processor Lambda', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should process IoT location event', async () => {
    const event = { ...mockKinesisEvent };
    const iotEventData = Buffer.from(JSON.stringify(mockIotEvent)).toString('base64');
    event.Records[0].kinesis.data = iotEventData;

    await handler(event as any);

    expect(mockDynamoDB.put).toHaveBeenCalledWith({
      TableName: 'test-roll-container-table',
      Item: expect.objectContaining({
        containerId: 'CONT001',
        eventType: 'LOCATION_UPDATE',
        status: 'MOVING',
      }),
    });

    expect(mockKinesis.putRecord).toHaveBeenCalledWith({
      StreamName: 'test-enriched-stream',
      Data: expect.any(String),
      PartitionKey: 'CONT001',
    });
  });

  test('should handle processing errors', async () => {
    const event = { ...mockKinesisEvent };
    const iotEventData = Buffer.from(JSON.stringify(mockIotEvent)).toString('base64');
    event.Records[0].kinesis.data = iotEventData;

    mockDynamoDB.promise.mockRejectedValue(new Error('DynamoDB error'));

    await expect(handler(event as any)).rejects.toThrow('DynamoDB error');
  });
});
