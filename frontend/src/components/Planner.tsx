import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CATEGORY_LABELS, choices, formatCategoryQty, normalFleet, planDispatch, type Scenario, type Approval } from '@blanket-run/shared';
import { api, getErrorMessage } from '../api';
import { useCity } from '../context/CityContext';
import type { CommandData } from '../hooks/useCommandCenter';
import { ReliefDialog } from './ReliefDialog';

const MapView=lazy(()=>import('./map/ReliefMap'));
type Props={data:CommandData;scope:string};

export function Planner(props:Props) {
  const [params,change]=useSearchParams();
  const tool=params.get('tool');
  const cold=tool==='cold', active=cold||tool==='dispatch';
  return <section className="relief-panel" id="planner" ref={el=>{
    if(el&&active&&el.dataset.focused!==tool){el.dataset.focused=tool;requestAnimationFrame(()=>el.scrollIntoView({block:'start'}));}
    if(el&&!active)delete el.dataset.focused;
  }}>
    <div className="relief-heading">
      <div><small>COMMAND CENTER · PLANNING</small><h2 className="font-display">Plan tonight’s runs</h2></div>
      <div className="relief-row">
        <button className="relief-chip" aria-pressed={cold} onClick={()=>change({tool:'cold'},{preventScrollReset:true})}>❄ Cold Wave Simulator</button>
        <button className="relief-primary" onClick={()=>change({tool:'dispatch'},{preventScrollReset:true})}>Optimize dispatch →</button>
        {active&&<button className="relief-link" onClick={()=>change({},{preventScrollReset:true})}>Close</button>}
      </div>
    </div>
    {active&&<Plan {...props} key={params.toString()} cold={cold}/>}
  </section>;
}

