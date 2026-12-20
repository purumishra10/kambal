import { cityOf, type Activity, type Bundle, type City } from '@blanket-run/shared';
import type { Line } from '../components/map/ReliefMap';

export function replayEvents(events:Activity[],city:City) {
  return events.filter(a=>cityOf(a)===city&&a.entityId&&a.createdAt&&
    ['BUNDLE_CREATED','BUNDLE_CLAIMED','BUNDLE_ASSIGNED','BUNDLE_PICKED_UP','BUNDLE_REROUTE_NEEDED',
      'BUNDLE_RELEASED','CLAIM_EXPIRED','BUNDLE_DELIVERED','DISCREPANCY','DELIVERY_CONFIRMED'].includes(a.type))
    .sort((a,b)=>a.sk.localeCompare(b.sk));
}

export function replayFrame(events:Activity[],bundles:Bundle[],city:City) {
  const lookup=new Map(bundles.filter(b=>cityOf(b)===city).map(b=>[b.bundleId,b]));
  const active=new Map<string,Line>(), lit=new Set<string>(), drops=new Map<string,number>();
  const diverted:Line[]=[];
  let reroutes=0;
  for(const e of events) {
    const id=e.entityId!, b=lookup.get(id);
    if(!b||cityOf(e)!==city)continue;
    const destination=e.meta?.shelterId;
    if(e.type==='BUNDLE_ASSIGNED'||e.type==='BUNDLE_DELIVERED'){
      if(typeof destination==='string')active.set(id,{from:b.collectionPointId,to:destination});
    }
    if(e.type==='BUNDLE_REROUTE_NEEDED'){
      const old=active.get(id);
      if(old)diverted.push({...old,diverted:true});
      active.delete(id);reroutes++;
    }
    if(['BUNDLE_RELEASED','CLAIM_EXPIRED','BUNDLE_CLAIMED'].includes(e.type))active.delete(id);
    if(e.type==='BUNDLE_DELIVERED'){
      drops.set(id,b.qty);
      const shelter=active.get(id)?.to??b.targetShelterId;
      if(shelter)lit.add(shelter);
    }
    if(e.type==='DISCREPANCY'&&drops.has(id)&&typeof e.meta?.receivedQty==='number')drops.set(id,e.meta.receivedQty);
  }
  const lines=[...diverted,...Array.from(active,([id,line])=>({...line,highlight:drops.has(id)||id===events.at(-1)?.entityId}))];
  const current=events.at(-1);
  const moving=current?.type==='BUNDLE_PICKED_UP'?active.get(current.entityId!):undefined;
  const focus=current?.entityId?lookup.get(current.entityId)?.collectionPointId:undefined;
  const pickup=['BUNDLE_CLAIMED','BUNDLE_CREATED','BUNDLE_PICKED_UP'].includes(current?.type??'')?focus:undefined;
  return {lines,lit,reroutes,moving,pickup,trips:drops.size,items:Array.from(drops.values()).reduce((a,b)=>a+b,0)};
}
