import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import AWS from 'aws-sdk';

const s3 = new AWS.S3();

interface ForecastData {
  depotId: string;
  depotName: string;
  region: string;
  week: string;
  expectedVolume: number;
  confidence: number;
  trend: 'INCREASING' | 'DECREASING' | 'STABLE';
  generatedAt: string;
  modelVersion: string;
}

interface ForecastRequest {
  forecasts: ForecastData[];
  generatedAt: string;
  modelVersion: string;
}

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  console.log('Forecast Processor received request');

  try {
    if (!event.body) {
      return createResponse(400, { error: 'Request body is required' });
    }

    const request: ForecastRequest = JSON.parse(event.body);
    
    if (!request.forecasts || !Array.isArray(request.forecasts)) {
      return createResponse(400, { error: 'Forecasts array is required' });
    }

    const processingResults = await processForecasts(request);
    
    console.log(`Processed ${processingResults.successful} forecasts successfully`);
    
    if (processingResults.failed > 0) {
      console.warn(`${processingResults.failed} forecasts failed processing`);
    }

    return createResponse(200, {
      message: 'Forecasts processed successfully',
      summary: processingResults
    });

  } catch (error: any) {
    console.error('Error processing forecasts:', error);
    
    return createResponse(500, {
      error: 'Internal server error',
      details: process.env.APP_ENV === 'development' ? error.message : undefined
    });
  }
};

async function processForecasts(request: ForecastRequest): Promise<{ successful: number; failed: number }> {
  let successful = 0;
  let failed = 0;

  for (const forecast of request.forecasts) {
    try {
      if (!isValidForecast(forecast)) {
        throw new Error('Missing or invalid required fields');
      }

      await storeForecastInS3(forecast, request.generatedAt);
      successful++;

    } catch (error) {
      console.error(`Failed to process forecast for depot ${forecast.depotId}:`, error);
      failed++;
    }
  }

  return { successful, failed };
}

function isValidForecast(forecast: any): forecast is ForecastData {
  return (
    typeof forecast.depotId === 'string' && forecast.depotId.trim() !== '' &&
    typeof forecast.depotName === 'string' && forecast.depotName.trim() !== '' &&
    typeof forecast.region === 'string' && forecast.region.trim() !== '' &&
    typeof forecast.week === 'string' && forecast.week.trim() !== '' &&
    typeof forecast.expectedVolume === 'number' && forecast.expectedVolume > 0 &&
    typeof forecast.confidence === 'number' && forecast.confidence >= 0 && forecast.confidence <= 1 &&
    ['INCREASING', 'DECREASING', 'STABLE'].includes(forecast.trend) &&
    typeof forecast.generatedAt === 'string' && forecast.generatedAt.trim() !== '' &&
    typeof forecast.modelVersion === 'string' && forecast.modelVersion.trim() !== ''
  );
}

async function storeForecastInS3(forecast: ForecastData, generatedAt: string): Promise<void> {
  const datePartition = generatedAt.split('T')[0];
  const timestamp = new Date().toISOString();
  
  const s3Key = `forecasts/date=${datePartition}/depot=${forecast.depotId}/${timestamp}.json`;

  const forecastWithMetadata = {
    ...forecast,
    ingestedAt: timestamp,
    environment: process.env.APP_ENV,
    processedBy: 'forecast-processor'
  };

  await s3.putObject({
    Bucket: process.env.FORECASTS_BUCKET!,
    Key: s3Key,
    Body: JSON.stringify(forecastWithMetadata, null, 2),
    ContentType: 'application/json'
  }).promise();

  console.log(`Stored forecast for depot ${forecast.depotId} in S3: ${s3Key}`);
}

function createResponse(statusCode: number, body: any): APIGatewayProxyResult {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    },
    body: JSON.stringify(body)
  };
}