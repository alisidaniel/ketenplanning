import { KinesisStreamEvent } from 'aws-lambda';
import AWS from 'aws-sdk';

const dynamodb = new AWS.DynamoDB.DocumentClient();
const kinesis = new AWS.Kinesis();

interface IotEvent {
  containerId: string;
  timestamp: number;
  location: {
    latitude: number;
    longitude: number;
  };
  status: 'MOVING' | 'STOPPED' | 'LOADING' | 'UNLOADING';
  depotId?: string;
}

interface ScanEvent {
  containerId: string;
  timestamp: number;
  destinationDepot: string;
  scanType: 'PICKUP' | 'DELIVERY' | 'TRANSFER';
  parcelsCount: number;
}

export const handler = async (event: KinesisStreamEvent): Promise<void> => {
  try {
    for (const record of event.Records) {
      const payload = Buffer.from(record.kinesis.data, 'base64').toString('utf8');
      const eventData = JSON.parse(payload);

      if ('destinationDepot' in eventData) {
        await processScanEvent(eventData as ScanEvent);
      } else {
        await processIotEvent(eventData as IotEvent);
      }
    }
  } catch (error) {
    console.error('Error processing event:', error);
    throw error;
  }
};

async function processIotEvent(event: IotEvent): Promise<void> {
  await dynamodb.put({
    TableName: process.env.ROLL_CONTAINER_TABLE!,
    Item: {
      containerId: event.containerId,
      timestamp: event.timestamp,
      location: event.location,
      status: event.status,
      depotId: event.depotId || null,
      eventType: 'LOCATION_UPDATE',
    },
  }).promise();

  if (event.depotId) {
    const enrichedEvent = {
      ...event,
      destinationDepot: event.depotId,
      enrichedAt: Date.now(),
    };

    await kinesis.putRecord({
      StreamName: process.env.ENRICHED_STREAM!,
      Data: JSON.stringify(enrichedEvent),
      PartitionKey: event.containerId,
    }).promise();
  }
}

async function processScanEvent(event: ScanEvent): Promise<void> {
  await dynamodb.update({
    TableName: process.env.ROLL_CONTAINER_TABLE!,
    Key: {
      containerId: event.containerId,
      timestamp: event.timestamp,
    },
    UpdateExpression: 'SET destinationDepot = :depot, scanType = :scanType, parcelsCount = :parcelsCount, eventType = :eventType',
    ExpressionAttributeValues: {
      ':depot': event.destinationDepot,
      ':scanType': event.scanType,
      ':parcelsCount': event.parcelsCount,
      ':eventType': 'SCAN_EVENT',
    },
  }).promise();

  const enrichedEvent = {
    containerId: event.containerId,
    timestamp: event.timestamp,
    destinationDepot: event.destinationDepot,
    scanType: event.scanType,
    parcelsCount: event.parcelsCount,
    enrichedAt: Date.now(),
  };

  await kinesis.putRecord({
    StreamName: process.env.ENRICHED_STREAM!,
    Data: JSON.stringify(enrichedEvent),
    PartitionKey: event.containerId,
  }).promise();
}