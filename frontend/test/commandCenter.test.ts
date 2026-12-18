import { describe, expect, it } from 'vitest';
import type { Bundle, InventorySummaryItem, Location, ShelterRequest, SurgeInfo } from '@blanket-run/shared';
import { sampleField, surfaceColor, visibleShortages } from '../src/lib/mapSurface';
import {
  allNeeds, briefing, canViewCommandCenter, dispatchSummary, mapStock, rankNeeds, supplyLedger, temperature,
  criticalQueue, depletion, forecastFrames,
} from '../src/lib/commandCenter';

const asha: ShelterRequest = {
  requestId: 'a1', shelterId: 'asha', category: 'BLANKET', status: 'OPEN',
  qtyRequested: 20, qtyOpen: 9, qtyDelivered: 7, qtyReserved: 4, urgency: 'HIGH',
  createdAt: '2026-12-18T10:00:00Z', updatedAt: '2026-12-18T10:00:00Z',
};
const stock = (id: string, qty: number): InventorySummaryItem => ({
  collectionPointId: id, locationName: id, totalAvailableQty: qty + 100, totalAvailableBundles: 2,
  byCategory: { BLANKET: { qty, bundleCount: 1 }, SOCKS: { qty: 100, bundleCount: 1 } },
});
const moving: Bundle = {
  bundleId: 'b', collectionPointId: 'hub', status: 'IN_TRANSIT', claimedBy: 'priya',
  category: 'BLANKET', qty: 4, createdBy: 'root', createdAt: asha.createdAt,
  updatedAt: asha.updatedAt, rerouteNeeded: false, requestId: 'a1',
};
const cold: SurgeInfo = {
  locationId: 'asha', name: 'Asha', level: 'COLD_NIGHT', source: 'override',
  fetchedAt: asha.createdAt, forecastMinC: 10, overrideMinC: 0,
};

