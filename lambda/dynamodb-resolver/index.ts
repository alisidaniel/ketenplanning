import { AppSyncResolverEvent } from 'aws-lambda';
import { daxClient } from './dax-client';

export const handler = async (event: AppSyncResolverEvent<any, any>): Promise<any> => {
  console.log('Received event:', JSON.stringify(event, null, 2));

  try {
    switch (event.info.fieldName) {
      case 'getDepotCapacity':
        return await getDepotCapacity(event.arguments.depotId, event.arguments.date);
      
      case 'listDepotCapabilitiesByDate':
        return await listDepotCapabilitiesByDate(event.arguments.date);
      
      case 'listDepotCapabilitiesByDepot':
        return await listDepotCapabilitiesByDepot(
          event.arguments.depotId,
          event.arguments.startDate,
          event.arguments.endDate
        );
      
      case 'getRollContainer':
        return await getRollContainer(event.arguments.containerId, event.arguments.timestamp);
      
      case 'getRollContainerLatest':
        return await getRollContainerLatest(event.arguments.containerId);
      
      case 'listRollContainersByDepot':
        return await listRollContainersByDepot(
          event.arguments.destinationDepot,
          event.arguments.startTime,
          event.arguments.endTime
        );
      
      case 'getCurrentStockLevels':
        return await getCurrentStockLevels(event.arguments.depotId);
      
      default:
        throw new Error(`Unknown field: ${event.info.fieldName}`);
    }
  } catch (error) {
    console.error('Error executing resolver:', error);
    throw error;
  }
};

async function getDepotCapacity(depotId: string, date: string): Promise<any> {
  const result = await daxClient.get({
    TableName: process.env.CAPACITY_TABLE!,
    Key: { depotId, date },
  });
  
  return result.Item || null;
}

async function listDepotCapabilitiesByDate(date: string): Promise<any[]> {
  const result = await daxClient.query({
    TableName: process.env.CAPACITY_TABLE!,
    IndexName: 'byDate',
    KeyConditionExpression: '#date = :date',
    ExpressionAttributeNames: { '#date': 'date' },
    ExpressionAttributeValues: { ':date': date },
  });
  
  return result.Items || [];
}

async function listDepotCapabilitiesByDepot(depotId: string, startDate?: string, endDate?: string): Promise<any[]> {
  let keyCondition = 'depotId = :depotId';
  const expressionValues: any = { ':depotId': depotId };

  if (startDate && endDate) {
    keyCondition += ' AND #date BETWEEN :startDate AND :endDate';
    expressionValues[':startDate'] = startDate;
    expressionValues[':endDate'] = endDate;
  }

  const result = await daxClient.query({
    TableName: process.env.CAPACITY_TABLE!,
    KeyConditionExpression: keyCondition,
    ExpressionAttributeNames: startDate && endDate ? { '#date': 'date' } : undefined,
    ExpressionAttributeValues: expressionValues,
  });
  
  return result.Items || [];
}

async function listRollContainersByDepot(destinationDepot: string, startTime?: number, endTime?: number): Promise<any[]> {
  let keyCondition = '#destinationDepot = :depot';
  const expressionNames: any = { '#destinationDepot': 'destinationDepot' };
  const expressionValues: any = { ':depot': destinationDepot };

  if (startTime && endTime) {
    keyCondition += ' AND #timestamp BETWEEN :start AND :end';
    expressionNames['#timestamp'] = 'timestamp';
    expressionValues[':start'] = startTime;
    expressionValues[':end'] = endTime;
  }

  const result = await daxClient.query({
    TableName: process.env.ROLL_CONTAINER_TABLE!,
    IndexName: 'byDestinationDepot',
    KeyConditionExpression: keyCondition,
    ExpressionAttributeNames: expressionNames,
    ExpressionAttributeValues: expressionValues,
    ScanIndexForward: false,
    Limit: 1000,
  });
  
  return result.Items || [];
}

async function getCurrentStockLevels(depotId?: string): Promise<any[]> {
  const stockLevels: any[] = [];
  
  if (depotId) {
    const containers = await listRollContainersByDepot(depotId, Date.now() - 24 * 60 * 60 * 1000);
    
    const totalContainers = containers.length;
    const totalParcels = containers.reduce((sum, container) => sum + (container.parcelsCount || 0), 0);
    const averageUtilization = totalContainers > 0 ? totalParcels / (totalContainers * 100) : 0;
    
    stockLevels.push({
      depotId,
      timestamp: Date.now(),
      totalContainers,
      totalParcels,
      averageUtilization,
    });
  } else {
    const knownDepots = ['DEP001', 'DEP002', 'DEP003'];
    
    for (const depot of knownDepots) {
      const containers = await listRollContainersByDepot(depot, Date.now() - 24 * 60 * 60 * 1000);
      
      const totalContainers = containers.length;
      const totalParcels = containers.reduce((sum, container) => sum + (container.parcelsCount || 0), 0);
      const averageUtilization = totalContainers > 0 ? totalParcels / (totalContainers * 100) : 0;
      
      stockLevels.push({
        depotId: depot,
        timestamp: Date.now(),
        totalContainers,
        totalParcels,
        averageUtilization,
      });
    }
  }
  
  return stockLevels;
}

async function getRollContainer(containerId: string, timestamp: number): Promise<any> {
  const result = await daxClient.get({
    TableName: process.env.ROLL_CONTAINER_TABLE!,
    Key: { containerId, timestamp },
  });
  
  return result.Item || null;
}

async function getRollContainerLatest(containerId: string): Promise<any> {
  const result = await daxClient.query({
    TableName: process.env.ROLL_CONTAINER_TABLE!,
    KeyConditionExpression: 'containerId = :containerId',
    ExpressionAttributeValues: { ':containerId': containerId },
    ScanIndexForward: false,
    Limit: 1,
  });
  
  return result.Items && result.Items.length > 0 ? result.Items[0] : null;
}