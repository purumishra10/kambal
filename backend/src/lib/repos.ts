import { cityOf, type City } from '@blanket-run/shared';
import {
  BatchWriteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import type {
  Activity,
  Bundle,
  BundleStatus,
  Location,
  LocationType,
  Notification,
  RequestStatus,
  ShelterRequest,
  User,
  WeatherRecord,
} from '@blanket-run/shared';
import { ulid } from 'ulid';
import { getDocClient, LOGICAL_TABLES, tableName, type TableLogicalName } from './db.js';

// ---- Users ----

export async function getUserById(userId: string): Promise<User | null> {
  const res = await getDocClient().send(
    new GetCommand({
      TableName: tableName('Users'),
      Key: { userId },
      ConsistentRead: true,
    }),
  );
  return (res.Item as User | undefined) ?? null;
}

export async function putUser(user: User): Promise<User> {
  await getDocClient().send(
    new PutCommand({
      TableName: tableName('Users'),
      Item: user,
    }),
  );
  return user;
}

export async function listUsers(): Promise<User[]> {
  const res = await getDocClient().send(
    new ScanCommand({
      TableName: tableName('Users'),
    }),
  );
  return (res.Items as User[] | undefined) ?? [];
}

// ---- Locations ----

export async function getLocationById(locationId: string): Promise<Location | null> {
  const res = await getDocClient().send(
    new GetCommand({
      TableName: tableName('Locations'),
      Key: { locationId },
    }),
  );
  return (res.Item as Location | undefined) ?? null;
}

export async function listLocations(type?: LocationType, city?: City): Promise<Location[]> {
  const res = await getDocClient().send(
    new ScanCommand({
      TableName: tableName('Locations'),
      ...(type
        ? {
            FilterExpression: '#type = :type',
            ExpressionAttributeNames: { '#type': 'type' },
            ExpressionAttributeValues: { ':type': type },
          }
        : {}),
    }),
  );
  const items = (res.Items as Location[] | undefined) ?? [];
  return items.filter(row => !city || cityOf(row) === city).sort((a, b) => a.name.localeCompare(b.name));
}

export async function putLocation(loc: Location): Promise<Location> {
  await getDocClient().send(
    new PutCommand({
      TableName: tableName('Locations'),
      Item: loc,
    }),
  );
  return loc;
}

// ---- Bundles ----

export async function getBundleById(
  bundleId: string,
  consistent = false,
): Promise<Bundle | null> {
  const res = await getDocClient().send(
    new GetCommand({
      TableName: tableName('Bundles'),
      Key: { bundleId },
      ConsistentRead: consistent,
    }),
  );
  return (res.Item as Bundle | undefined) ?? null;
}

export async function putBundle(bundle: Bundle): Promise<Bundle> {
  await getDocClient().send(
    new PutCommand({
      TableName: tableName('Bundles'),
      Item: bundle,
    }),
  );
  return bundle;
}

export async function queryBundlesByStatus(status: BundleStatus): Promise<Bundle[]> {
  const res = await getDocClient().send(
    new QueryCommand({
      TableName: tableName('Bundles'),
      IndexName: 'byStatus',
      KeyConditionExpression: '#status = :status',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':status': status },
      ScanIndexForward: false,
    }),
  );
  return (res.Items as Bundle[] | undefined) ?? [];
}

export async function queryBundlesByCollectionPoint(
  collectionPointId: string,
): Promise<Bundle[]> {
  const res = await getDocClient().send(
    new QueryCommand({
      TableName: tableName('Bundles'),
      IndexName: 'byCollectionPoint',
      KeyConditionExpression: 'collectionPointId = :cpId',
      ExpressionAttributeValues: { ':cpId': collectionPointId },
      ScanIndexForward: false,
    }),
  );
  return (res.Items as Bundle[] | undefined) ?? [];
}

