import {
  ImpactSummarySchema,
  type ImpactSummary,
  type Notification,
} from '@blanket-run/shared';
import { describe, expect, it, vi } from 'vitest';
import { loadSeedFile } from '../scripts/seed.js';
import { BedrockClassifier } from '../src/lib/classifier.js';
import { SnsNotifier } from '../src/lib/notifier.js';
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
  });
});
