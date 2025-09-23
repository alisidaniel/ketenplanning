#!/bin/bash

# Local testing script
set -e

echo "Starting local tests..."

# Set test environment variables
export CAPACITY_TABLE="test-capacity-table"
export ROLL_CONTAINER_TABLE="test-rollcontainer-table"
export FORECASTS_BUCKET="test-forecasts-bucket"

# Run unit tests
echo "Running unit tests..."
npm run test:unit

# Run integration tests
echo "Running integration tests..."
npm run test:integration

# Run load tests
echo "Running load tests..."
npm run test:load

echo "All tests passed!"