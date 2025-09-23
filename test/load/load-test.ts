import { handler as eventProcessor } from '../../lambda/event-processor';

describe('Load Tests', () => {
  test('should handle high volume of events', async () => {
    const events = Array.from({ length: 1000 }, (_, i) => ({
      kinesis: {
        data: Buffer.from(
          JSON.stringify({
            containerId: `CONT${i.toString().padStart(3, '0')}`,
            timestamp: Date.now() + i,
            location: {
              latitude: 52.3676 + i * 0.001,
              longitude: 4.9041 + i * 0.001,
            },
            status: i % 2 === 0 ? 'MOVING' : 'STOPPED',
            depotId: `DEP${(i % 40).toString().padStart(3, '0')}`,
          })
        ).toString('base64'),
        approximateArrivalTimestamp: Date.now(),
        kinesisSchemaVersion: '1.0',
        partitionKey: `partition-${i}`,
        sequenceNumber: i.toString(),
      },
      awsRegion: 'us-east-1',
      eventID: `eventID-${i}`,
      eventName: 'aws:kinesis:record',
      eventSource: 'aws:kinesis',
      eventSourceARN: 'arn:aws:kinesis:us-east-1:123456789012:stream/test-stream',
      invokeIdentityArn: 'arn:aws:iam::123456789012:role/test-role',
      eventVersion: '1.0',
    }));

    const mockEvent = { Records: events.slice(0, 100) }; // Process in batches

    const startTime = Date.now();
    await eventProcessor(mockEvent);
    const endTime = Date.now();

    expect(endTime - startTime).toBeLessThan(30000); // Should complete within 30 seconds
  });
});