export async function queryBundlesByClaimant(claimedBy: string): Promise<Bundle[]> {
  const res = await getDocClient().send(
    new QueryCommand({
      TableName: tableName('Bundles'),
      IndexName: 'byClaimant',
      KeyConditionExpression: 'claimedBy = :uid',
      ExpressionAttributeValues: { ':uid': claimedBy },
      ScanIndexForward: false,
    }),
  );
  return (res.Items as Bundle[] | undefined) ?? [];
}

export async function queryBundlesByRequest(requestId: string): Promise<Bundle[]> {
  const res = await getDocClient().send(
    new QueryCommand({
      TableName: tableName('Bundles'),
      IndexName: 'byRequest',
      KeyConditionExpression: 'requestId = :rid',
      ExpressionAttributeValues: { ':rid': requestId },
      ScanIndexForward: false,
    }),
  );
  return (res.Items as Bundle[] | undefined) ?? [];
}

export async function scanAllBundles(): Promise<Bundle[]> {
  const res = await getDocClient().send(
    new ScanCommand({
      TableName: tableName('Bundles'),
    }),
  );
  const items = (res.Items as Bundle[] | undefined) ?? [];
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// ---- Requests ----

export async function getRequestById(
  requestId: string,
  consistent = false,
): Promise<ShelterRequest | null> {
  const res = await getDocClient().send(
    new GetCommand({
      TableName: tableName('Requests'),
      Key: { requestId },
      ConsistentRead: consistent,
    }),
  );
  return (res.Item as ShelterRequest | undefined) ?? null;
}

export async function putRequest(request: ShelterRequest): Promise<ShelterRequest> {
  await getDocClient().send(
    new PutCommand({
      TableName: tableName('Requests'),
      Item: request,
    }),
  );
  return request;
}

export async function queryRequestsByStatus(status: RequestStatus): Promise<ShelterRequest[]> {
  const res = await getDocClient().send(
    new QueryCommand({
      TableName: tableName('Requests'),
      IndexName: 'byStatus',
      KeyConditionExpression: '#status = :status',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':status': status },
      ScanIndexForward: false,
    }),
  );
  return (res.Items as ShelterRequest[] | undefined) ?? [];
}

export async function queryRequestsByShelter(shelterId: string): Promise<ShelterRequest[]> {
  const res = await getDocClient().send(
    new QueryCommand({
      TableName: tableName('Requests'),
      IndexName: 'byShelter',
      KeyConditionExpression: 'shelterId = :sid',
      ExpressionAttributeValues: { ':sid': shelterId },
      ScanIndexForward: false,
    }),
  );
  return (res.Items as ShelterRequest[] | undefined) ?? [];
}

