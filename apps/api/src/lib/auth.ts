import { PutCommand } from '@aws-sdk/lib-dynamodb';
import type { Role, User } from '@blanket-run/shared';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { getConfig } from './config.js';
import { getDocClient, tableName } from './db.js';
import { forbiddenError, unauthenticatedError } from './errors.js';
import { getUserById } from './repos.js';

const ROLE_PRECEDENCE: Role[] = ['ADMIN', 'SHELTER_COORD', 'COLLECTION_ADMIN', 'VOLUNTEER'];

function getHeaderCaseInsensitive(
  headers: Record<string, string | undefined> | undefined,
  targetName: string,
): string | undefined {
  if (!headers) return undefined;
  const lower = targetName.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower && v !== undefined) {
      return v.trim();
    }
  }
  return undefined;
}

function parseCognitoGroups(rawGroups: unknown): Role {
  const list: string[] = Array.isArray(rawGroups)
    ? rawGroups.map(String)
    : typeof rawGroups === 'string'
      ? rawGroups
          .replace(/^\[|\]$/g, '')
          .split(/[\s,]+/)
          .filter(Boolean)
      : [];

  for (const candidate of ROLE_PRECEDENCE) {
    if (list.includes(candidate)) {
      return candidate;
    }
  }
  return 'VOLUNTEER';
}

function formatFallbackName(userId: string): string {
  const cleaned = userId.replace(/^(vol|ca|sc|adm|user)[-_]/i, '');
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

async function getOrAutoCreateVolunteer(userId: string, displayName?: string): Promise<User> {
  const existing = await getUserById(userId);
  if (existing) {
    return existing;
  }

  const created: User = {
    userId,
    name: displayName || formatFallbackName(userId),
    role: 'VOLUNTEER',
    locationIds: [],
    createdAt: new Date().toISOString(),
  };

  try {
    await getDocClient().send(
      new PutCommand({
        TableName: tableName('Users'),
        Item: created,
        ConditionExpression: 'attribute_not_exists(userId)',
      }),
    );
    return created;
  } catch (err: any) {
    if (err?.name === 'ConditionalCheckFailedException') {
      const raced = await getUserById(userId);
      if (raced) return raced;
    }
    throw err;
  }
}

export async function getUser(event: APIGatewayProxyEventV2): Promise<User> {
  const cfg = getConfig();

  if (cfg.authMode === 'dev') {
    const devUserId = getHeaderCaseInsensitive(event.headers, 'x-dev-user');
    if (!devUserId) {
      throw unauthenticatedError('Missing x-dev-user header in dev auth mode');
    }
    return getOrAutoCreateVolunteer(devUserId);
  }

  const jwtClaims = (event.requestContext as any)?.authorizer?.jwt?.claims as
    | Record<string, unknown>
    | undefined;
  const sub = typeof jwtClaims?.sub === 'string' ? jwtClaims.sub : undefined;
  if (!sub) {
    throw unauthenticatedError('Missing Cognito JWT claims');
  }

  const claimName =
    (typeof jwtClaims?.name === 'string' && jwtClaims.name) ||
    (typeof jwtClaims?.email === 'string' && jwtClaims.email) ||
    sub;
  const groupRole = parseCognitoGroups(jwtClaims?.['cognito:groups']);
  const userRow = await getOrAutoCreateVolunteer(sub, claimName);

  return {
    ...userRow,
    name: userRow.name || claimName,
    role: groupRole !== 'VOLUNTEER' ? groupRole : userRow.role,
  };
}

export function requireRoles(user: User, allowedRoles: Role[]): void {
  if (user.role === 'ADMIN') return;
  if (!allowedRoles.includes(user.role)) {
    throw forbiddenError(
      `Role ${user.role} cannot perform this action (requires ${allowedRoles.join(' or ')})`,
    );
  }
}

export function requireLocationAccess(user: User, requiredRole: Role, locationId: string): void {
  if (user.role === 'ADMIN') return;
  if (user.role !== requiredRole) {
    throw forbiddenError(`Role ${user.role} cannot manage this location`);
  }
  if (!user.locationIds.includes(locationId)) {
    throw forbiddenError(`User ${user.userId} does not have access to location ${locationId}`);
  }
}
