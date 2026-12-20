import {
  ImpactSummarySchema,
  type ImpactSummary,
  type Location,
  type Notification,
  type User,
} from '@blanket-run/shared';
import { CreateTableCommand } from '@aws-sdk/client-dynamodb';
import { describe, expect, it, vi } from 'vitest';
import { loadSeedFile } from '../scripts/seed.js';
import { handler } from '../src/handlers/api.js';
import { BedrockClassifier } from '../src/lib/classifier.js';
import { getDynamoClients } from '../src/lib/db.js';
import { SnsNotifier } from '../src/lib/notifier.js';
import { getUserById, putUser } from '../src/lib/repos.js';
import { ensureTables } from '../src/lib/tables.js';
import { apiCall, setupCleanFixtureWorld } from './helpers/fixtures.js';

describe('Handoff Phase 1 & Phase 2 features', () => {
  it('(1A.6) data/seed.json validates cleanly and all references resolve', () => {
    const seed = loadSeedFile();
    expect(seed.locations.length).toBeGreaterThanOrEqual(9);
    expect(seed.users.length).toBeGreaterThanOrEqual(8);
    expect(seed.bundles.length).toBeGreaterThanOrEqual(10);
    expect(seed.requests.length).toBeGreaterThanOrEqual(5);

    const cpIds = new Set(
      seed.locations.filter((l) => l.type === 'COLLECTION_POINT').map((l) => l.locationId),
    );
    const shelterIds = new Set(
      seed.locations.filter((l) => l.type === 'SHELTER').map((l) => l.locationId),
    );
    const userIds = new Set(seed.users.map((u) => u.userId));

    for (const b of seed.bundles) {
      expect(cpIds.has(b.collectionPointId)).toBe(true);
      expect(userIds.has(b.createdBy)).toBe(true);
    }
    for (const r of seed.requests) {
      expect(shelterIds.has(r.shelterId)).toBe(true);
    }
  });

  it('(1C.4) GET /impact returns empty summary initially, then accurate live aggregates and confirmed ratio', async () => {
    const world = await setupCleanFixtureWorld(2);
    const [vol1, vol2] = world.volunteers;

    const emptyRes = await apiCall<ImpactSummary>({
      method: 'GET',
      path: '/impact',
      userId: vol1!.userId,
    });
    expect(emptyRes.status).toBe(200);
    const parsedEmpty = ImpactSummarySchema.parse(emptyRes.data);
    expect(parsedEmpty.totalItemsDelivered).toBe(0);
    expect(parsedEmpty.bundlesDelivered).toBe(0);
    expect(parsedEmpty.confirmedRatio).toBe(0);

    // Deliver two bundles by two volunteers to two different shelters
    const reqA = await world.createRequest({
      shelterId: world.shelterA.locationId,
      category: 'BLANKET',
      qtyRequested: 20,
      urgency: 'HIGH',
    });
    const reqB = await world.createRequest({
      shelterId: world.shelterB.locationId,
      category: 'JACKET',
      qtyRequested: 15,
      urgency: 'MEDIUM',
    });

    const b1 = await world.createBundle({ category: 'BLANKET', qty: 10 });
    const b2 = await world.createBundle({ category: 'JACKET', qty: 6 });

    // Volunteer 1 completes delivery to Shelter A, and coordinator confirms receipt of 9 (discrepancy)
    await apiCall({ method: 'POST', path: `/bundles/${b1.bundleId}/claim`, userId: vol1!.userId });
    await apiCall({
      method: 'POST',
      path: `/bundles/${b1.bundleId}/assign`,
      userId: vol1!.userId,
      body: { requestId: reqA.requestId },
    });
    await apiCall({ method: 'POST', path: `/bundles/${b1.bundleId}/pickup`, userId: vol1!.userId });
    await apiCall({ method: 'POST', path: `/bundles/${b1.bundleId}/deliver`, userId: vol1!.userId });
    await apiCall({
      method: 'POST',
      path: `/bundles/${b1.bundleId}/confirm-receipt`,
      userId: world.coordA.userId,
      body: { receivedQty: 9 },
    });

    // Volunteer 2 completes delivery to Shelter B (unconfirmed so far)
    await apiCall({ method: 'POST', path: `/bundles/${b2.bundleId}/claim`, userId: vol2!.userId });
    await apiCall({
      method: 'POST',
      path: `/bundles/${b2.bundleId}/assign`,
      userId: vol2!.userId,
      body: { requestId: reqB.requestId },
    });
    await apiCall({ method: 'POST', path: `/bundles/${b2.bundleId}/pickup`, userId: vol2!.userId });
    await apiCall({ method: 'POST', path: `/bundles/${b2.bundleId}/deliver`, userId: vol2!.userId });

    const impactRes = await apiCall<ImpactSummary>({
      method: 'GET',
      path: '/impact',
      userId: vol1!.userId,
    });
    expect(impactRes.status).toBe(200);
    const parsed = ImpactSummarySchema.parse(impactRes.data);

    // 9 confirmed blankets + 6 delivered jackets = 15 items
    expect(parsed.totalItemsDelivered).toBe(15);
    expect(parsed.itemsDeliveredByCategory.BLANKET).toBe(9);
    expect(parsed.itemsDeliveredByCategory.JACKET).toBe(6);
    expect(parsed.itemsDeliveredByCategory.SWEATER).toBe(0);
    expect(parsed.bundlesDelivered).toBe(2);
    expect(parsed.sheltersServed).toBe(2);
    expect(parsed.activeVolunteers).toBe(2);
    expect(parsed.confirmedRatio).toBe(0.5);
    expect(parsed.recentDeliveries).toHaveLength(2);
    expect(parsed.recentDeliveries.some((d) => d.shelterName === world.shelterA.name)).toBe(true);
  });

  it('(2.5) SnsNotifier persists in-app notification rows AND publishes to SNS topic', async () => {
    const world = await setupCleanFixtureWorld(2);
    const [vol] = world.volunteers;
    const sendSpy = vi.fn().mockResolvedValue({ MessageId: 'sns-msg-1' });

    const notifier = new SnsNotifier({
      topicArn: 'arn:aws:sns:ap-south-1:123456789012:blanketrun-test-alerts',
      snsClient: { send: sendSpy },
    });

    await notifier.notify({
      userId: vol!.userId,
      type: 'BUNDLE_REROUTE_NEEDED',
      message: 'Shelter need reduced — choose a new shelter',
      bundleId: 'b-test-1',
    });

    expect(sendSpy).toHaveBeenCalledTimes(1);
    const publishedCmd = sendSpy.mock.calls[0]![0];
    expect(publishedCmd.input.TopicArn).toBe(
      'arn:aws:sns:ap-south-1:123456789012:blanketrun-test-alerts',
    );
    // AWS SNS strictly rejects non-ASCII characters in Subject
    expect(publishedCmd.input.Subject).toMatch(/^[\x20-\x7E]{1,100}$/);
    expect(publishedCmd.input.Message).toContain('Shelter need reduced');
    expect(publishedCmd.input.MessageAttributes.type.StringValue).toBe('BUNDLE_REROUTE_NEEDED');

    // In-app notification row was also persisted in DynamoDB
    const notifs = await apiCall<Notification[]>({
      method: 'GET',
      path: '/notifications',
      userId: vol!.userId,
    });
    expect(notifs.data.some((n) => n.bundleId === 'b-test-1')).toBe(true);
  });

  it('(2.6) BedrockClassifier parses Converse API JSON and /intake/upload-url enforces RBAC', async () => {
    const world = await setupCleanFixtureWorld(1);
    const [vol] = world.volunteers;

    // Volunteer cannot request an intake upload URL
    const forbiddenRes = await apiCall({
      method: 'POST',
      path: '/intake/upload-url',
      userId: vol!.userId,
      body: { contentType: 'image/png' },
    });
    expect(forbiddenRes.status).toBe(403);

    // Without INTAKE_BUCKET locally, COLLECTION_ADMIN receives clear 400 VALIDATION
    const missingBucketRes = await apiCall<{ error: { code: string } }>({
      method: 'POST',
      path: '/intake/upload-url',
      userId: world.cpAdmin.userId,
      body: { contentType: 'image/png' },
    });
    expect(missingBucketRes.status).toBe(400);
    expect(missingBucketRes.data.error.code).toBe('VALIDATION');

    // BedrockClassifier extracts and validates structured suggestions from Converse output
    const bedrockSend = vi.fn().mockResolvedValue({
      output: {
        message: {
          content: [
            {
              text: '```json\n{"suggestions":[{"category":"BLANKET","qty":14,"confidence":0.92},{"category":"SWEATER","qty":7,"confidence":0.84}],"notes":"Folded wool blankets and sweaters"}\n```',
            },
          ],
        },
      },
    });

    const classifier = new BedrockClassifier({
      modelId: 'amazon.nova-lite-v1:0',
      bedrockClient: { send: bedrockSend },
    });

    const result = await classifier.analyze({
      bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47]),
      format: 'png',
    });

    expect(bedrockSend).toHaveBeenCalledTimes(1);
    expect(result.suggestions).toHaveLength(2);
    expect(result.suggestions[0]).toEqual({ category: 'BLANKET', qty: 14, confidence: 0.92 });
    expect(result.notes).toBe('Folded wool blankets and sweaters');

    // Also verify s3Key mode reads from S3 bucket and passes detected format to Bedrock
    const s3Send = vi.fn().mockResolvedValue({
      ContentType: 'image/png',
      Body: {
        transformToByteArray: async () => Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d]),
      },
    });
    const s3Classifier = new BedrockClassifier({
      modelId: 'amazon.nova-lite-v1:0',
      bucket: 'blanketrun-intake-test',
      bedrockClient: { send: bedrockSend },
      s3Client: { send: s3Send },
    });
    const s3Res = await s3Classifier.analyze({ s3Key: 'intake/meera/photo.png' });
    expect(s3Send).toHaveBeenCalledTimes(1);
    expect(s3Res.suggestions).toHaveLength(2);
  });

  it('(2.2–2.8) AWS Lambda & Cognito readiness: ensureTables skips CreateTable, Cognito JWT claims & demo reset preserve Cognito users, public Impact/Locations work unauthenticated', async () => {
    await setupCleanFixtureWorld(1);

    // 1. ensureTables() must NOT call CreateTableCommand when tables are already ACTIVE
    //    (Lambda DynamoDBCrudPolicy does not grant dynamodb:CreateTable)
    const { raw } = getDynamoClients();
    const rawSendSpy = vi.spyOn(raw, 'send');
    try {
      await ensureTables();
      const createCalls = rawSendSpy.mock.calls.filter(
        ([cmd]) => cmd instanceof CreateTableCommand,
      );
      expect(createCalls).toHaveLength(0);
    } finally {
      rawSendSpy.mockRestore();
    }

    // 2. Test AUTH_MODE=cognito JWT claims, public endpoints, and Cognito-safe demo reset
    const prevAuthMode = process.env.AUTH_MODE;
    process.env.AUTH_MODE = 'cognito';
    try {
      const cognitoCoordSub = 'cognito-uuid-sunita-sub';
      const cognitoAdminSub = 'cognito-uuid-root-sub';

      await putUser({
        userId: cognitoCoordSub,
        name: 'Sunita Cognito',
        role: 'SHELTER_COORD',
        locationIds: ['sh-asha'],
        createdAt: new Date().toISOString(),
      });
      await putUser({
        userId: cognitoAdminSub,
        name: 'Root Cognito',
        role: 'ADMIN',
        locationIds: [],
        createdAt: new Date().toISOString(),
      });

      // Public GET /impact and GET /locations succeed in cognito mode with zero JWT claims
      const pubImpact = await handler({
        version: '2.0',
        routeKey: 'GET /impact',
        rawPath: '/impact',
        rawQueryString: '',
        headers: {},
        requestContext: { http: { method: 'GET', path: '/impact' } } as any,
        isBase64Encoded: false,
      });
      expect(pubImpact.statusCode).toBe(200);

      const pubLocs = await handler({
        version: '2.0',
        routeKey: 'GET /locations',
        rawPath: '/locations',
        rawQueryString: '',
        headers: {},
        requestContext: { http: { method: 'GET', path: '/locations' } } as any,
        isBase64Encoded: false,
      });
      expect(pubLocs.statusCode).toBe(200);
      expect((JSON.parse(pubLocs.body!) as Location[]).length).toBeGreaterThan(0);

      // Protected GET /me without JWT claims returns 401 in cognito mode
      const unauthMe = await handler({
        version: '2.0',
        routeKey: 'GET /me',
        rawPath: '/me',
        rawQueryString: '',
        headers: {},
        requestContext: { http: { method: 'GET', path: '/me' } } as any,
        isBase64Encoded: false,
      });
      expect(unauthMe.statusCode).toBe(401);

      // Protected GET /me with Cognito JWT claims resolves group precedence & locationIds
      const coordMe = await handler({
        version: '2.0',
        routeKey: 'GET /me',
        rawPath: '/me',
        rawQueryString: '',
        headers: {},
        requestContext: {
          http: { method: 'GET', path: '/me' },
          authorizer: {
            jwt: {
              claims: {
                sub: cognitoCoordSub,
                name: 'Sunita Cognito',
                'cognito:groups': '[SHELTER_COORD VOLUNTEER]',
              },
            },
          },
        } as any,
        isBase64Encoded: false,
      });
      expect(coordMe.statusCode).toBe(200);
      const coordUser = JSON.parse(coordMe.body!) as User;
      expect(coordUser.role).toBe('SHELTER_COORD');
      expect(coordUser.locationIds).toEqual(['sh-asha']);

      // POST /admin/reset-demo by Cognito ADMIN resets demo data WITHOUT wiping Cognito user sub rows!
      const resetRes = await handler({
        version: '2.0',
        routeKey: 'POST /admin/reset-demo',
        rawPath: '/admin/reset-demo',
        rawQueryString: '',
        headers: {},
        requestContext: {
          http: { method: 'POST', path: '/admin/reset-demo' },
          authorizer: {
            jwt: {
              claims: {
                sub: cognitoAdminSub,
                name: 'Root Cognito',
                'cognito:groups': '[ADMIN]',
              },
            },
          },
        } as any,
        isBase64Encoded: false,
      });
      expect(resetRes.statusCode).toBe(200);

      const preservedCoord = await getUserById(cognitoCoordSub);
      expect(preservedCoord).toBeDefined();
      expect(preservedCoord?.locationIds).toEqual(['sh-asha']);
    } finally {
      if (prevAuthMode === undefined) {
        delete process.env.AUTH_MODE;
      } else {
        process.env.AUTH_MODE = prevAuthMode;
      }
    }
  });
});
