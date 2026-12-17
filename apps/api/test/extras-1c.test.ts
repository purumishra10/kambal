import type {
  BundleMatch,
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
});