export async function scanAllRequests(): Promise<ShelterRequest[]> {
  const res = await getDocClient().send(
    new ScanCommand({
      TableName: tableName('Requests'),
    }),
  );
  const items = (res.Items as ShelterRequest[] | undefined) ?? [];
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// ---- Notifications ----

export async function listNotificationsForUser(userId: string): Promise<Notification[]> {
  const res = await getDocClient().send(
    new QueryCommand({
      TableName: tableName('Notifications'),
      KeyConditionExpression: 'userId = :uid',
      ExpressionAttributeValues: { ':uid': userId },
      ScanIndexForward: false,
      Limit: 50,
    }),
  );
  return (res.Items as Notification[] | undefined) ?? [];
}

export async function markNotificationRead(
  userId: string,
  idOrSk: string,
): Promise<Notification | null> {
  const items = await listNotificationsForUser(userId);
  const target = items.find((n) => n.notificationId === idOrSk || n.sk === idOrSk);
  if (!target) {
    return null;
  }
  const now = new Date().toISOString();
  const res = await getDocClient().send(
    new UpdateCommand({
      TableName: tableName('Notifications'),
      Key: { userId, sk: target.sk },
      UpdateExpression: 'SET readAt = :now',
      ExpressionAttributeValues: { ':now': now },
      ReturnValues: 'ALL_NEW',
    }),
  );
  return (res.Attributes as Notification | undefined) ?? null;
}

// ---- Activity ----

export async function writeActivity(input: {
  city?: City;
  type: string;
  actorId: string;
  actorName: string;
  summary: string;
  entityId?: string;
  meta?: Record<string, unknown>;
}): Promise<Activity> {
  const now = new Date().toISOString();
  const id = ulid();
  const item: Activity = {
    pk: 'ACT',
    city: cityOf(input),
    sk: `${now}#${id}`,
    activityId: id,
    type: input.type,
    actorId: input.actorId,
    actorName: input.actorName,
    summary: input.summary,
    entityId: input.entityId,
    meta: input.meta,
    createdAt: now,
  };

  await getDocClient().send(
    new PutCommand({
      TableName: tableName('Activity'),
      Item: item,
    }),
  );
  return item;
}

export async function listActivity(limit = 20, city?: City): Promise<Activity[]> {
  const result: Activity[] = [];
  let cursor: Record<string, unknown> | undefined;
  // Filter before taking the final limit, even if other cities fill a page.
  do {
    const page = await getDocClient().send(new QueryCommand({
      TableName: tableName('Activity'),
      KeyConditionExpression: 'pk = :pk',
      ExpressionAttributeValues: { ':pk': 'ACT' },
      ScanIndexForward: false,
      ExclusiveStartKey: cursor,
      Limit: city ? Math.max(50, limit) : limit,
    }));
    for (const row of (page.Items ?? []) as Activity[]) {
      if (!city || cityOf(row) === city) result.push(row);
      if (result.length === limit) return result;
    }
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  return result;
}

// ---- Weather ----

export async function getWeatherByLocation(locationId: string): Promise<WeatherRecord | null> {
  const res = await getDocClient().send(
    new GetCommand({
      TableName: tableName('Weather'),
      Key: { locationId },
    }),
  );
  return (res.Item as WeatherRecord | undefined) ?? null;
}

export async function putWeather(record: WeatherRecord): Promise<WeatherRecord> {
  await getDocClient().send(
    new PutCommand({
      TableName: tableName('Weather'),
      Item: record,
    }),
  );
  return record;
}

export async function listWeather(): Promise<WeatherRecord[]> {
  const res = await getDocClient().send(
    new ScanCommand({
      TableName: tableName('Weather'),
    }),
  );
  return (res.Items as WeatherRecord[] | undefined) ?? [];
}

// ---- Wipe helper for demo:reset ----

const TABLE_KEYS: Record<TableLogicalName, string[]> = {
  Users: ['userId'],
  Locations: ['locationId'],
  Bundles: ['bundleId'],
  Requests: ['requestId'],
  Notifications: ['userId', 'sk'],
  Activity: ['pk', 'sk'],
  Weather: ['locationId'],
};

export async function wipeAllTables(opts?: { preserveUsersTable?: boolean }): Promise<void> {
  const doc = getDocClient();
  for (const logical of LOGICAL_TABLES) {
    if (logical === 'Users' && opts?.preserveUsersTable) {
      continue;
    }
    const tName = tableName(logical);
    const keyAttrs = TABLE_KEYS[logical];
    let lastEvaluatedKey: Record<string, unknown> | undefined;

    do {
      const scan = await doc.send(
        new ScanCommand({
          TableName: tName,
          ExclusiveStartKey: lastEvaluatedKey,
        }),
      );
      const items = scan.Items ?? [];
      lastEvaluatedKey = scan.LastEvaluatedKey;

      for (let i = 0; i < items.length; i += 25) {
        const chunk = items.slice(i, i + 25);
        await doc.send(
          new BatchWriteCommand({
            RequestItems: {
              [tName]: chunk.map((item) => {
                const key: Record<string, unknown> = {};
                for (const k of keyAttrs) {
                  key[k] = item[k];
                }
                return { DeleteRequest: { Key: key } };
              }),
            },
          }),
        );
      }
    } while (lastEvaluatedKey);
  }
}
