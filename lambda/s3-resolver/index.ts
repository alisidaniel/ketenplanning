import { AppSyncResolverEvent } from 'aws-lambda';
import AWS from 'aws-sdk';

const s3 = new AWS.S3();

export const handler = async (event: AppSyncResolverEvent<any, any>): Promise<any> => {
  console.log('Received event:', JSON.stringify(event, null, 2));

  try {
    switch (event.info.fieldName) {
      case 'getLatestForecast':
        return await getLatestForecast(event.arguments.depotId);
      
      case 'getForecastsByWeek':
        return await getForecastsByWeek(event.arguments.week);
      
      case 'getForecastHistory':
        return await getForecastHistory(
          event.arguments.depotId,
          event.arguments.startWeek,
          event.arguments.endWeek
        );
      
      default:
        throw new Error(`Unknown field: ${event.info.fieldName}`);
    }
  } catch (error) {
    console.error('Error executing S3 resolver:', error);
    throw error;
  }
};

async function getLatestForecast(depotId?: string): Promise<any> {
  const prefix = depotId ? `forecasts/depot=${depotId}/` : 'forecasts/';
  
  const listResult = await s3.listObjectsV2({
    Bucket: process.env.FORECASTS_BUCKET!,
    Prefix: prefix,
    MaxKeys: 100,
  }).promise();

  if (!listResult.Contents || listResult.Contents.length === 0) {
    return null;
  }

  const latestObject = listResult.Contents.sort((a, b) => 
    new Date(b.LastModified!).getTime() - new Date(a.LastModified!).getTime()
  )[0];

  const forecastData = await s3.getObject({
    Bucket: process.env.FORECASTS_BUCKET!,
    Key: latestObject.Key!,
  }).promise();

  return JSON.parse(forecastData.Body?.toString() || '{}');
}

async function getForecastsByWeek(week: string): Promise<any[]> {
  const listResult = await s3.listObjectsV2({
    Bucket: process.env.FORECASTS_BUCKET!,
    Prefix: 'forecasts/',
    MaxKeys: 1000,
  }).promise();

  const forecasts: any[] = [];

  if (!listResult.Contents) {
    return forecasts;
  }

  for (const object of listResult.Contents) {
    if (object.Key?.includes(week)) {
      try {
        const forecastData = await s3.getObject({
          Bucket: process.env.FORECASTS_BUCKET!,
          Key: object.Key,
        }).promise();
        
        forecasts.push(JSON.parse(forecastData.Body?.toString() || '{}'));
      } catch (error) {
        console.error(`Error loading forecast from ${object.Key}:`, error);
      }
    }
  }

  return forecasts;
}

async function getForecastHistory(depotId: string, startWeek: string, endWeek: string): Promise<any[]> {
  const prefix = `forecasts/depot=${depotId}/`;
  
  const listResult = await s3.listObjectsV2({
    Bucket: process.env.FORECASTS_BUCKET!,
    Prefix: prefix,
    MaxKeys: 1000,
  }).promise();

  const forecasts: any[] = [];

  if (!listResult.Contents) {
    return forecasts;
  }

  for (const object of listResult.Contents) {
    try {
      const forecastData = await s3.getObject({
        Bucket: process.env.FORECASTS_BUCKET!,
        Key: object.Key!,
      }).promise();
      
      const forecast = JSON.parse(forecastData.Body?.toString() || '{}');
      
      if (forecast.week >= startWeek && forecast.week <= endWeek) {
        forecasts.push(forecast);
      }
    } catch (error) {
      console.error(`Error loading forecast from ${object.Key}:`, error);
    }
  }

  return forecasts.sort((a, b) => a.week.localeCompare(b.week));
}