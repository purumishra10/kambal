import { z } from 'zod';
import { CitySchema, cityOf, type City } from './cities.js';
import { CATEGORIES, URGENCY_WEIGHTS } from './enums.js';
import type { Location, Bundle, ShelterRequest } from './entities.js';
import { haversineKm } from './geo.js';

export const FleetSchema = z.object({
  volunteers: z.number().int().min(1).max(30),
  capacity: z.number().int().min(1).max(200),
});
export const RouteChoiceSchema = z.object({
  bundleId: z.string().min(1), requestId: z.string().min(1),
  bundleVersion:z.string(),requestVersion:z.string(),open:z.number().int(),priority:z.number().int(),
});
export const ApprovalSchema = FleetSchema.extend({
  city: CitySchema, routes: z.array(RouteChoiceSchema).min(1).max(30),
}).strict();
export type Approval = z.infer<typeof ApprovalSchema>;
export type Scenario = { temperature:number; hours:number; increase:number };
export type Snapshot = { city:City; locations:Location[]; bundles:Bundle[]; requests:ShelterRequest[] };
export type Fleet = z.infer<typeof FleetSchema>;
export const normalFleet: Fleet = { volunteers:6, capacity:30 };

export function projectRequest(r:ShelterRequest, scenario:Scenario, threshold=8): ShelterRequest {
  const {temperature, hours, increase} = scenario;
  const level = temperature <= threshold ? 'COLD_NIGHT' : temperature <= threshold + 3 ? 'WATCH' : 'NONE';
  const effectiveUrgency = level === 'COLD_NIGHT' ? 'HIGH' : level === 'WATCH'
    ? (r.urgency === 'LOW' ? 'MEDIUM' : 'HIGH') : r.urgency;
  // One user-supplied daily growth assumption, prorated over the horizon.
  const extra = Math.ceil(r.qtyRequested * increase * hours / 2400);
  return {...r, qtyRequested:r.qtyRequested+extra, qtyOpen:r.qtyOpen+extra, effectiveUrgency, surgeLevel:level};
}

export function planDispatch(data:Snapshot, fleet:Fleet, scenario?:Scenario, threshold=8) {
  const {city} = data;
  const places = new Map(data.locations.filter(l=>cityOf(l)===city).map(l=>[l.locationId,l]));
  const stock = data.bundles.filter(b=>b.status==='AVAILABLE' && cityOf(b)===city &&
    places.get(b.collectionPointId)?.type==='COLLECTION_POINT').sort((a,b)=>a.bundleId.localeCompare(b.bundleId));
  const needs = data.requests.filter(r=>r.status==='OPEN' && cityOf(r)===city &&
    places.get(r.shelterId)?.type==='SHELTER').map(r=>scenario?projectRequest(r,scenario,threshold):r)
    .filter(r=>r.qtyOpen>0).sort((a,b)=>a.requestId.localeCompare(b.requestId));
  const ledger = CATEGORIES.map(category=>{
    const demand=needs.reduce((n,r)=>r.category===category?n+r.qtyOpen:n,0);
    const supply=stock.reduce((n,b)=>b.category===category?n+b.qty:n,0);
    return {category,demand,supply,gap:Math.max(0,demand-supply)};
  });
  const options = stock.filter(b=>b.qty<=fleet.capacity).flatMap(bundle=>{
    const hub=places.get(bundle.collectionPointId)!;
    return needs.filter(r=>r.category===bundle.category).map(request=>{
      const shelter=places.get(request.shelterId)!;
      const km=haversineKm(hub.lat,hub.lng,shelter.lat,shelter.lng);
      const report=shelter.stockReports?.[request.category];
      const low=!!report && Date.now()-Date.parse(report.reportedAt)<86400000 &&
        report.issuedLast7Days>0 && report.onHand*7<=2*report.issuedLast7Days;
      return {hub,shelter,bundle,request,km,low,priority:URGENCY_WEIGHTS[request.effectiveUrgency??request.urgency]};
    });
  });
  // Compare a nearest-pair pass with three greedy passes. Re-score after each
  // whole-bundle allocation so no item or unit of demand is counted twice.
  function allocate(mode:'distance'|'coverage'|'urgency'|'finish') {
    const remaining=new Map(needs.map(r=>[r.requestId,r.qtyOpen]));
    const used=new Set<string>(), served=new Set<string>();
    const routes: (typeof options[number] & {useful:number})[]=[];
    let km=0, useful=0, score=0;
    while(routes.length<fleet.volunteers) {
      let best:typeof routes[number]|undefined, highest=-Infinity, value=0;
      for(const o of options) {
        if(used.has(o.bundle.bundleId)) continue;
        const qty=Math.min(o.bundle.qty,remaining.get(o.request.requestId)!);
        if(!qty) continue;
        const benefit=qty*o.priority + (o.low?12:0) + (served.has(o.shelter.locationId)?0:6*o.priority)
          - (o.bundle.qty-qty)*0.8 - o.km*0.45;
        // A completion pass concentrates runs on one critical request at a time.
        const left=remaining.get(o.request.requestId)!;
        const completion=o.priority*1000 + (left<=qty?400:0) + 200*qty/left;
        const rank=mode==='distance'?-o.km:benefit+(mode==='urgency'?o.priority*60:mode==='finish'?completion:0);
        if(rank>highest) {best={...o,useful:qty};highest=rank;value=benefit;}
      }
      if(!best) break;
      const id=best.request.requestId;
      remaining.set(id,remaining.get(id)!-best.useful);
      used.add(best.bundle.bundleId);
      served.add(best.shelter.locationId);
      routes.push(best);
      useful+=best.useful;
      km+=best.km;
      score+=value;
    }
    const critical=needs.filter(r=>(r.effectiveUrgency??r.urgency)==='HIGH');
    return {routes,km,useful,score,remaining,critical:critical.length,
      covered:critical.filter(r=>remaining.get(r.requestId)===0).length,served:served.size};
  }
  const baseline=allocate('distance');
  const best=[allocate('urgency'),allocate('coverage'),allocate('finish'),baseline].sort((a,b)=>
    b.covered-a.covered || b.score-a.score || a.km-b.km)[0]!;
  return {ledger,needs,baseline,best};
}
export type DispatchPlan = ReturnType<typeof planDispatch>['best'];
export const choices=(plan:DispatchPlan)=>plan.routes.map(r=>({bundleId:r.bundle.bundleId,requestId:r.request.requestId,
  bundleVersion:r.bundle.updatedAt,requestVersion:r.request.updatedAt,open:r.request.qtyOpen,priority:r.priority}));

export const AnswerSchema=z.object({
  text:z.string(), advice:z.string().optional(), engine:z.enum(['local','bedrock']), links:z.array(z.object({label:z.string(),to:z.string()})),
});
export const PassSchema=z.object({code:z.string(), expiresAt:z.number()});
