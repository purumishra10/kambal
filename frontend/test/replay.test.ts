import { expect,it } from 'vitest';
import { type Activity, type Bundle } from '@blanket-run/shared';
import { replayEvents, replayFrame } from '../src/lib/replay';

it('reconstructs reroutes, counts delivered items once and applies corrections only at the receipt event',()=>{
  const event=(type:string,sk:string,meta={})=>({type,sk,entityId:'b',createdAt:sk,meta} as Activity);
  const events=replayEvents([
    event('DISCREPANCY','5',{receivedQty:9}),event('BUNDLE_DELIVERED','4',{shelterId:'B'}),
    event('BUNDLE_ASSIGNED','3',{shelterId:'B'}),event('BUNDLE_REROUTE_NEEDED','2'),
    event('BUNDLE_ASSIGNED','1',{shelterId:'A'}),{...event('BUNDLE_DELIVERED','6'),city:'Hyderabad'},
  ],'Delhi');
  const bundles=[{bundleId:'b',qty:10,receivedQty:9,collectionPointId:'cp'} as Bundle];
  const at=(n:number)=>replayFrame(events.slice(0,n),bundles,'Delhi');
  expect(events.length).toBe(5);
  expect(at(1).items).toBe(0);
  expect(at(2).lines[0]?.diverted).toBe(true);
  expect(at(4).items).toBe(10);
  expect(at(5).items).toBe(9);
  expect([...at(5).lit]).toEqual(['B']);
});
