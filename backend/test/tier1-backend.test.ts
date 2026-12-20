import {
  BundleMatchSchema,
  DemoTraceFileSchema,
  type BundleMatch,
} from '@blanket-run/shared';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { replayDemoTrace } from '../scripts/replay-trace.js';
import { getLocationById, putLocation } from '../src/lib/repos.js';
import { apiCall, setupCleanFixtureWorld } from './helpers/fixtures.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

describe('Tier 1 backend — hold-on-stale matching & deterministic trace replay', () => {
  it('flags stale shelter stock with holdStale=true and ranks verified fresh shelters ahead', async () => {
    const world = await setupCleanFixtureWorld(1);

    await world.createRequest({
      shelterId: world.shelterA.locationId,
      category: 'BLANKET',
      qtyRequested: 25,
      urgency: 'HIGH',
    });
    await world.createRequest({
      shelterId: world.shelterB.locationId,
      category: 'BLANKET',
      qtyRequested: 25,
      urgency: 'HIGH',
    });

    // Inject a 30-hour-old (expired) physical stock report onto Shelter A
    const shelterARecord = await getLocationById(world.shelterA.locationId);
    const staleIso = new Date(Date.now() - 30 * 3_600_000).toISOString();
    await putLocation({
      ...shelterARecord!,
      stockReports: {
        BLANKET: {
          onHand: 4,
          issuedLast7Days: 20,
          reportedAt: staleIso,
        },
      },
    });

    const bundle = await world.createBundle({ category: 'BLANKET', qty: 10 });
    const matchesRes = await apiCall<BundleMatch[]>({
      method: 'GET',
      path: `/bundles/${bundle.bundleId}/matches`,
      userId: world.volunteers[0]!.userId,
    });
    expect(matchesRes.status).toBe(200);
    const matches = z.array(BundleMatchSchema).parse(matchesRes.data);
    expect(matches).toHaveLength(2);

    // Verified fresh Shelter B must rank ahead of held Shelter A
    expect(matches[0]!.shelterId).toBe(world.shelterB.locationId);
    expect(matches[0]!.holdStale).toBe(false);

    expect(matches[1]!.shelterId).toBe(world.shelterA.locationId);
    expect(matches[1]!.holdStale).toBe(true);
    expect(matches[1]!.holdReasons?.some((r) => r.includes('24h limit'))).toBe(true);

    await world.assertInvariantsClean();
  });

  it('deterministically replays both Delhi and Hyderabad trace JSON files into fresh seeds with clean invariants', async () => {
    const delhiJson = JSON.parse(
      readFileSync(resolve(__dirname, '../../data/traces/delhi-crisis-night.json'), 'utf8'),
    );
    const hydJson = JSON.parse(
      readFileSync(resolve(__dirname, '../../data/traces/hyderabad-reroute-night.json'), 'utf8'),
    );

    const delhiTrace = DemoTraceFileSchema.parse(delhiJson);
    const delhiResult = await replayDemoTrace(delhiTrace, { resetFirst: true, honorDelays: false });
    expect(delhiResult.stepsExecuted).toBe(delhiTrace.steps.length);
    expect(delhiResult.invariantsOk).toBe(true);

    // Verify Delhi Impact Wall reflects the confirmed 10 blankets (from 12 packed)
    const delhiImpact = await apiCall<{ totalItemsDelivered: number; confirmedRatio: number }>({
      method: 'GET',
      path: '/impact',
      query: { city: 'Delhi' },
      userId: 'priya',
    });
    expect(delhiImpact.status).toBe(200);
    expect(delhiImpact.data.totalItemsDelivered).toBe(10);
    expect(delhiImpact.data.confirmedRatio).toBe(1);

    const hydTrace = DemoTraceFileSchema.parse(hydJson);
    const hydResult = await replayDemoTrace(hydTrace, { resetFirst: true, honorDelays: false });
    expect(hydResult.stepsExecuted).toBe(hydTrace.steps.length);
    expect(hydResult.invariantsOk).toBe(true);

    const hydImpact = await apiCall<{ totalItemsDelivered: number; confirmedRatio: number }>({
      method: 'GET',
      path: '/impact',
      query: { city: 'Hyderabad' },
      userId: 'priya',
    });
    expect(hydImpact.status).toBe(200);
    expect(hydImpact.data.totalItemsDelivered).toBe(10);
    expect(hydImpact.data.confirmedRatio).toBe(1);
  });
});
