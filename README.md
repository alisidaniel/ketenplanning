# PostNL Ketenplanning Platform

A serverless architecture for PostNL's logistics planning platform built on AWS CDK.

---

## Architecture Overview

The platform combines historical data, real-time observations, and multiple data sources to optimize PostNL's logistics operations.

### Key Components

- **Excel Ingestion Pipeline**: Processes daily capacity assessments and weekly forecasts  
- **Real-time Event Processing**: Handles IoT location updates and scan events for 250k+ roll containers  
- **Forecast API**: Ingests and stores parcel volume forecasts  
- **GraphQL API**: Provides unified data access with DAX caching  
- **Monitoring & Observability**: Comprehensive CloudWatch metrics, alarms, and X-Ray tracing  

---

## System Design

The following diagram illustrates the high-level system design:

<p align="center">
  <img src="./kenten-design.svg" alt="System Design Diagram" width="800"/>
</p>

---

## Quick Start

### Prerequisites

- Node.js 18.x or later  
- AWS CLI configured with appropriate permissions  
- AWS CDK installed (`npm install -g aws-cdk`)  
- Docker (for LocalStack development)

### Deployment

```bash
# Install dependencies
npm install

# Run tests
npm test

# Synthesize CloudFormation template
npm run cdk:synth

# Deploy to AWS
npm run cdk:deploy

# Deploy to LocalStack for development
npm run local:deploy

# Health check
http://localhost:4566/_localstack/health

# Localhost port
http://localhost:4566/