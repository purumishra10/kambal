import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { choices, normalFleet, planDispatch, type Bundle, type ShelterRequest } from '@blanket-run/shared';
import { apiCall } from './helpers/fixtures.js';
import { loadDemoFixtures } from '../src/lib/demo-fixtures.js';
import { getBundleById, listLocations, queryBundlesByStatus, queryRequestsByStatus } from '../src/lib/repos.js';
import { enrichRequestsWithSurge } from '../src/lib/operations.js';

const post=(path:string,userId:string,body:unknown={})=>apiCall({method:'POST',userId,path,body});
async function load() {
  const [locations,bundles,requests]=await Promise.all([
    listLocations(),queryBundlesByStatus('AVAILABLE'),queryRequestsByStatus('OPEN'),
  ]);
  return {locations,bundles,requests:await enrichRequestsWithSurge(requests),city:'Hyderabad' as const};
}

describe('Winter relief tools',()=>{
  beforeEach(async()=>{await loadDemoFixtures({wipeFirst:true});});
  it('limits whole trips, isolates cities and simulates without changing stock or reservations',async()=>{
    const data=await load();
    const before=JSON.stringify(data);
    const live=planDispatch(data,{volunteers:2,capacity:10});
    const cold=planDispatch(data,normalFleet,{temperature:4,increase:50,hours:48});
    expect(cold.needs.every(r=>r.effectiveUrgency==='HIGH'&&r.city==='Hyderabad')).toBe(true);
    expect(cold.ledger[0]!.demand).toBe(live.ledger[0]!.demand*2);
    expect(live.best.routes).toHaveLength(2);
    expect(live.best.routes.every(r=>r.bundle.qty<=10&&r.hub.city===r.shelter.city)).toBe(true);
    expect(new Set(choices(cold.best).map(r=>r.bundleId)).size).toBe(cold.best.routes.length);
    expect(cold.best.covered).toBeGreaterThanOrEqual(cold.baseline.covered);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('checks staff rights, sends invites and rejects stale approvals without claiming',async()=>{
    const data=await load();
    const routes=choices(planDispatch(data,normalFleet).best);
    const body={...normalFleet,city:data.city,routes};
    const path='/dispatch/approve';
    expect((await post(path,'priya',body)).status).toBe(403);
    expect((await post(path,'root',{...body,city:'Delhi'})).status).toBe(409);
    expect((await post(path,'root',{...body,scenario:true})).status).toBe(400);
    expect((await post(path,'root',body)).data.invited).toBe(true);
    const inbox=await apiCall({method:'GET',path:'/notifications',userId:'priya'});
    expect(inbox.data.some((n:{type:string})=>n.type==='DISPATCH_INVITE')).toBe(true);
    expect((await post('/bundles/'+routes[0]!.bundleId+'/claim','priya')).status).toBe(200);
    expect((await post(path,'root',body)).status).toBe(409);
  });
  it('scopes assistant replies by city, topic and role',async()=>{
    const ask=(question:string,userId='priya')=>post('/saathi',userId,{city:'Hyderabad',question});
    const inventory=await ask('Available blankets');
    expect(inventory.data.text).toContain('30 available');
    expect(inventory.data.text).not.toContain('Jackets');
    expect((await ask('dispatch plan')).data.links[0].to).toBe('/pickups');
    expect((await ask('dispatch plan','root')).data.links[0].to).toContain('command-center');
    expect((await ask('What if it drops to 4°C?')).data.text).toContain('Scenario at 4°C');
    expect((await post('/saathi','root',{city:'Invalid',question:'help'})).status).toBe(400);
  });
  it('constrains optional model output to read tools, labels advice and falls back locally',async()=>{
    vi.stubEnv('SAATHI_MODE','bedrock');
    vi.stubEnv('BEDROCK_MODEL_ID','test-model');
    const reply=(text:string)=>({output:{message:{role:'assistant',content:[{text}]}},$metadata:{}});
    // Mock the promise overload of send. The last SDK overload is callback-based.
    const client=BedrockRuntimeClient.prototype as {send:(command:unknown)=>Promise<unknown>};
    const model=vi.spyOn(client,'send')
      .mockResolvedValueOnce(reply('inventory')).mockResolvedValueOnce(reply('Check the pickup board for blankets.'))
      .mockRejectedValueOnce(new Error('offline'));
    try {
      const ask=()=>post('/saathi','priya',{city:'Hyderabad',question:'Available blankets'});
      const first=await ask();
      expect(first.data.engine).toBe('bedrock');
      expect(first.data.advice).toContain('pickup board');
      const next=await ask();
      expect(next.data.engine).toBe('local');
      expect(next.data.text).toBe(first.data.text);
    } finally {model.mockRestore();vi.unstubAllEnvs();}
  });
  it('ties single-use handoffs to the authorized hub, claimant and destination and reconciles quantities',async()=>{
    const data=await load();
    const b=data.bundles.find((x:Bundle)=>x.collectionPointId==='cp-begumpet'&&x.qty===10)!;
    const req=data.requests.find((x:ShelterRequest)=>x.shelterId==='sh-sahara-hyd'&&x.category===b.category)!;
    const action=(op:string,body={},who='priya')=>post('/bundles/'+b.bundleId+'/'+op,who,body);
    const pass=async(stage:string,who:string)=>action('pass',{stage},who);
    await action('claim');await action('assign',{requestId:req.requestId});
    expect((await pass('pickup','meera')).status).toBe(403);
    const first=await pass('pickup','hyd-ananya');
    const fresh=await pass('pickup','hyd-ananya');
    expect(first.status).toBe(200);
    expect((await action('pickup',{code:first.data.code})).status).toBe(409);
    expect((await action('pickup',{code:fresh.data.code},'aarav')).status).toBe(403);
    const picked=await action('pickup',{code:fresh.data.code});
    expect(picked.data.pickupVerifiedAt).toBeTruthy();
    expect((await action('pickup',{code:fresh.data.code})).status).toBe(409);
    await action('deliver');
    expect((await pass('receipt','aarav')).status).toBe(403);
    const receipt=await pass('receipt','priya');
    const body={code:receipt.data.code,receivedQty:9};
    expect((await action('confirm-receipt',body,'hyd-kiran')).status).toBe(403);
    expect((await action('confirm-receipt',{...body,code:'wrong'},'hyd-fatima')).status).toBe(409);
    const confirm=()=>action('confirm-receipt',body,'hyd-fatima');
    const results=await Promise.all([confirm(),confirm()]);
    expect(results.map(r=>r.status).sort()).toEqual([200,409]);
    const final=await getBundleById(b.bundleId,true);
    expect(final?.receivedQty).toBe(9);
    expect(final?.receiptVerifiedAt).toBeTruthy();
    expect((await apiCall({method:'GET',path:'/impact',query:{city:'Hyderabad'},userId:'priya'})).data.totalItemsDelivered).toBe(9);
  });
});
