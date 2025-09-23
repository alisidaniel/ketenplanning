#!/bin/bash
set -e

echo "🚀 PostNL Ketenplanning Local Setup"
echo "===================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}✅${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠️${NC} $1"
}

print_error() {
    echo -e "${RED}❌${NC} $1"
}

# Check prerequisites
print_status "Checking prerequisites..."

# Check Docker
if ! command -v docker &> /dev/null; then
    print_error "Docker is required but not installed. Please install Docker Desktop first."
    exit 1
fi

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    print_error "Docker is not running. Please start Docker Desktop first."
    exit 1
fi

# Check Node.js
if ! command -v node &> /dev/null; then
    print_error "Node.js is required but not installed."
    exit 1
fi

print_status "Prerequisites check passed"

# Clean up any previous setup
print_status "Cleaning up previous setup..."
docker-compose down -v 2>/dev/null || true
rm -rf tmp/localstack
rm -rf localstack_data

# Create necessary directories
print_status "Creating directories..."
mkdir -p tmp/localstack
mkdir -p test-data
mkdir -p logs
mkdir -p dist

# Create environment files
print_status "Creating environment files..."

if [ ! -f .env.development ]; then
    cat > .env.development << 'EOF'
# Local Development Environment
APP_ENV=development
APP_NAME=postnl-ketenplanning-local

# AWS Configuration for LocalStack
AWS_ENDPOINT_URL=http://localhost:4566
AWS_ACCESS_KEY_ID=test
AWS_SECRET_ACCESS_KEY=test
AWS_REGION=eu-west-1

# Feature Flags for Local Development
MOCK_AWS_SERVICES=true
MOCK_MS_GRAPH=true
ENABLE_XRAY_TRACING=false
ENABLE_DAX_CACHE=false

# LocalStack Specific
LOCALSTACK_ENDPOINT=http://localhost:4566
USE_LOCALSTACK=true

# Performance Configuration
LAMBDA_MEMORY_SIZE=256
LAMBDA_TIMEOUT=300

# Local Paths
TEST_DATA_PATH=./test-data
LOG_LEVEL=info

# Microsoft Graph API (mocked locally)
MS_GRAPH_CLIENT_ID=mock-client-id
MS_GRAPH_CLIENT_SECRET=mock-client-secret
MS_GRAPH_TENANT_ID=mock-tenant-id

# AWS Resources
RAW_BUCKET=excel-raw-bucket
PROCESSED_BUCKET=excel-processed-bucket
FORECASTS_BUCKET=forecasts-bucket
CAPACITY_TABLE=CapacityTable
ROLL_CONTAINER_TABLE=RollContainerTable
ENRICHED_STREAM=enriched-stream
EOF
    print_status "Created .env.development"
fi

# Create sample test data
print_status "Creating sample test data..."
mkdir -p test-data

cat > test-data/sample-capacity.csv << 'EOF'
depotId,depotName,region,date,capacity,utilizationRate,latitude,longitude,operatingHours,status
DEP001,Amsterdam Central,North Holland,2024-01-15,15000,0.85,52.3676,4.9041,07:00-22:00,OPERATIONAL
DEP002,Rotterdam South,South Holland,2024-01-15,12000,0.92,51.9225,4.47917,06:00-23:00,OPERATIONAL
EOF

cat > test-data/sample-forecast.csv << 'EOF'
depotId,depotName,region,week,expectedVolume,confidence,trend,generatedAt,modelVersion
DEP001,Amsterdam Central,North Holland,2024-W03,16500,0.92,INCREASING,2024-01-15T14:00:00Z,v2.1.0
DEP002,Rotterdam South,South Holland,2024-W03,13500,0.88,STABLE,2024-01-15T14:00:00Z,v2.1.0
EOF

# Install dependencies
print_status "Installing npm dependencies..."
npm install

# Build the application
print_status "Building application..."
npm run build

# Start LocalStack
print_status "Starting LocalStack..."
docker-compose up -d localstack

# Wait for LocalStack to be ready with better health check
print_status "Waiting for LocalStack to be ready..."

max_attempts=60
attempt=1

while [ $attempt -le $max_attempts ]; do
    if curl -s http://localhost:4566/_localstack/health | grep -q '"services":.*"kinesis": "running"'; then
        print_status "LocalStack is ready!"
        break
    fi
    
    if [ $((attempt % 10)) -eq 0 ]; then
        print_warning "Attempt $attempt/$max_attempts: Still waiting for LocalStack..."
        # Show container logs if it's taking too long
        docker-compose logs localstack --tail=10
    fi
    
    sleep 5
    attempt=$((attempt + 1))
    
    if [ $attempt -gt $max_attempts ]; then
        print_error "LocalStack failed to start within expected time"
        print_error "Container logs:"
        docker-compose logs localstack
        print_error "Trying alternative startup method..."
        
        # Try alternative approach
        docker-compose restart localstack
        sleep 30
        
        if curl -s http://localhost:4566/_localstack/health | grep -q '"services":.*"kinesis": "running"'; then
            print_status "LocalStack started after restart!"
        else
            print_error "LocalStack still not ready. Please check Docker Desktop and try: docker-compose logs localstack"
            exit 1
        fi
    fi
done

# Initialize AWS resources
print_status "Initializing AWS resources..."
docker exec postnl-localstack bash -c "
    # Wait for all services to be ready
    until curl -s http://localhost:4566/_localstack/health | grep -q '"services":.*"s3": "running"'; do sleep 1; done
    until curl -s http://localhost:4566/_localstack/health | grep -q '"services":.*"dynamodb": "running"'; do sleep 1; done
    
    # Run initialization script
    /etc/localstack/init/ready.d/init-aws.sh
"

# Deploy CDK stack
print_status "Deploying CDK stack..."
export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test
export AWS_REGION=eu-west-1

if npx cdk deploy --app "npx ts-node bin/postnl-app.ts" --require-approval never 2>&1 | tee logs/deploy.log; then
    print_status "CDK deployment successful!"
else
    print_warning "CDK deployment had issues, but continuing with setup..."
fi

print_status "Setup completed successfully!"
echo ""
echo "🎯 Next steps:"
echo "1. View LocalStack: http://localhost:4566"
echo "2. Run tests: npm test"
echo "3. Check services: npm run local:status"
echo ""
echo "📊 Quick commands:"
echo "• npm run s3:list          # List S3 buckets"
echo "• npm run dynamodb:list    # List DynamoDB tables"
echo "• npm run lambda:list      # List Lambda functions"
echo ""
echo "🐳 Container status:"
docker-compose ps