function Plan({data,scope,cold}:Props&{cold:boolean}) {
  const {city}=useCity();
  const [params]=useSearchParams();
  const [scenario,set]=useState<Scenario>({temperature:Math.max(-20,Math.min(30,Number(params.get('temp')??4)||0)),hours:24,increase:params.get('growth')==='0'?0:35});
  const [fleet,update]=useState({...normalFleet,volunteers:Math.max(1,Math.min(30,Math.floor(Number(params.get('slots'))||normalFleet.volunteers)))});
  const [nearest,toggle]=useState(false);
  const [review,setReview]=useState<Approval|null>(null);
  const client=useQueryClient();
  const stock=useQuery({queryKey:['bundles','AVAILABLE',scope,city],queryFn:()=>api.getBundles({status:'AVAILABLE'},city),refetchInterval:10000});
  const settings=useQuery({queryKey:['dispatch-settings'],queryFn:api.settings});
  const publish=useMutation({mutationFn:api.approve,onSuccess:()=>{
    setReview(null);void client.invalidateQueries({queryKey:['activity']});
  },onError:()=>{setReview(null);void stock.refetch();void data.refresh();}});
  const {Locations:locations,Requests:requests}=data.sources;
  if([locations,requests,stock,settings].some(q=>q.isError))return <p role="alert">Planning data unavailable. Refresh the reports and reopen the planner.</p>;
  if(!locations.data||!requests.data||!stock.data||!settings.data)return <p>Reading stock and requests…</p>;
  const threshold=settings.data.threshold;
  const source={locations:locations.data,bundles:stock.data,requests:requests.data,city};
  const plan=planDispatch(source,fleet,cold?scenario:undefined,threshold);
  const chosen=nearest?plan.baseline:plan.best;
  const risks=new Map<string,number>();
  for(const r of plan.needs)if((r.effectiveUrgency??r.urgency)==='HIGH')risks.set(r.shelterId,(risks.get(r.shelterId)??0)+r.qtyOpen);
  const lines=chosen.routes.map(r=>({from:r.hub.locationId,to:r.shelter.locationId,highlight:!nearest}));
  const proposal={...fleet,city,routes:choices(plan.best)};
  const changed=JSON.stringify(proposal)!==JSON.stringify(review);
  const gap=plan.ledger.reduce((n,r)=>n+r.gap,0);
  const demand=plan.ledger.reduce((n,r)=>n+r.demand,0);
  const approved=JSON.stringify(proposal)===JSON.stringify(publish.variables)&&publish.isSuccess;
  return <div className="plan-body">
    <div className="relief-heading">
      <h3 className="font-display">{cold?'Cold Wave Simulator':'Smart Dispatch Optimizer'}</h3>
      <small>{city} · {cold?'Scenario only · No records changed':'Live inventory · Preview'}</small>
    </div>
    <div className="plan-controls">
      {cold&&<>
        <label>Low · {scenario.temperature}°C<input type="range" min="-20" max="30" value={scenario.temperature} onChange={e=>set({...scenario,temperature:+e.target.value})}/></label>
        <label>Horizon<select value={scenario.hours} onChange={e=>set({...scenario,hours:+e.target.value})}>{[6,12,24,48].map(h=><option key={h} value={h}>{h} hours</option>)}</select></label>
        <label>Daily growth · {scenario.increase}%<input type="range" min="0" max="100" step="5" value={scenario.increase} onChange={e=>set({...scenario,increase:+e.target.value})}/></label>
      </>}
      <label>Volunteers · {fleet.volunteers}<input type="range" min="1" max="30" value={fleet.volunteers} onChange={e=>update({...fleet,volunteers:+e.target.value})}/></label>
      <label>Items per trip · {fleet.capacity}<input type="range" min="1" max="200" value={fleet.capacity} onChange={e=>update({...fleet,capacity:+e.target.value})}/></label>
    </div>
    {cold&&<p className="relief-note">At or below {threshold}°C all requests become high priority. Up to {threshold+3}°C urgency rises one level. Growth adds a share of each open request’s target over the selected hours, rounded up. These are assumptions.</p>}
    <div className="relief-stats" aria-live="polite">
      <span><b>{demand}</b>Items needed</span><span><b>{gap}</b>Inventory shortfall</span>
      <span><b>{risks.size}</b>Urgent shelters</span><span><b>{demand-chosen.useful}</b>Unmet after trips</span>
    </div>
    <div className="relief-row">{plan.ledger.map(r=><span key={r.category} className="supply-tag">{CATEGORY_LABELS[r.category]} · {r.gap? r.gap+' short':'covered by stock'}</span>)}</div>
    <div className="relief-grid">
      <div>
        <Suspense fallback={<p>Loading map…</p>}><MapView places={locations.data} lines={lines} risks={risks} cold={cold&&scenario.temperature<=threshold}/></Suspense>
        <p className="relief-note">Red rings show high-priority demand. Routes and distances are straight-line estimates.</p>
      </div>
      <div>
        <div className="plan-compare">
          {[plan.baseline,plan.best].map((p,i)=><button key={i} aria-pressed={nearest===(i===0)} onClick={()=>toggle(i===0)}>
            <strong>{i?'Optimized':'Nearest first'}</strong>
            <b>{p.useful} items</b><span>{p.covered}/{p.critical} urgent needs met</span><span>{p.km.toFixed(1)} km · {p.routes.length} trips</span>
          </button>)}
        </div>
        <div className="route-list">
          {!chosen.routes.length&&<p>No whole bundles fit the open needs and carrying limit.</p>}
          {chosen.routes.map((r,i)=><div key={r.bundle.bundleId}>
            <strong>{i+1}. {r.hub.name} → {r.shelter.name}</strong>
            <p>{formatCategoryQty(r.bundle.category,r.bundle.qty)} · {r.km.toFixed(1)} km</p>
            <small>{r.request.effectiveUrgency??r.request.urgency} · covers {r.useful} open items{r.low?' · low stock':''}{r.useful<r.bundle.qty?' · '+(r.bundle.qty-r.useful)+' extra packed':''}</small>
          </div>)}
        </div>
      </div>
    </div>
    <p className="relief-note">One whole bundle per volunteer. The planner prioritizes fully covered urgent needs, then weighs usable items, urgency, shelter reach, low stock, surplus and distance. Existing reservations stay in place.</p>
    {!cold&&!nearest&&<button className="relief-primary" disabled={!chosen.routes.length||approved||publish.isPending} onClick={()=>setReview(proposal)}>Review & approve dispatch</button>}
    {publish.error&&<p role="alert">{getErrorMessage(publish.error)}</p>}
    {publish.data&&<p role="status">{publish.data.summary}. {publish.data.invited?'Volunteers notified.':'Published, but some notifications failed.'}</p>}
    {review&&<ReliefDialog title="Approve dispatch" onClose={()=>setReview(null)}>
      <p>{city} · Publish {review.routes.length} suggested trips on the Pickup Board for 3 hours and notify all volunteers. Stock stays available until claimed.</p>
      {changed&&<p role="alert">The plan changed. Close this dialog and review the latest trips.</p>}
      <button disabled={changed||publish.isPending} className="relief-primary" onClick={()=>publish.mutate(review)}>Approve & invite volunteers</button>
    </ReliefDialog>}
  </div>;
}
