import { ScheduledEvent } from 'aws-lambda';
import AWS from 'aws-sdk';
import axios from 'axios';

const s3 = new AWS.S3();

interface DownloadConfig {
  fileType: 'capacity' | 'forecast';
  oneDrivePath: string;
  s3Prefix: string;
}

export const handler = async (event: ScheduledEvent): Promise<void> => {
  console.log('Excel Downloader started:', event);

  // Don't catch errors at the top level - let them propagate naturally
  const config = getDownloadConfig(event);
  
  console.log(`Downloading ${config.fileType} file from OneDrive...`);
  
  // Get access token for Microsoft Graph API
  const accessToken = await getMicrosoftAccessToken();
  
  // Download file from OneDrive
  const fileBuffer = await downloadFromOneDrive(config.oneDrivePath, accessToken);
  
  // Upload to S3
  await uploadToS3(fileBuffer, config);
  
  console.log(`Successfully processed ${config.fileType} file`);
};

function getDownloadConfig(event: ScheduledEvent): DownloadConfig {
  const eventTime = event.time ? new Date(event.time) : new Date();
  const isWeeklyForecast = eventTime.getDay() === 4; // Thursday

  if (isWeeklyForecast) {
    return {
      fileType: 'forecast',
      oneDrivePath: process.env.ONEDRIVE_FORECAST_PATH || '/Forecasts/weekly-forecast.csv',
      s3Prefix: 'forecast/'
    };
  } else {
    return {
      fileType: 'capacity',
      oneDrivePath: process.env.ONEDRIVE_CAPACITY_PATH || '/Capacity/daily-capacity.csv',
      s3Prefix: 'capacity/'
    };
  }
}

// In getMicrosoftAccessToken function
async function getMicrosoftAccessToken(): Promise<string> {
  // Only use mock if explicitly set to true AND we're in a non-production environment
  const useMock = process.env.MOCK_MS_GRAPH === 'true' && process.env.APP_ENV !== 'production';
  
  if (useMock) {
    console.log('Using mock Microsoft Graph API token');
    return 'mock-access-token-for-testing';
  }

  console.log('Attempting real Microsoft Graph API authentication');
  throw new Error('Real Microsoft Graph API not implemented for testing');
}

// In downloadFromOneDrive function  
async function downloadFromOneDrive(filePath: string, accessToken: string): Promise<Buffer> {
  // Same logic as above
  const useMock = process.env.MOCK_MS_GRAPH === 'true' && process.env.APP_ENV !== 'production';
  
  if (useMock) {
    console.log('Using mock OneDrive data');
    const mockData = `depotId,depotName,region,date,capacity,utilizationRate,latitude,longitude,operatingHours,status
DEP001,Amsterdam Central,North Holland,2024-01-15,15000,0.85,52.3676,4.9041,07:00-22:00,OPERATIONAL`;
    return Buffer.from(mockData);
  }

  console.log('Attempting real OneDrive download');
  throw new Error('Real OneDrive download not implemented for testing');
}

async function uploadToS3(fileBuffer: Buffer, config: DownloadConfig): Promise<void> {
  const timestamp = new Date().toISOString();
  const s3Key = `${config.s3Prefix}${config.fileType}-${timestamp}.csv`;

  await s3.putObject({
    Bucket: process.env.RAW_BUCKET!,
    Key: s3Key,
    Body: fileBuffer,
    ContentType: 'text/csv'
  }).promise();

  console.log(`Uploaded ${config.fileType} file to S3: ${s3Key}`);
}