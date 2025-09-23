import AWS from 'aws-sdk';

interface DaxClientInterface {
  get(params: AWS.DynamoDB.DocumentClient.GetItemInput): Promise<AWS.DynamoDB.DocumentClient.GetItemOutput>;
  query(params: AWS.DynamoDB.DocumentClient.QueryInput): Promise<AWS.DynamoDB.DocumentClient.QueryOutput>;
  scan(params: AWS.DynamoDB.DocumentClient.ScanInput): Promise<AWS.DynamoDB.DocumentClient.ScanOutput>;
  put(params: AWS.DynamoDB.DocumentClient.PutItemInput): Promise<AWS.DynamoDB.DocumentClient.PutItemOutput>;
  update(params: AWS.DynamoDB.DocumentClient.UpdateItemInput): Promise<AWS.DynamoDB.DocumentClient.UpdateItemOutput>;
}

class DaxClient implements DaxClientInterface {
  private client: AWS.DynamoDB.DocumentClient;

  constructor() {
    // Regular DynamoDB client as fallback
    const regularDynamoDB = new AWS.DynamoDB.DocumentClient({
      region: process.env.AWS_REGION || 'eu-west-1',
    });

    // Try to initialize DAX client if endpoint is available
    if (process.env.DAX_ENDPOINT && process.env.USE_DAX_CLIENT !== 'false') {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const AmazonDaxClient = require('amazon-dax-client');
        const dax = new AmazonDaxClient({
          endpoints: [process.env.DAX_ENDPOINT],
          region: process.env.AWS_REGION || 'eu-west-1',
        });
        
        this.client = new AWS.DynamoDB.DocumentClient({
          service: dax,
        });
        
        console.log('DAX client initialized successfully');
      } catch (error) {
        console.warn('Failed to initialize DAX client, using regular DynamoDB:', error);
        this.client = regularDynamoDB;
      }
    } else {
      console.log('Using regular DynamoDB client');
      this.client = regularDynamoDB;
    }
  }

  async get(params: AWS.DynamoDB.DocumentClient.GetItemInput): Promise<AWS.DynamoDB.DocumentClient.GetItemOutput> {
    return this.client.get(params).promise();
  }

  async query(params: AWS.DynamoDB.DocumentClient.QueryInput): Promise<AWS.DynamoDB.DocumentClient.QueryOutput> {
    return this.client.query(params).promise();
  }

  async scan(params: AWS.DynamoDB.DocumentClient.ScanInput): Promise<AWS.DynamoDB.DocumentClient.ScanOutput> {
    return this.client.scan(params).promise();
  }

  async put(params: AWS.DynamoDB.DocumentClient.PutItemInput): Promise<AWS.DynamoDB.DocumentClient.PutItemOutput> {
    return this.client.put(params).promise();
  }

  async update(params: AWS.DynamoDB.DocumentClient.UpdateItemInput): Promise<AWS.DynamoDB.DocumentClient.UpdateItemOutput> {
    return this.client.update(params).promise();
  }
}

// Singleton instance
export const daxClient = new DaxClient();