describe('command center', () => {
  it('shades only visible shelters with positive outstanding needs on Home and Live Map', () => {
    const shelter: Location = { locationId: 'asha', type: 'SHELTER', name: 'Asha', area: 'Delhi',
      lat: 28, lng: 77, openHours: 'All day', contactName: 'Team', contactPhone: '123' };
    const requests = new Map<string, ShelterRequest[]>([
      ['asha', [asha, { ...asha, qtyOpen: 6 }, { ...asha, qtyOpen: -3 }, { ...asha, status: 'CANCELLED' }]],
      ['other', [{ ...asha, shelterId: 'other' }]],
      ['covered', [{ ...asha, qtyOpen: 0, shelterId: 'covered' }]],
    ]);
    expect([...visibleShortages([shelter, { ...shelter, locationId: 'covered' }], requests)])
      .toEqual([['asha', 15]]);
    expect(visibleShortages([{ ...shelter, type: 'COLLECTION_POINT' }], requests).size).toBe(0);
  });
  it('uses active assignments and reservation state to isolate uncovered high urgency requests', () => {
    const rows = rankNeeds([asha, { ...asha, requestId:'b', qtyReserved:0 },
      { ...asha, requestId:'c', urgency:'MEDIUM', qtyReserved:0 },
      { ...asha, requestId:'d', urgency:'MEDIUM', effectiveUrgency:'HIGH', qtyReserved:0 }],new Map());
    const dispatch = dispatchSummary([], [{ ...moving,requestId:'b' }, { ...moving,bundleId:'2',requestId:'d',rerouteNeeded:true }]);
    expect(criticalQueue(rows,dispatch.assigned).map(r=>r.requestId)).toEqual(['d']);
  });
  it('estimates remaining coverage from report age and refuses stale or absent history', () => {
    const report = { onHand: 6, issuedLast7Days: 28, reportedAt: asha.createdAt };
    const site: Location = { locationId:'a', name:'A', type:'SHELTER', lat:28,lng:77,
      area:'Delhi', openHours:'All day', contactName:'Team', contactPhone:'123',
      stockReports: { BLANKET: report, JACKET: { ...report,onHand:0,issuedLast7Days:0 },
        SOCKS: { ...report, issuedLast7Days:0 } } };
    const now = Date.parse(report.reportedAt);
    const results = depletion([site],now + 6*3600000);
    expect(results.map(r=>r.hours)).toEqual([0,30,Infinity]);
    expect(results.map(r=>r.atRisk)).toEqual([true,true,false]);
    expect(depletion([site],now + 86400000).every(r=>r.stale && !r.atRisk)).toBe(true);
    expect(depletion([{...site,stockReports:undefined}],now)).toHaveLength(0);
  });
  it('blends overlapping shortages, interpolates temperatures and leaves distant areas blank', () => {
    const samples = [{ x:0,y:0,value:0 }, { x:10,y:0,value:12 }];
    expect(sampleField(samples,5,0,20,'forecast')?.value).toBeCloseTo(6);
    expect(sampleField(samples,100,0,20,'forecast')).toBeUndefined();
    expect(sampleField([samples[1],samples[1]],10,0,20,'shortage')?.value).toBe(24);
    expect(surfaceColor(100,'shortage')).toEqual(surfaceColor(45,'shortage'));
    const frame = forecastFrames(new Map([['asha',{...cold,dailyLows:[
      {date:'2026-12-19',minC:0,level:'COLD_NIGHT',source:'override'},
    ]}]]));
    expect(frame[0].readings.get('asha')).toBe(0);
  });
  it('limits entry to coordinator and admin roles', () => {
    const roles = ['ADMIN','COLLECTION_ADMIN','SHELTER_COORD','VOLUNTEER',undefined] as const;
    expect(roles.map(canViewCommandCenter))
      .toEqual([true,true,true,false,false]);
  });
  it('clamps each row, keeps reserved separate from transit and compares like goods', () => {
    const rows = [asha, { ...asha, requestId: 'a2', qtyOpen: 0, qtyReserved: 0 },
      { ...asha, shelterId: 'other', qtyOpen: -3, qtyReserved: 0 }];
    const ledger = supplyLedger(rows, [stock('east', 2), stock('west', 4)], [moving]);
    expect(ledger[0]).toMatchObject({ open: 9, available: 6, gap: 3, reserved: 4, transit: 4 });
    expect(ledger[0].sources?.[0].locationName).toBe('west');
    const needs = rankNeeds(rows, new Map([['asha',cold]]));
    expect(needs).toHaveLength(1);
    expect(briefing(needs,ledger,new Map())).toBe('Asha still needs 9 blankets. Delhi is short 3 blankets.');
    rows[1].qtyOpen = 2;
    expect(rankNeeds(rows,new Map()).map(n => n.total)).toEqual([11]);
    expect(supplyLedger([{ ...asha, qtyOpen: 0 }])[0].reserved).toBe(4);
  });
  it('ranks effective urgency, weather, quantity, age and ID deterministically', () => {
    const watch = { ...cold, level: 'WATCH' as const, locationId: 'b' };
    const weather = new Map([['asha',cold],['b',watch]]);
    const rows: ShelterRequest[] = [
      { ...asha, shelterId: 'd' }, { ...asha, shelterId: 'c' },
      { ...asha, shelterId: 'b', qtyOpen: 1 }, { ...asha, shelterId: 'e', qtyOpen: 10 },
      { ...asha, shelterId: 'f', createdAt: '2026-12-17T10:00:00Z' },
      { ...asha, urgency: 'LOW', effectiveUrgency: 'HIGH' },
      { ...asha, requestId: '2', category: 'SOCKS', urgency: 'LOW' },
    ];
    expect(rankNeeds(rows,weather).map(n=>n.id)).toEqual(['asha','b','e','f','c','d']);
    expect(rankNeeds(rows,weather,{ ...allNeeds, urgent:true, cold:true })[0].rows).toHaveLength(1);
    expect(rankNeeds(rows,weather,{ category:'SOCKS', urgent:true, cold:true })).toHaveLength(0);
    expect(temperature(cold)).toBe(0);
  });
  it('projects stock without mutating cache and distinguishes unknown from zero', () => {
    const hub = stock('hub',4);
    expect(mapStock([hub],'BLANKET').get('hub')?.totalAvailableQty).toBe(4);
    expect(mapStock([hub],'JACKET').size).toBe(0);
    expect(hub.totalAvailableQty).toBe(104);
    expect(supplyLedger([asha])[0].gap).toBeUndefined();
    expect(supplyLedger(undefined,[])[0].open).toBeUndefined();
    expect(supplyLedger([],[],[])[0].gap).toBe(0);
    expect(rankNeeds([],new Map())).toEqual([]);
  });
  it('deduplicates transitions and separates reroutes, unassigned claims and volunteers', () => {
    const claim: Bundle = { ...moving, status: 'CLAIMED', requestId: undefined };
    const result = dispatchSummary([claim, { ...claim, bundleId:'y' },
      { ...claim, bundleId:'z', rerouteNeeded:true }], [moving]);
    expect(result.volunteers).toBe(1);
    expect(result.moving).toEqual([moving]);
    expect(result.waiting.map(b=>b.bundleId)).toEqual(['y']);
    expect(result.reroutes.map(b=>b.bundleId)).toEqual(['z']);
  });
  it('retains citywide figures while drilling into one shelter category', () => {
    const rows: ShelterRequest[] = [asha, { ...asha, category: 'JACKET', requestId: 'a2' }];
    const city = rankNeeds(rows,new Map());
    const ledger = supplyLedger(rows,[]);
    const focused = rankNeeds(rows,new Map(),{ ...allNeeds, category: 'JACKET' });
    expect(focused[0].total).toBe(9);
    expect(city[0].total).toBe(18);
    expect(briefing(city,ledger,new Map())).toContain('Delhi is short 9 blankets.');
    expect(briefing(city,supplyLedger(rows),new Map())).not.toContain('Delhi is short');
  });
});
