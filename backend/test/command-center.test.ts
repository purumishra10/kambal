import { describe, expect, it, vi } from 'vitest';
import { LocationSchema, type SurgeInfo } from '@blanket-run/shared';
import { apiCall, setupCleanFixtureWorld } from './helpers/fixtures.js';
import { OpenMeteoClient, refreshAllShelterWeather } from '../src/lib/weather.js';

describe('shelter reporting', () => {
  it('restricts writes, keeps independent counts, rejects stale edits and preserves the dispatch ledger', async () => {
    const world = await setupCleanFixtureWorld(1);
    const path = '/locations/' + world.shelterA.locationId;
    const body = { category: 'BLANKET', onHand: 5, issuedLast7Days: 35, previousReport: null };
    const submit = (userId: string, changes: Record<string,unknown> = {}) => apiCall({
      method: 'POST', userId, path: path + '/stock', body: { ...body,...changes },
    });
    for (const user of [world.coordB,world.volunteers[0]!,world.cpAdmin]) {
      expect((await submit(user.userId)).status).toBe(403);
    }
    expect((await submit(world.coordA.userId,{ onHand: -1 })).status).toBe(400);
    const result = await submit(world.coordA.userId);
    expect(result.status).toBe(200);
    const first = LocationSchema.parse(result.data).stockReports?.BLANKET;
    expect(first?.onHand).toBe(5);
    expect((await submit(world.admin.userId)).status).toBe(409);
    expect((await submit(world.admin.userId, { category: 'SOCKS' })).status).toBe(200);
    expect((await submit(world.coordA.userId, { previousReport: first!.reportedAt, onHand: 0 })).status).toBe(200);
    const saved = await apiCall({ method: 'GET', path, userId: world.admin.userId });
    expect(saved.data.stockReports).toMatchObject({ BLANKET: { onHand: 0 }, SOCKS: { onHand: 5 } });
    await world.assertInvariantsClean();
  });

  it('keeps future forecasts separate from today’s override', async () => {
    const world = await setupCleanFixtureWorld(1);
    const [current] = await refreshAllShelterWeather();
    expect(current!.dailyLows).toHaveLength(5);
    const changed = await apiCall<SurgeInfo>({ method: 'POST', path: '/admin/surge/override',
      userId: world.admin.userId, body: { locationId: current!.locationId, minC: 0 } });
    expect(changed.data.dailyLows?.[0]).toMatchObject({ minC: 0, source: 'override', level: 'COLD_NIGHT' });
    expect(changed.data.dailyLows?.slice(1)).toEqual(current!.dailyLows?.slice(1));
  });

  it('keeps dated live lows including zero and skips unavailable readings', async () => {
    const date = new Date(Date.now() + 19800000).toISOString().slice(0,10);
    const fetchWeather = vi.spyOn(globalThis,'fetch').mockResolvedValue(new Response(JSON.stringify({
      daily: { time: [date,'2099-01-02','2099-01-03'], temperature_2m_min: [0,null,12] },
    })));
    try {
      const result = await new OpenMeteoClient().fetchTonightMinC({ locationId: 'test', lat: 28, lng: 77 });
      expect(result.dailyLows).toEqual([{ date,minC: 0 },{ date:'2099-01-03',minC:12 }]);
      expect(String(fetchWeather.mock.calls[0]?.[0])).toContain('forecast_days=5');
    } finally { fetchWeather.mockRestore(); }
  });
});
