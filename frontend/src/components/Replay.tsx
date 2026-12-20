import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import type { Activity, Bundle, Location } from '@blanket-run/shared';
import { useCity } from '../context/CityContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { replayEvents, replayFrame } from '../lib/replay';

const MapView=lazy(()=>import('./map/ReliefMap'));
const time=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',second:'2-digit',timeZone:'Asia/Kolkata'});
export function Replay({locations}:{locations:Location[]}) {
  const {city}=useCity();
  const {user}=useAuth();
  const [params,set]=useSearchParams();
  const open=params.has('replay');
  const records=useQuery({queryKey:['replay',city,user?.userId],enabled:open,refetchOnWindowFocus:false,
    queryFn:async()=>{
      const [events,bundles]=await Promise.all([api.getActivity(100,city),api.getBundles({},city)]);
      return {events:replayEvents(events,city),bundles};
    }});
  return <section className="relief-panel">
    <div className="relief-heading">
      <div><small>{city} · RECORDED ACTIVITY</small><h2 className="font-display">Impact Replay</h2></div>
      <button className="relief-primary" onClick={()=>set(open?{}:{replay:'1'},{preventScrollReset:true})}>{open?'Close replay':'▶ Replay recent trips'}</button>
    </div>
    {open&&(records.isError?<button onClick={()=>void records.refetch()}>Couldn’t load history. Retry</button>:
      !records.data||records.isFetching?<p>Reading dispatch history…</p>:!records.data.events.length?
        <p>Claim a bundle in {city} to start a replay. No trip milestones in the latest 100 city events.</p>:
        <Player locations={locations} {...records.data}/>)}
  </section>;
}

function Player({locations,events,bundles}:{locations:Location[];events:Activity[];bundles:Bundle[]}) {
  const {city}=useCity();
  const [cursor,seek]=useState(1);
  const [running,play]=useState(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [speed,change]=useState(1);
  const done=cursor>=events.length;
  useEffect(()=>{
    if(!running||done)return;
    const t=setTimeout(()=>seek(cursor+1),1900/speed);
    return ()=>clearTimeout(t);
  },[cursor,speed,running,done]);
  // Fit to all stops in the replay once so short trips stay visible.
  const places=useMemo(()=>{
    const ids=new Set(events.map(e=>e.entityId));
    const stops=new Set(events.map(e=>e.meta?.shelterId));
    for(const b of bundles)if(ids.has(b.bundleId))stops.add(b.collectionPointId);
    const visited=locations.filter(l=>stops.has(l.locationId));
    return visited.length?visited:locations;
  },[locations,events,bundles]);
  const frame=replayFrame(events.slice(0,cursor),bundles,city);
  return <div className="plan-body" ref={el=>{if(el&&!el.dataset.focused){el.dataset.focused='true';requestAnimationFrame(()=>el.closest('section')?.scrollIntoView({block:'start'}));}}}>
    <p className="relief-note">Trip milestones from the latest 100 city events · Times in IST · Reconstructed paths, compressed playback. Gold rings mark active hubs and deliveries, red lines show withdrawn routes.</p>
    <div className="relief-stats">
      <span><b>{frame.items}</b>Items delivered</span><span><b>{frame.trips}</b>Completed trips</span>
      <span><b>{frame.lit.size}</b>Shelters reached</span><span><b>{frame.reroutes}</b>Reroute alerts</span>
    </div>
    <div className="relief-grid">
      <Suspense fallback={<p>Loading map…</p>}><MapView places={places} lines={frame.lines} lit={frame.lit} pickup={frame.pickup}
        motion={frame.moving&&{line:frame.moving,running:running&&!done,speed}}/></Suspense>
      <div className="replay-story">
        <small>{done?'Replay complete':'Milestone '+cursor+' / '+events.length}</small>
        {events.slice(Math.max(0,cursor-3),cursor).reverse().map(e=><div key={e.sk}>
          <small>{time.format(new Date(e.createdAt!))}</small><p>{e.summary}</p>
        </div>)}
        {done&&<strong>{frame.items} items delivered across {frame.lit.size} {frame.lit.size===1?'shelter':'shelters'} in this replay.</strong>}
      </div>
    </div>
    <input aria-label="Replay milestone" type="range" min="1" max={events.length} value={cursor} onChange={e=>{seek(+e.target.value);play(false);}}/>
    <div className="relief-row">
      <button className="relief-primary" onClick={()=>{if(done)seek(1);play(done||!running);}}>{done?'Play again':running?'Pause':'Play'}</button>
      <button className="relief-chip" onClick={()=>{seek(1);play(false);}}>Restart</button>
      <select aria-label="Replay speed" value={speed} onChange={e=>change(+e.target.value)}>{[0.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}</select>
    </div>
  </div>;
}
