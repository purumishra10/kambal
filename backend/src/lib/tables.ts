import {
  CreateTableCommand,
  type CreateTableCommandInput,
  DescribeTableCommand,
} from '@aws-sdk/client-dynamodb';
import { getDynamoClients, tableName } from './db.js';

function getTableDefinitions(): CreateTableCommandInput[] {
  return [
    {
      TableName: tableName('Users'),
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [{ AttributeName: 'userId', AttributeType: 'S' }],
      KeySchema: [{ AttributeName: 'userId', KeyType: 'HASH' }],
    },
    {
      TableName: tableName('Locations'),
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [{ AttributeName: 'locationId', AttributeType: 'S' }],
      KeySchema: [{ AttributeName: 'locationId', KeyType: 'HASH' }],
    },
    {
      TableName: tableName('Bundles'),
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [
        { AttributeName: 'bundleId', AttributeType: 'S' },
        { AttributeName: 'status', AttributeType: 'S' },
        { AttributeName: 'createdAt', AttributeType: 'S' },
        { AttributeName: 'collectionPointId', AttributeType: 'S' },
        { AttributeName: 'claimedBy', AttributeType: 'S' },
        { AttributeName: 'claimedAt', AttributeType: 'S' },
        { AttributeName: 'requestId', AttributeType: 'S' },
        { AttributeName: 'assignedAt', AttributeType: 'S' },
      ],
      KeySchema: [{ AttributeName: 'bundleId', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: [
        {
          IndexName: 'byStatus',
          KeySchema: [
            { AttributeName: 'status', KeyType: 'HASH' },
            { AttributeName: 'createdAt', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
        {
          IndexName: 'byCollectionPoint',
          KeySchema: [
            { AttributeName: 'collectionPointId', KeyType: 'HASH' },
            { AttributeName: 'createdAt', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
        {
          IndexName: 'byClaimant',
          KeySchema: [
            { AttributeName: 'claimedBy', KeyType: 'HASH' },
            { AttributeName: 'claimedAt', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
        {
          IndexName: 'byRequest',
          KeySchema: [
            { AttributeName: 'requestId', KeyType: 'HASH' },
            { AttributeName: 'assignedAt', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
      ],
    },
    {
      TableName: tableName('Requests'),
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [
        { AttributeName: 'requestId', AttributeType: 'S' },
        { AttributeName: 'shelterId', AttributeType: 'S' },
        { AttributeName: 'status', AttributeType: 'S' },
        { AttributeName: 'createdAt', AttributeType: 'S' },
      ],
      KeySchema: [{ AttributeName: 'requestId', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: [
        {
          IndexName: 'byShelter',
          KeySchema: [
            { AttributeName: 'shelterId', KeyType: 'HASH' },
            { AttributeName: 'createdAt', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
        {
          IndexName: 'byStatus',
          KeySchema: [
            { AttributeName: 'status', KeyType: 'HASH' },
            { AttributeName: 'createdAt', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
      ],
    },
    {
      TableName: tableName('Notifications'),
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [
        { AttributeName: 'userId', AttributeType: 'S' },
        { AttributeName: 'sk', AttributeType: 'S' },
      ],
      KeySchema: [
        { AttributeName: 'userId', KeyType: 'HASH' },
        { AttributeName: 'sk', KeyType: 'RANGE' },
      ],
    },
    {
      TableName: tableName('Activity'),
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [
        { AttributeName: 'pk', AttributeType: 'S' },
        { AttributeName: 'sk', AttributeType: 'S' },
      ],
      KeySchema: [
        { AttributeName: 'pk', KeyType: 'HASH' },
        { AttributeName: 'sk', KeyType: 'RANGE' },
      ],
    },
    {
      TableName: tableName('Weather'),
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [{ AttributeName: 'locationId', AttributeType: 'S' }],
      KeySchema: [{ AttributeName: 'locationId', KeyType: 'HASH' }],
    },
  ];
}

export async function ensureTables(): Promise<string[]> {
  const { raw } = getDynamoClients();
  const createdOrExisting: string[] = [];

  for (const def of getTableDefinitions()) {
    const name = def.TableName!;
    let alreadyActive = false;

    try {
      const existing = await raw.send(new DescribeTableCommand({ TableName: name }));
      if (existing.Table?.TableStatus === 'ACTIVE') {
        alreadyActive = true;
      }
    } catch (err: any) {
      if (err?.name === 'ResourceNotFoundException') {
        try {
          await raw.send(new CreateTableCommand(def));
        } catch (createErr: any) {
          if (createErr?.name !== 'ResourceInUseException') {
            throw createErr;
          }
        }
      } else {
        throw err;
      }
    }

    if (!alreadyActive) {
      for (let attempt = 0; attempt < 25; attempt++) {
        const desc = await raw.send(new DescribeTableCommand({ TableName: name }));
        if (desc.Table?.TableStatus === 'ACTIVE') {
          break;
        }
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    createdOrExisting.push(name);
  }

  return createdOrExisting;
}
