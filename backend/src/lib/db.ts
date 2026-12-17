import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { getConfig } from './config.js';

export type TableLogicalName =
  | 'Users'
  | 'Locations'
  | 'Bundles'
  | 'Requests'
  | 'Notifications'
  | 'Activity'
  | 'Weather';

export const LOGICAL_TABLES: TableLogicalName[] = [
  'Users',
  'Locations',
  'Bundles',
  'Requests',
  'Notifications',
  'Activity',
  'Weather',
];

let cachedKey = '';
let cachedRawClient: DynamoDBClient | null = null;
let cachedDocClient: DynamoDBDocumentClient | null = null;

export function getDynamoClients(): {
  raw: DynamoDBClient;
  doc: DynamoDBDocumentClient;
} {
  const cfg = getConfig();
  const key = `${cfg.awsRegion}|${cfg.dynamodbEndpoint ?? 'aws'}`;

  if (!cachedRawClient || !cachedDocClient || cachedKey !== key) {
    cachedKey = key;
    cachedRawClient = new DynamoDBClient({
      region: cfg.awsRegion,
      ...(cfg.dynamodbEndpoint
        ? {
            endpoint: cfg.dynamodbEndpoint,
            credentials: {
              accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'local',
              secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'local',
            },
          }
        : {}),
    });
    cachedDocClient = DynamoDBDocumentClient.from(cachedRawClient, {
      marshallOptions: {
        removeUndefinedValues: true,
      },
    });
  }

  return { raw: cachedRawClient, doc: cachedDocClient };
}

export function getDocClient(): DynamoDBDocumentClient {
  return getDynamoClients().doc;
}

export function tableName(logical: TableLogicalName): string {
  return `${getConfig().tablePrefix}${logical}`;
}
