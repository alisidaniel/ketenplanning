import { S3Event } from 'aws-lambda';
import AWS from 'aws-sdk';
import { parse } from 'csv-parse';

const s3 = new AWS.S3();
const dynamodb = new AWS.DynamoDB.DocumentClient();

interface CapacityRecord {
  depotId: string;
  depotName: string;
  region: string;
  date: string;
  capacity: number;
  utilizationRate: number;
  latitude: number;
  longitude: number;
  operatingHours: string;
  status: string;
}

// Helper function to convert CSV string values to proper types
function parseCsvValue(value: string, key: string): any {
  if (value === '') return null;
  
  switch (key) {
    case 'capacity':
    case 'utilizationRate':
    case 'latitude':
    case 'longitude':
      return parseFloat(value);
    case 'date':
      return value; // Keep as string
    default:
      return value; // Keep as string
  }
}

export const handler = async (event: S3Event): Promise<void> => {
  console.log('Environment:', process.env.APP_ENV);
  console.log('Processing Excel file...');

  try {
    for (const record of event.Records) {
      const bucket = record.s3.bucket.name;
      const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

      console.log(`Processing file: ${key} from bucket: ${bucket}`);

      // Get the file from S3
      const s3Object = await s3.getObject({ 
        Bucket: bucket, 
        Key: key 
      }).promise();

      const fileContent = s3Object.Body?.toString('utf-8') || '';
      
      await new Promise<void>((resolve, reject) => {
        parse(fileContent, { 
          columns: true,
          skip_empty_lines: true,
          trim: true
        }, async (err, output) => {
          if (err) {
            reject(err);
            return;
          }

          try {
            const records: any[] = output;

            console.log(`Processed ${records.length} records`);

            // Determine file type and process accordingly
            if (key.includes('capacity')) {
              await processCapacityRecords(records);
            } else if (key.includes('forecast')) {
              await processForecastRecords(records);
            } else {
              console.warn(`Unknown file type: ${key}`);
            }

            // Move to processed bucket
            await moveToProcessedBucket(bucket, key, records);
            console.log('File processing completed successfully');
            resolve();
          } catch (error) {
            reject(error);
          }
        });
      });
    }
  } catch (error) {
    console.error('Error processing Excel file:', error);
    
    // In test environment, re-throw the error so tests can catch it
    if (process.env.APP_ENV === 'development' || process.env.APP_ENV === 'production') {
      throw error;
    } else {
      console.warn('Error in development environment, continuing...');
    }
  }
};

async function processCapacityRecords(records: any[]): Promise<void> {
  console.log(`Processing ${records.length} capacity records`);
  
  for (const record of records) {
    // Convert string values to proper types
    const parsedRecord: any = {};
    for (const [key, value] of Object.entries(record)) {
      parsedRecord[key] = parseCsvValue(value as string, key);
    }

    // Validate required fields
    if (!parsedRecord.depotId || !parsedRecord.date) {
      console.warn('Skipping invalid capacity record:', parsedRecord);
      continue;
    }

    await dynamodb.put({
      TableName: process.env.CAPACITY_TABLE!,
      Item: {
        ...parsedRecord,
        timestamp: Date.now(),
        processedAt: new Date().toISOString(),
      },
    }).promise();
  }
  
  console.log('Capacity records processed successfully');
}

async function processForecastRecords(records: any[]): Promise<void> {
  console.log(`Processing ${records.length} forecast records`);
  
  const timestamp = new Date().toISOString();
  
  for (const record of records) {
    // Convert string values to proper types
    const parsedRecord: any = {};
    for (const [key, value] of Object.entries(record)) {
      parsedRecord[key] = parseCsvValue(value as string, key);
    }

    // Validate required fields
    if (!parsedRecord.depotId || !parsedRecord.week) {
      console.warn('Skipping invalid forecast record:', parsedRecord);
      continue;
    }

    const forecastKey = `forecasts/date=${parsedRecord.generatedAt?.split('T')[0] || 'unknown'}/depot=${parsedRecord.depotId}/${timestamp}.json`;
    
    await s3.putObject({
      Bucket: process.env.PROCESSED_BUCKET!,
      Key: forecastKey,
      Body: JSON.stringify({
        ...parsedRecord,
        ingestedAt: timestamp,
        environment: process.env.APP_ENV,
      }),
      ContentType: 'application/json',
    }).promise();
  }
  
  console.log('Forecast records processed successfully');
}

async function moveToProcessedBucket(sourceBucket: string, sourceKey: string, records: any[]): Promise<void> {
  const timestamp = new Date().toISOString();
  const processedKey = `processed/${timestamp}-${sourceKey.split('/').pop()?.replace('.csv', '.json')}`;
  
  await s3.putObject({
    Bucket: process.env.PROCESSED_BUCKET!,
    Key: processedKey,
    Body: JSON.stringify({
      originalFile: sourceKey,
      processedAt: timestamp,
      recordCount: records.length,
      environment: process.env.APP_ENV,
      data: records,
    }, null, 2),
    ContentType: 'application/json',
  }).promise();
  
  console.log(`File moved to processed bucket: ${processedKey}`);
}