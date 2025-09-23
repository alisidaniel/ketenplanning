#!/bin/bash

# Wait for LocalStack to be ready
echo "Waiting for LocalStack to be ready..."

# Wait for all required services
until curl -s http://localhost:4566/_localstack/health | grep -q '"s3": "running"'; do sleep 1; done
until curl -s http://localhost:4566/_localstack/health | grep -q '"dynamodb": "running"'; do sleep 1; done
until curl -s http://localhost:4566/_localstack/health | grep -q '"kinesis": "running"'; do sleep 1; done

echo "LocalStack services are ready! Initializing AWS resources..."

# Use awslocal command
AWS_CMD="awslocal"

# Create S3 Buckets
echo "Creating S3 buckets..."
$AWS_CMD s3 mb s3://excel-raw-bucket --region eu-west-1 || echo "Bucket might already exist"
$AWS_CMD s3 mb s3://excel-processed-bucket --region eu-west-1 || echo "Bucket might already exist"
$AWS_CMD s3 mb s3://forecasts-bucket --region eu-west-1 || echo "Bucket might already exist"

# Create Kinesis Streams (simplified)
echo "Creating Kinesis streams..."
$AWS_CMD kinesis create-stream --stream-name iot-stream --shard-count 1 --region eu-west-1 || echo "Stream might already exist"
$AWS_CMD kinesis create-stream --stream-name scan-stream --shard-count 1 --region eu-west-1 || echo "Stream might already exist"
$AWS_CMD kinesis create-stream --stream-name enriched-stream --shard-count 1 --region eu-west-1 || echo "Stream might already exist"

# Wait for streams to be active
sleep 5

# Create DynamoDB Tables (simplified)
echo "Creating DynamoDB tables..."

# Capacity Table
$AWS_CMD dynamodb create-table \
    --table-name CapacityTable \
    --attribute-definitions \
        AttributeName=depotId,AttributeType=S \
        AttributeName=date,AttributeType=S \
    --key-schema \
        AttributeName=depotId,KeyType=HASH \
        AttributeName=date,KeyType=RANGE \
    --billing-mode PAY_PER_REQUEST \
    --region eu-west-1 || echo "Table might already exist"

# Roll Container Table
$AWS_CMD dynamodb create-table \
    --table-name RollContainerTable \
    --attribute-definitions \
        AttributeName=containerId,AttributeType=S \
        AttributeName=timestamp,AttributeType=N \
    --key-schema \
        AttributeName=containerId,KeyType=HASH \
        AttributeName=timestamp,KeyType=RANGE \
    --billing-mode PAY_PER_REQUEST \
    --region eu-west-1 || echo "Table might already exist"

# Upload sample data
echo "Uploading sample data..."
$AWS_CMD s3 cp test-data/sample-capacity.csv s3://excel-raw-bucket/capacity/daily-capacity.csv --region eu-west-1 || echo "Upload failed or file exists"
$AWS_CMD s3 cp test-data/sample-forecast.csv s3://excel-raw-bucket/forecast/weekly-forecast.csv --region eu-west-1 || echo "Upload failed or file exists"

echo "✅ AWS resources initialized successfully!"