import { beforeEach, describe, expect, it } from 'vitest';
import { type Bundle, type Location, type ShelterRequest, type BundleMatch } from '@blanket-run/shared';
import { runSeed } from '../scripts/seed.js';
import { loadDemoFixtures } from '../src/lib/demo-fixtures.js';
import { getRequestById, writeActivity } from '../src/lib/repos.js';
import { apiCall } from './helpers/fixtures.js';

const get = async (path: string, city?: string, extra = {}) => {
  const result = await apiCall({ method: 'GET', userId: 'priya', path, query: { city, ...extra } });
  expect(result.status).toBe(200);
  return result.data;
};

describe('Kambal city boundaries', () => {
  beforeEach(async () => {
    await loadDemoFixtures({ wipeFirst: true });
  });

  it('scopes reads and paginates activity past a busy city', async () => {
    const hyd: Location[] = await get('/locations', 'Hyderabad');
    expect(hyd).toHaveLength(7);
    const ids = hyd.map(l => l.locationId);
    expect((await get('/locations', 'Delhi')).some((l: Location) => ids.includes(l.locationId))).toBe(false);
    expect((await get('/inventory-summary','Hyderabad')).map((r: Bundle) => r.collectionPointId).sort())
      .toEqual(['cp-abids', 'cp-begumpet', 'cp-mehdipatnam']);
    const weather = await get('/surge','Hyderabad');
    expect(weather).toHaveLength(4);
    expect(weather.every((r: Location) => ids.includes(r.locationId))).toBe(true);
    expect((await apiCall({method: 'GET', path: '/locations', userId: 'root', query: {city:'Unknown'}})).status).toBe(400);
    await Promise.all(Array.from({length: 52}, () => writeActivity({
      city:'Delhi', type:'TEST', actorName:'QA', actorId:'qa', summary:'Delhi only',
    })));
    expect((await get('/activity','Hyderabad',{limit:'1'}))[0].summary).toContain('Hyderabad');
    await expect(runSeed(undefined,true)).rejects.toThrow('already has locations');
  });

  it('derives new stock and request cities from the authorized location', async () => {
    const body = { collectionPointId:'cp-begumpet', city:'Delhi', qty:3, category:'JACKET' };
    const create = (userId:string) => apiCall({method:'POST', userId, path:'/bundles',body});
    expect((await create('meera')).status).toBe(403);
    const created = await create('hyd-ananya');
    expect(created.data.city).toBe('Hyderabad');
    const request = await apiCall({
      method:'POST', userId:'hyd-kiran', path:'/requests',
      body:{shelterId:'sh-sneha',city:'Delhi',category:'JACKET',qtyRequested:4,urgency:'HIGH'},
    });
    expect(request.data.city).toBe('Hyderabad');
    for (const city of ['Hyderabad','Delhi']) {
      const expected = city === 'Hyderabad';
      expect((await get('/bundles',city)).some((b:Bundle) => b.bundleId === created.data.bundleId)).toBe(expected);
      expect((await get('/requests',city)).some((r:ShelterRequest) => r.requestId === request.data.requestId)).toBe(expected);
    }
  });

  it('rejects forged assignments, reroutes in the origin city and keeps personal trips visible', async () => {
    const bundles: Bundle[] = await get('/bundles','Hyderabad',{status:'AVAILABLE'});
    const chosen = bundles.find(b => b.category === 'BLANKET' && b.qty === 10)!;
    const path = '/bundles/' + chosen.bundleId;
    const post = (action: string, body?: unknown, userId = 'priya') =>
      apiCall({method:'POST',path:path + '/' + action,body,userId});
    const foreign: ShelterRequest = (await get('/requests','Delhi')).find((r: ShelterRequest) => r.category === 'BLANKET');
    expect((await post('claim')).status).toBe(200);
    const matches: BundleMatch[] = await get(path + '/matches','Delhi');
    expect(matches.map(m => m.shelterId).sort()).toEqual(['sh-aasra','sh-sahara-hyd','sh-sneha']);
    expect((await post('assign',{requestId:foreign.requestId})).status).toBe(409);
    expect((await getRequestById(foreign.requestId,true))?.qtyReserved).toBe(0);
    const first = matches.find(m => m.shelterId === 'sh-sahara-hyd')!;
    expect((await post('assign',{requestId:first.requestId})).status).toBe(200);
    expect((await post('pickup')).status).toBe(200);
    const cancel = (userId: string) => apiCall({method:'PATCH',userId,path:'/requests/'+first.requestId,body:{status:'CANCELLED'}});
    expect((await cancel('sunita')).status).toBe(403);
    expect((await cancel('hyd-fatima')).status).toBe(200);
    expect((await get('/bundles', undefined, {mine:'true'}))[0].rerouteNeeded).toBe(true);
    expect((await get('/notifications')).some((n: Bundle) => n.bundleId === chosen.bundleId)).toBe(true);
    expect((await post('deliver')).status).toBe(409);
    const replacement = (await get(path + '/matches')).find((m: BundleMatch) => m.shelterId === 'sh-sneha');
    expect((await post('assign',{requestId:replacement.requestId})).status).toBe(200);
    expect((await post('deliver')).status).toBe(200);
    expect((await post('confirm-receipt',{receivedQty:9},'hyd-kiran')).status).toBe(200);
    expect((await get('/impact','Hyderabad')).totalItemsDelivered).toBe(9);
    expect((await get('/impact','Delhi')).totalItemsDelivered).toBe(0);
    expect((await get('/activity','Delhi')).some((a: {entityId: string}) => a.entityId === chosen.bundleId)).toBe(false);
  });
});
