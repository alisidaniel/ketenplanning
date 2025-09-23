export const mockCsvData = `depotId,depotName,region,date,capacity,utilizationRate,latitude,longitude,operatingHours,status
DEP001,Amsterdam Central,North Holland,2024-01-15,15000,0.85,52.3676,4.9041,07:00-22:00,OPERATIONAL
DEP002,Rotterdam South,South Holland,2024-01-15,12000,0.92,51.9225,4.47917,06:00-23:00,OPERATIONAL`;


export const mockParsedCsvData = [
  {
    depotId: 'DEP001',
    depotName: 'Amsterdam Central',
    region: 'North Holland',
    date: '2024-01-15',
    capacity: 15000,
    utilizationRate: 0.85,
    latitude: 52.3676,
    longitude: 4.9041,
    operatingHours: '07:00-22:00',
    status: 'OPERATIONAL'
  },
  {
    depotId: 'DEP002', 
    depotName: 'Rotterdam South',
    region: 'South Holland',
    date: '2024-01-15',
    capacity: 12000,
    utilizationRate: 0.92,
    latitude: 51.9225,
    longitude: 4.47917,
    operatingHours: '06:00-23:00',
    status: 'OPERATIONAL'
  }
];


export const mockCapacityData = [
    {
      depotId: 'DEP001',
      depotName: 'Amsterdam Central',
      region: 'North Holland',
      date: '2024-01-15',
      capacity: 15000,
      utilizationRate: 0.85,
      latitude: 52.3676,
      longitude: 4.9041,
      operatingHours: '07:00-22:00',
      status: 'OPERATIONAL'
    },
    {
      depotId: 'DEP002',
      depotName: 'Rotterdam South',
      region: 'South Holland',
      date: '2024-01-15',
      capacity: 12000,
      utilizationRate: 0.92,
      latitude: 51.9225,
      longitude: 4.47917,
      operatingHours: '06:00-23:00',
      status: 'OPERATIONAL'
    }
  ];
  
  export const mockForecastData = [
    {
      depotId: 'DEP001',
      depotName: 'Amsterdam Central',
      region: 'North Holland',
      week: '2024-W03',
      expectedVolume: 16500,
      confidence: 0.92,
      trend: 'INCREASING',
      generatedAt: '2024-01-15T14:00:00Z',
      modelVersion: 'v2.1.0'
    }
  ];
  
  export const mockIotEvent = {
    containerId: 'CONT001',
    timestamp: Date.now(),
    location: {
      latitude: 52.3676,
      longitude: 4.9041
    },
    status: 'MOVING' as const,
    depotId: 'DEP001'
  };
  
  export const mockScanEvent = {
    containerId: 'CONT001',
    timestamp: Date.now(),
    destinationDepot: 'DEP001',
    scanType: 'PICKUP' as const,
    parcelsCount: 45
  };
  
  export const mockS3Event = {
    Records: [{
      eventVersion: '2.1',
      eventSource: 'aws:s3',
      awsRegion: 'eu-west-1',
      eventTime: '2024-01-15T10:00:00Z',
      eventName: 'ObjectCreated:Put',
      s3: {
        s3SchemaVersion: '1.0',
        configurationId: 'test-config',
        bucket: {
          name: 'test-bucket',
          ownerIdentity: { principalId: 'TEST' },
          arn: 'arn:aws:s3:::test-bucket'
        },
        object: {
          key: 'capacity/postnl-depot-capacity.csv',
          size: 1024,
          eTag: 'test-etag',
          versionId: 'test-version',
          sequencer: 'test'
        }
      }
    }]
  };
  
  export const mockKinesisEvent = {
    Records: [{
      kinesis: {
        kinesisSchemaVersion: '1.0',
        partitionKey: 'test-key',
        sequenceNumber: '1',
        data: Buffer.from(JSON.stringify(mockIotEvent)).toString('base64'),
        approximateArrivalTimestamp: Date.now() / 1000
      },
      eventSource: 'aws:kinesis',
      eventVersion: '1.0',
      eventID: '1',
      eventName: 'aws:kinesis:record',
      invokeIdentityArn: 'arn:aws:iam::123456789012:role/test-role',
      awsRegion: 'eu-west-1',
      eventSourceARN: 'arn:aws:kinesis:eu-west-1:123456789012:stream/test-stream'
    }]
  };