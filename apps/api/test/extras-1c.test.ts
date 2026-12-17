import type {
  Activity,
  Bundle,
  BundleMatch,
  IntakeAnalysisResult,
  Notification,
  ShelterRequest,
  SurgeInfo,
} from '@blanket-run/shared';
import { describe, expect, it } from 'vitest';
import { handler as weatherHandler } from '../src/handlers/weather.js';
import { apiCall, setupCleanFixtureWorld } from './helpers/fixtures.js';

describe('Phase 1C extras', () => {
  it('(1C.1) Cold-Night Surge Mode escalates effective urgency at read time, boosts matching, and sends COLD_NIGHT_ALERT', async () => {
    const world = await setupCleanFixtureWorld(2);
    const [vol] = world.volunteers;

    // Run weather job with FixtureWeatherClient
    const weatherRun = await weatherHandler();
    expect(weatherRun.updated).toBe(2);

    // Shelter A has LOW urgency blanket need; Shelter B has MEDIUM urgency blanket need
    const reqA = await world.createRequest({
      shelterId: world.shelterA.locationId,
      category: 'BLANKET',
      qtyRequested: 20,
      urgency: 'LOW',
    });
    const reqB = await world.createRequest({
      shelterId: world.shelterB.locationId,
      category: 'BLANKET',
      qtyRequested: 20,
      urgency: 'MEDIUM',
    });

    const bundle = await world.createBundle({ category: 'BLANKET', qty: 10 });

    // Force COLD_NIGHT override (4C) on Shelter A
    const overrideRes = await apiCall<SurgeInfo>({
      method: 'POST',
      path: '/admin/surge/override',
      userId: world.admin.userId,
      body: { locationId: world.shelterA.locationId, minC: 4 },
    });
    expect(overrideRes.status).toBe(200);
    expect(overrideRes.data.level).toBe('COLD_NIGHT');
    expect(overrideRes.data.forecastMinC).toBe(4);

    // GET /surge reflects COLD_NIGHT at 4C
    const surgeRes = await apiCall<SurgeInfo[]>({
      method: 'GET',
      path: '/surge',
    });
    expect(surgeRes.status).toBe(200);
    const ashaSurge = surgeRes.data.find((s) => s.locationId === world.shelterA.locationId)!;
    expect(ashaSurge.level).toBe('COLD_NIGHT');
    expect(ashaSurge.forecastMinC).toBe(4);

    // Volunteer receives COLD_NIGHT_ALERT notification
    const notifs = await apiCall<Notification[]>({
      method: 'GET',
      path: '/notifications',
      userId: vol!.userId,
    });
    expect(notifs.data.some((n) => n.type === 'COLD_NIGHT_ALERT')).toBe(true);

    // GET /requests computes effectiveUrgency = HIGH without mutating stored urgency = LOW
    const reqsRes = await apiCall<ShelterRequest[]>({
      method: 'GET',
      path: '/requests',
      userId: vol!.userId,
      query: { status: 'OPEN' },
    });
    const listedA = reqsRes.data.find((r) => r.requestId === reqA.requestId)!;
    expect(listedA.urgency).toBe('LOW');
    expect(listedA.effectiveUrgency).toBe('HIGH');
    expect(listedA.surgeLevel).toBe('COLD_NIGHT');
    // Surge shelter appears first
    expect(reqsRes.data[0]!.requestId).toBe(reqA.requestId);

    // Matching ranks Shelter A (effective HIGH) above Shelter B (MEDIUM)
    const matches = await apiCall<BundleMatch[]>({
      method: 'GET',
      path: `/bundles/${bundle.bundleId}/matches`,
      userId: vol!.userId,
    });
    expect(matches.data[0]!.requestId).toBe(reqA.requestId);
    expect(matches.data[0]!.effectiveUrgency).toBe('HIGH');
    expect(matches.data[1]!.requestId).toBe(reqB.requestId);

    await world.assertInvariantsClean();
  });

  it('(1C.2) Snap and Sort Intake validates base64 PNG/JPEG images and returns MockClassifier suggestions without auto-saving', async () => {
    const world = await setupCleanFixtureWorld(1);
    const [vol] = world.volunteers;
    const samplePng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    // Volunteer cannot call /intake/analyze
    const forbiddenRes = await apiCall({
      method: 'POST',
      path: '/intake/analyze',
      userId: vol!.userId,
      body: { imageBase64: samplePng },
    });
    expect(forbiddenRes.status).toBe(403);

    // Collection admin gets deterministic suggestions
    const okRes = await apiCall<IntakeAnalysisResult>({
      method: 'POST',
      path: '/intake/analyze',
      userId: world.cpAdmin.userId,
      body: { imageBase64: samplePng },
    });
    expect(okRes.status).toBe(200);
    expect(okRes.data.suggestions.length).toBeGreaterThanOrEqual(3);
    expect(okRes.data.notes).toBeTruthy();

    await world.assertInvariantsClean();
  });

  it('(1C.3) Delivery Handshake confirms receipt, adjusts request stock on discrepancy, logs DISCREPANCY, and notifies volunteer', async () => {
    const world = await setupCleanFixtureWorld(2);
    const [vol] = world.volunteers;

    const req = await world.createRequest({
      shelterId: world.shelterA.locationId,
      category: 'BLANKET',
      qtyRequested: 10,
      urgency: 'HIGH',
    });
    const bundle = await world.createBundle({ category: 'BLANKET', qty: 10 });

    await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/claim`,
      userId: vol!.userId,
    });
    await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/assign`,
      userId: vol!.userId,
      body: { requestId: req.requestId },
    });
    await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/pickup`,
      userId: vol!.userId,
    });
    await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/deliver`,
      userId: vol!.userId,
    });

    // Wrong shelter coordinator cannot confirm receipt
    const wrongCoord = await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/confirm-receipt`,
      userId: world.coordB.userId,
      body: { receivedQty: 10 },
    });
    expect(wrongCoord.status).toBe(403);

    // Shelter A coordinator confirms 8 received instead of 10 -> discrepancy of -2!
    const confirmRes = await apiCall<Bundle>({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/confirm-receipt`,
      userId: world.coordA.userId,
      body: { receivedQty: 8 },
    });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.data.receivedQty).toBe(8);

    // Duplicate confirm is rejected
    const dupConfirm = await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/confirm-receipt`,
      userId: world.coordA.userId,
      body: { receivedQty: 8 },
    });
    expect(dupConfirm.status).toBe(409);

    // Request qtyDelivered adjusted from 10 -> 8, qtyOpen from 0 -> 2, and reopened from FULFILLED -> OPEN!
    const reqList = await apiCall<ShelterRequest[]>({
      method: 'GET',
      path: '/requests',
      userId: vol!.userId,
      query: { shelterId: world.shelterA.locationId },
    });
    const updatedReq = reqList.data.find((r) => r.requestId === req.requestId)!;
    expect(updatedReq.qtyDelivered).toBe(8);
    expect(updatedReq.qtyOpen).toBe(2);
    expect(updatedReq.status).toBe('OPEN');

    // DISCREPANCY activity row written
    const activityRes = await apiCall<Activity[]>({
      method: 'GET',
      path: '/activity',
      userId: world.admin.userId,
    });
    expect(activityRes.data.some((a) => a.type === 'DISCREPANCY')).toBe(true);

    // Volunteer received DELIVERY_RECEIVED notification
    const notifs = await apiCall<Notification[]>({
      method: 'GET',
      path: '/notifications',
      userId: vol!.userId,
    });
    expect(notifs.data.some((n) => n.type === 'DELIVERY_RECEIVED')).toBe(true);

    // Invariants I2-I4 remain 100% clean after discrepancy adjustment!
    await world.assertInvariantsClean();
  });
});
