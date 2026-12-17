import type {
  Bundle,
  InvariantReport,
  Location,
  ShelterRequest,
  User,
} from '@blanket-run/shared';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ulid } from 'ulid';
import { expect } from 'vitest';
import { handler } from '../../src/handlers/api.js';
import {
  putBundle,
  putLocation,
  putRequest,
  putUser,
  wipeAllTables,
} from '../../src/lib/repos.js';
import { ensureTables } from '../../src/lib/tables.js';

export interface ApiCallOptions {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  userId?: string;
  body?: unknown;
  query?: Record<string, string | undefined>;
}

export interface ApiCallResult<T = any> {
  status: number;
  data: T;
}

export async function apiCall<T = any>(opts: ApiCallOptions): Promise<ApiCallResult<T>> {
  const cleanQuery: Record<string, string> = {};
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query)) {
      if (v !== undefined) {
        cleanQuery[k] = v;
      }
    }
  }

  const rawQueryString = new URLSearchParams(cleanQuery).toString();
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  if (opts.userId) {
    headers['x-dev-user'] = opts.userId;
  }

  const event: APIGatewayProxyEventV2 = {
    version: '2.0',
    routeKey: '$default',
    rawPath: opts.path,
    rawQueryString,
    headers,
    queryStringParameters: Object.keys(cleanQuery).length > 0 ? cleanQuery : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    isBase64Encoded: false,
    requestContext: {
      accountId: 'test',
      apiId: 'test',
      domainName: 'localhost',
      domainPrefix: 'localhost',
      http: {
        method: opts.method,
        path: opts.path,
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: 'vitest',
      },
      requestId: ulid(),
      routeKey: '$default',
      stage: '$default',
      time: new Date().toISOString(),
      timeEpoch: Date.now(),
    },
  };

  const res = await handler(event);
  const status = res.statusCode ?? 200;
  const data = res.body ? (JSON.parse(res.body) as T) : (undefined as T);
  return { status, data };
}

export interface TestFixtureWorld {
  admin: User;
  cpAdmin: User;
  otherCpAdmin: User;
  coordA: User;
  coordB: User;
  volunteers: User[];
  cp1: Location;
  cp2: Location;
  shelterA: Location;
  shelterB: Location;
  createBundle(overrides?: Partial<Bundle>): Promise<Bundle>;
  createRequest(overrides?: Partial<ShelterRequest>): Promise<ShelterRequest>;
  assertInvariantsClean(): Promise<InvariantReport>;
}

export async function setupCleanFixtureWorld(volunteerCount = 20): Promise<TestFixtureWorld> {
  await ensureTables();
  await wipeAllTables();

  const tag = ulid().slice(-6).toLowerCase();
  const now = new Date().toISOString();

  const cp1: Location = await putLocation({
    locationId: `cp-1-${tag}`,
    type: 'COLLECTION_POINT',
    name: 'Karol Bagh Test Point',
    area: 'Karol Bagh',
    lat: 28.6514,
    lng: 77.1907,
    contactName: 'Meera',
    contactPhone: '+91-90000-00001',
    openHours: '8am-8pm',
  });

  const cp2: Location = await putLocation({
    locationId: `cp-2-${tag}`,
    type: 'COLLECTION_POINT',
    name: 'Saket Test Point',
    area: 'Saket',
    lat: 28.5245,
    lng: 77.2066,
    contactName: 'Dev',
    contactPhone: '+91-90000-00002',
    openHours: '9am-9pm',
  });

  const shelterA: Location = await putLocation({
    locationId: `sh-a-${tag}`,
    type: 'SHELTER',
    name: 'Asha Test Shelter',
    area: 'Paharganj',
    lat: 28.6448,
    lng: 77.2111,
    contactName: 'Sunita',
    contactPhone: '+91-90000-00003',
    openHours: '24h',
  });

  const shelterB: Location = await putLocation({
    locationId: `sh-b-${tag}`,
    type: 'SHELTER',
    name: 'Roshni Test Shelter',
    area: 'Kashmere Gate',
    lat: 28.6675,
    lng: 77.2282,
    contactName: 'Imran',
    contactPhone: '+91-90000-00004',
    openHours: '24h',
  });

  const admin = await putUser({
    userId: `admin-${tag}`,
    name: 'Root Admin',
    role: 'ADMIN',
    locationIds: [],
    createdAt: now,
  });

  const cpAdmin = await putUser({
    userId: `cp-admin-${tag}`,
    name: 'Meera',
    role: 'COLLECTION_ADMIN',
    locationIds: [cp1.locationId],
    createdAt: now,
  });

  const otherCpAdmin = await putUser({
    userId: `cp-other-${tag}`,
    name: 'Dev',
    role: 'COLLECTION_ADMIN',
    locationIds: [cp2.locationId],
    createdAt: now,
  });

  const coordA = await putUser({
    userId: `coord-a-${tag}`,
    name: 'Sunita',
    role: 'SHELTER_COORD',
    locationIds: [shelterA.locationId],
    createdAt: now,
  });

  const coordB = await putUser({
    userId: `coord-b-${tag}`,
    name: 'Imran',
    role: 'SHELTER_COORD',
    locationIds: [shelterB.locationId],
    createdAt: now,
  });

  const volunteers: User[] = [];
  for (let i = 0; i < volunteerCount; i++) {
    const v = await putUser({
      userId: `vol-${i + 1}-${tag}`,
      name: i === 0 ? 'Priya' : i === 1 ? 'Aarav' : `Volunteer ${i + 1}`,
      role: 'VOLUNTEER',
      locationIds: [],
      createdAt: now,
    });
    volunteers.push(v);
  }

  return {
    admin,
    cpAdmin,
    otherCpAdmin,
    coordA,
    coordB,
    volunteers,
    cp1,
    cp2,
    shelterA,
    shelterB,
    async createBundle(overrides?: Partial<Bundle>): Promise<Bundle> {
      const ts = new Date().toISOString();
      const bundle: Bundle = {
        bundleId: ulid(),
        collectionPointId: cp1.locationId,
        category: 'BLANKET',
        qty: 10,
        status: 'AVAILABLE',
        rerouteNeeded: false,
        createdBy: cpAdmin.userId,
        createdAt: ts,
        updatedAt: ts,
        ...overrides,
      };
      return putBundle(bundle);
    },
    async createRequest(overrides?: Partial<ShelterRequest>): Promise<ShelterRequest> {
      const ts = new Date().toISOString();
      const qtyRequested = overrides?.qtyRequested ?? 25;
      const qtyDelivered = overrides?.qtyDelivered ?? 0;
      const qtyReserved = overrides?.qtyReserved ?? 0;
      const request: ShelterRequest = {
        requestId: ulid(),
        shelterId: shelterA.locationId,
        category: 'BLANKET',
        qtyRequested,
        qtyDelivered,
        qtyReserved,
        qtyOpen: overrides?.qtyOpen ?? qtyRequested - qtyDelivered - qtyReserved,
        urgency: 'HIGH',
        status: 'OPEN',
        createdAt: ts,
        updatedAt: ts,
        ...overrides,
      };
      return putRequest(request);
    },
    async assertInvariantsClean(): Promise<InvariantReport> {
      const res = await apiCall<InvariantReport>({
        method: 'GET',
        path: '/admin/invariants',
        userId: admin.userId,
      });
      expect(res.status).toBe(200);
      expect(res.data.violations).toEqual([]);
      expect(res.data.ok).toBe(true);
      return res.data;
    },
  };
}
