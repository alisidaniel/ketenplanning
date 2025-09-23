#!/bin/bash

echo "🚀 Deploying to LocalStack..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker Desktop first."
    exit 1
fi

# Check if LocalStack is running
if ! curl -s http://localhost:4566/health > /dev/null; then
    echo "🐳 Starting LocalStack..."
    docker-compose up -d localstack
    sleep 20
fi

# Wait for LocalStack to be ready
echo "⏳ Waiting for LocalStack services..."
until curl -s http://localhost:4566/health | grep -q '"s3": "running"'; do
    sleep 2
done

# Create lambda directories if they don't exist
echo "📁 Ensuring lambda directories exist..."
mkdir -p lambda/{excel-parser,event-processor,dynamodb-resolver,s3-resolver}

# Create placeholder lambda
for dir in excel-parser event-processor dynamodb-resolver s3-resolver; do
    if [ ! -f "lambda/$dir/index.ts" ]; then
        echo "📝 Creating placeholder for lambda/$dir"
        cat > "lambda/$dir/index.ts" << 'EOF'
export const handler = async (event: any) => {
    console.log('Lambda executed:', process.env.AWS_LAMBDA_FUNCTION_NAME);
    return { statusCode: 200, body: JSON.stringify({ success: true }) };
};
EOF
    fi
done

# Deploy to LocalStack
echo "🏗️ Deploying CDK stack to LocalStack..."
AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test AWS_ENDPOINT_URL=http://localhost:4566 \
npx cdk deploy --app 'npx ts-node bin/app.ts' --require-approval never

echo "✅ Deployment completed! Access LocalStack at: http://localhost:4566"