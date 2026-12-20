import { Handoff } from '../components/Handoff';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cityOf, formatCategoryQty, type Bundle, type Location } from '@blanket-run/shared';
import { api, getErrorMessage } from '../api';
import { useCity } from '../context/CityContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSimulation } from '../hooks/useSimulation';
import { useVoiceDispatch } from '../hooks/useVoiceDispatch';
import { AssignSheet } from '../components/AssignSheet';
import { VoiceDispatchPanel } from '../components/VoiceDispatchPanel';
import { ErrorAlert, FreshnessBadge, HoldStalePill, SkeletonList, StatusBadge } from '../components/ui';
import { CategoryIllustration } from '../components/illustrations/WinterIcons';
import './live.css';

const DeliveryMap = lazy(() => import('../components/map/DeliveryMap'));
const clock = new Intl.DateTimeFormat('en-IN',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Kolkata'});
const label = (b: Bundle) => formatCategoryQty(b.category,b.qty);
const active = (b: Bundle) => b.status === 'IN_TRANSIT' || b.status === 'CLAIMED';

export function LiveDeliveryPage() {
  const {city} = useCity();
  const {user, devUserId, canActAsVolunteer} = useAuth();
  const [params,setParams] = useSearchParams();
  const requested = params.get('bundle');
  const staff = !!user && user.role !== 'VOLUNTEER';
  const scope = user?.userId ?? devUserId;
  const places = useQuery({
    queryKey:['locations','network',devUserId], queryFn:() => api.getLocations(), enabled:!!user,
  });
  const directory = useMemo(() => new Map(places.data?.map(p=>[p.locationId,p])),[places.data]);
  const mine = useQuery({
    queryKey:['bundles','mine',devUserId], queryFn:() => api.getBundles({mine:true}),
    enabled:!!user && canActAsVolunteer, refetchInterval:2500,
  });
  const cityRuns = useQuery({
    queryKey:['bundles','dispatch',scope,city], enabled:staff, refetchInterval:3500,
    queryFn:async () => (await Promise.all([
      api.getBundles({status:'IN_TRANSIT'},city), api.getBundles({status:'CLAIMED'},city),
    ])).flat(),
  });
  const available = useQuery({
    queryKey:['bundles','AVAILABLE',devUserId,city],
    queryFn:() => api.getBundles({status:'AVAILABLE'},city), enabled:!!user, refetchInterval:8000,
  });
  const personal = canActAsVolunteer ? mine.data ?? [] : [];
  const runs = [...personal.filter(active), ...(staff ? cityRuns.data ?? [] : [])];
  const options = Array.from(new Map([
    ...runs, ...(available.data ?? []), ...personal.filter(b=>b.status === 'DELIVERED'),
  ].map(b=>[b.bundleId,b])).values());
  const selected = options.find(b=>b.bundleId === requested);
  const chosen = selected ?? options.find(b=>active(b) && cityOf(b) === city)
    ?? available.data?.[0] ?? options[0];
  const hub = chosen && directory.get(chosen.collectionPointId);
  const failed = [places,available,...(canActAsVolunteer ? [mine] : []),...(staff ? [cityRuns] : [])].find(q=>q.isError);
  const loading = !user || places.isPending || (canActAsVolunteer && mine.isPending) || (staff && cityRuns.isPending);
  const select = (bundle: Bundle) => setParams({bundle:bundle.bundleId},{replace:true});

  return <div className="live-page">
    <div className="live-head">
      <div><p className="live-kicker">Kambal · {city}</p><h1>Live Delivery</h1></div>
      {chosen && <label>Trip or available bundle
        <select value={chosen.bundleId} onChange={e=>setParams({bundle:e.target.value},{replace:true})}>
          {options.map(b=><option key={b.bundleId} value={b.bundleId}>
            {cityOf(b) !== city ? cityOf(b) + ' · ' : ''}{label(b)} · {directory.get(b.collectionPointId)?.name} · {b.status === 'AVAILABLE' ? 'Available' :
              b.status === 'DELIVERED' ? 'Delivered' : b.claimedByName ?? 'Active'} · {b.bundleId.slice(-4)}
          </option>)}
        </select>
      </label>}
    </div>
    {requested && !selected && !loading && !available.isPending &&
      <p role="status" className="text-sm mb-4">That trip is no longer in this view. Check the selected bundle before taking action.</p>}
    {failed && <ErrorAlert error={failed.error} onRetry={()=>void failed.refetch()}/>}
    {loading || (!chosen && available.isPending) ? <SkeletonList count={2}/> :
      chosen && hub ? <Trip key={scope + ':' + chosen.bundleId + ':' + chosen.claimedAt}
        bundle={chosen} hub={hub} directory={directory} viewer={scope} select={select}/> :
      <div className="live-panel p-6">No trips or bundles available in {city}. <Link className="cc-live-link" to="/pickups">Check Pickup Board →</Link></div>}
  </div>;
}

function Trip({bundle:b, hub, directory, viewer, select}: {
  bundle: Bundle; hub: Location; directory: Map<string,Location>; viewer:string; select:(b: Bundle)=>void;
}) {
  const {canManageShelter,canActAsVolunteer} = useAuth();
  const {showToast} = useToast();
  const [sheet,setSheet] = useState(false);
  const client = useQueryClient();
  const preview = b.status === 'AVAILABLE';
  const delivered = b.status === 'DELIVERED';
  const owner = viewer === b.claimedBy;
  const matches = useQuery({
    queryKey:['bundle-matches',b.bundleId],queryFn:()=>api.getBundleMatches(b.bundleId),
    enabled: preview || ((b.rerouteNeeded || !b.requestId) && owner), refetchInterval:10000,
  });
  const notifs = useQuery({
    queryKey:['notifications',viewer], queryFn:()=>api.getNotifications(),
    enabled: canActAsVolunteer, refetchInterval:10000,
  });
  const targetId = preview ? matches.data?.[0]?.shelterId : b.targetShelterId;
  const target = targetId ? directory.get(targetId) : undefined;
  const sim = useSimulation(b, viewer, hub, target);
  const {journey,playing,play,arrived,progress,seconds,speed} = sim;
  const notified = useRef(false);
  useEffect(()=>{
    if (b.rerouteNeeded && owner && !notified.current) showToast('Destination withdrawn. Choose a new shelter for ' + label(b) + '.', 'warning');
    notified.current = b.rerouteNeeded;
  },[b.rerouteNeeded, b.bundleId, owner, showToast]);

  const invalidateTrip = () => Promise.all(['bundles','inventory-summary','requests','impact','activity','notifications','bundle-matches']
    .map(name => client.invalidateQueries({ queryKey:[name] })));

  const action = useMutation({
    mutationFn:(operation:'claim'|'pickup'|'deliver') => {
      if (operation === 'claim') return api.claimBundle(b.bundleId);
      if (operation === 'pickup') return api.pickupBundle(b.bundleId);
      return api.deliverBundle(b.bundleId);
    },
    onSuccess:(updated,operation) => {
      select(updated);
      showToast(operation === 'deliver' ? 'Delivery recorded. Awaiting shelter receipt.' :
        operation === 'pickup' ? 'Pickup recorded.' : 'Bundle claimed. Choose a shelter.', 'success');
    },
    onError:err=>showToast(getErrorMessage(err),'error'),
    onSettled:invalidateTrip,
  });

  const topMatch = matches.data?.[0] as (NonNullable<typeof matches.data>[number] & {
    holdStale?: boolean;
    holdReasons?: string[];
  }) | undefined;

  const voice = useVoiceDispatch({
    isOwnerOrVolunteer: owner || (preview && canActAsVolunteer),
    context: {
      bundle: b,
      hub,
      target,
      topMatch: topMatch
        ? { ...topMatch, staleReason: topMatch.holdReasons?.join('; ') }
        : undefined,
      etaSeconds: target ? seconds : undefined,
      progressPct: target ? progress : undefined,
      unreadNotifications: notifs.data,
    },
    handlers: {
      onClaim:
        preview && canActAsVolunteer
          ? async () => {
              await action.mutateAsync('claim');
              return `Claimed ${label(b)} at ${hub.name}. Say choose shelter to assign a destination.`;
            }
          : undefined,
      onPickup:
        owner && b.status === 'CLAIMED' && target && !b.rerouteNeeded
          ? async () => {
              await action.mutateAsync('pickup');
              return `Marked ${label(b)} picked up from ${hub.name}. Next stop is ${target.name}.`;
            }
          : undefined,
      onDeliver:
        owner && b.status === 'IN_TRANSIT' && target && !b.rerouteNeeded
          ? async () => {
              await action.mutateAsync('deliver');
              return `Delivery recorded at ${target.name}. Thank you for delivering warmth tonight.`;
            }
          : undefined,
      onRerouteOrAssign:
        owner && (!target || b.rerouteNeeded)
          ? async () => {
              const list = matches.data ?? (await api.getBundleMatches(b.bundleId));
              const candidate = list[0] as (typeof list[number] & { holdStale?: boolean }) | undefined;
              if (!candidate) {
                setSheet(true);
                return 'No open shelter matches available right now. Opened destination sheet.';
              }
              if (candidate.holdStale) {
                setSheet(true);
                return `Hold on stale data for ${candidate.shelterName}. Opened destination sheet so you can review before assigning.`;
              }
              const updated = await api.assignBundle(b.bundleId, candidate.requestId);
              select(updated);
              await invalidateTrip();
              showToast(`Destination set to ${candidate.shelterName}.`, 'success');
              return `Destination assigned to ${candidate.shelterName}, ${candidate.distanceKm.toFixed(1)} kilometers away.`;
            }
          : undefined,
      onPlaySim:
        sim.canPlay && !arrived
          ? () => {
              play(true);
              return 'Playing route simulation.';
            }
          : undefined,
      onPauseSim:
        sim.canPlay && playing
          ? () => {
              play(false);
              return 'Paused route simulation.';
            }
          : undefined,
    },
  });

  const events = [
    {time:b.createdAt,text:'Logged at ' + hub.name},
    {time:b.claimedAt,text:'Claimed by ' + (b.claimedByName ?? 'volunteer')},
    ...journey.changes,
    ...(!journey.changes.some(c=>c.time === b.assignedAt) && b.assignedAt ?
      [{time:b.assignedAt,text:'Reserved · ' + target?.name}] : []),
    {time:b.pickedUpAt,text:'Picked up at hub'},
    ...(b.rerouteNeeded && !journey.changes.some(c=>c.time === b.updatedAt) ?
      [{time:b.updatedAt,text:'Destination withdrawn'}] : []),
    {time:b.deliveredAt,text:'Delivery recorded'},
    ...(b.receivedQty !== undefined ? [{time:b.updatedAt,text:'Shelter verified ' + b.receivedQty + ' received'}] : []),
  ].filter((e):e is {time:string;text:string}=>!!e.time).sort((a,c)=>a.time.localeCompare(c.time));

  const quickVoiceActions = [
    { label: 'Next stop', phrase: 'next stop' },
    { label: 'Status', phrase: 'status' },
    ...(preview && canActAsVolunteer
      ? [{ label: 'Claim bundle', phrase: 'claim bundle', highlight: true, disabled: action.isPending }]
      : []),
    ...(owner && (!target || b.rerouteNeeded)
      ? [{ label: b.rerouteNeeded ? 'Reroute' : 'Choose shelter', phrase: b.rerouteNeeded ? 'reroute' : 'choose shelter', highlight: true }]
      : []),
    ...(owner && b.status === 'CLAIMED' && target && !b.rerouteNeeded
      ? [{ label: 'Mark picked up', phrase: 'mark picked up', highlight: true, disabled: action.isPending }]
      : []),
    ...(owner && b.status === 'IN_TRANSIT' && target && !b.rerouteNeeded
      ? [{ label: 'Mark delivered', phrase: 'mark delivered', highlight: true, disabled: action.isPending }]
      : []),
    { label: 'Read alerts', phrase: 'read alerts' },
  ];

  return <>
    {canActAsVolunteer && (
      <div className="mb-4">
        <VoiceDispatchPanel voice={voice} quickActions={quickVoiceActions} compact />
      </div>
    )}
    <div className="live-grid">
      <section className="live-panel route-view" aria-label="Simulated vehicle route">
        <div className="route-title"><span>Simulation</span><p>Illustrative route and ETA · No GPS tracking</p></div>
        <Suspense fallback={<div className="delivery-map">Loading map…</div>}>
          <DeliveryMap hub={hub} target={target} path={journey.path} position={sim.position}
            passed={sim.passed} following={playing}/>
        </Suspense>
        <div className="playback">
          <div className="trip-numbers">
            <div>Progress<strong>{target ? Math.round(progress) + '%' : '—'}</strong></div>
            <div>Travelled<strong>{journey.km.toFixed(2)} km</strong></div>
            <div>Playback ETA<strong>{target ? Math.floor(seconds/60) + 'm ' + seconds%60 + 's' : '—'}</strong></div>
          </div>
          <progress aria-label="Simulated route progress" max="100" value={target ? progress : 0}/>
          <div className="play-controls">
            <button disabled={!sim.canPlay || arrived} onClick={()=>play(!playing)}>{playing ? 'Ⅱ Pause' : '▶ Play'}</button>
            <button disabled={!sim.canPlay} onClick={sim.restart}>↺ Restart</button>
            <label>Speed <select aria-label="Simulation speed" value={speed} onChange={e=>sim.setSpeed(Number(e.target.value))}>
              {[.5,1,2,4,8].map(n=><option key={n} value={n}>{n}×</option>)}
            </select></label>
          </div>
          <p className="play-note">{delivered ? 'Delivery recorded. Restart and play to review the simulated route.' : b.rerouteNeeded ? 'Playback paused until the volunteer chooses another shelter.' :
            !sim.canPlay ? 'Playback unlocks after pickup.' : arrived ? 'Simulated arrival. Confirm delivery only after the handoff.' :
            'Playback controls only move the van. They never change delivery status.'}</p>
        </div>
      </section>

      <div className="trip-side">
        <section className="live-panel dispatch-panel">
          <div className="flex items-center gap-3">
            <CategoryIllustration category={b.category} className="w-14 h-14"/>
            <div><p className="live-kicker">{cityOf(b)} · Dispatch record</p>
              <h2>{label(b)}</h2></div>
          </div>
          <div className="flex items-center gap-2 flex-wrap text-xs"><StatusBadge status={b.status}/>
            {b.claimedByName && <strong>{b.claimedByName}</strong>}</div>
          <div className="route-stops">
            <div>Collection point<strong>{hub.name}</strong></div>
            <div>{preview ? 'Suggested destination' : 'Destination shelter'}<strong>
              {target?.name ?? (b.rerouteNeeded ? 'New shelter needed' : preview ? (matches.data ? 'No open matches' : 'Checking open needs') : 'Awaiting selection')}
            </strong></div>
          </div>
          {(preview || b.rerouteNeeded) && topMatch && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {topMatch.holdStale && <HoldStalePill reasons={topMatch.holdReasons} compact />}
              <FreshnessBadge kind="NEED" timestamp={topMatch.requestUpdatedAt} />
              <FreshnessBadge kind="FORECAST" timestamp={topMatch.weatherFetchedAt} />
              <FreshnessBadge kind="STOCK" timestamp={topMatch.stockReportedAt} />
            </div>
          )}
          {matches.error && <ErrorAlert error={matches.error} onRetry={()=>void matches.refetch()}/>}
          {b.rerouteNeeded && <div className="route-alert" role="alert">
            <strong>Reroute required</strong>
            <p>{b.rerouteReason ?? 'The previous shelter changed its need.'}</p>
            {owner && matches.data && (
              <p>
                {matches.data.length
                  ? topMatch?.holdStale
                    ? `Candidate · ${matches.data[0].shelterName} (HOLD — stale data, verify first)`
                    : 'Recommended · ' + matches.data[0].shelterName
                  : 'No matching open needs yet.'}
              </p>
            )}
          </div>}
          {preview ? <>
            <p>{matches.data?.length === 0 ? 'No matching open needs at the moment.' : 'Route preview. The shelter is reserved only after you claim and choose a destination.'}</p>
            {canActAsVolunteer && <button className="dispatch-action" disabled={action.isPending} onClick={()=>action.mutate('claim')}>Claim {label(b)}</button>}
          </> : delivered ? <p>{b.receivedQty === undefined ? 'Awaiting shelter confirmation.' : 'Receipt confirmed.'} <Link className="cc-live-link" to="/impact">Impact Wall →</Link></p> :
            owner ? !target || b.rerouteNeeded ?
              <button className="dispatch-action" onClick={()=>setSheet(true)}>{b.rerouteNeeded ? 'Choose New Shelter' : 'Choose Shelter Destination'}</button> :
              <button className="dispatch-action" disabled={action.isPending}
                onClick={()=>action.mutate(b.status === 'CLAIMED' ? 'pickup' : 'deliver')}>
                {b.status === 'CLAIMED' ? 'Mark as Picked Up' : 'Mark as Delivered'}
              </button> : <p>Only the assigned volunteer can update this trip.</p>}
          {target && <Link className="cc-live-link" to={'/shelters/' + target.locationId}>
            {canManageShelter(target.locationId) ? 'Manage shelter needs' : 'View shelter needs'} →</Link>}
          {owner&&b.status==='CLAIMED'&&target&&<Handoff scan stage="pickup" bundle={b}/>}
            {owner&&delivered&&b.receivedQty===undefined&&<Handoff stage="receipt" bundle={b}/>}
            {owner && !delivered && <Link className="text-xs underline" to="/my">Manage claim in My Deliveries</Link>}
        </section>
        <section className="live-panel trip-feed">
          <h2>Event timeline</h2>
          <ol aria-live="polite">{events.map(({time,text})=>
            <li key={time + text}><span>{text}</span><time dateTime={time}>{clock.format(new Date(time))}</time></li>)}</ol>
          {sim.canPlay && <p className="play-note">Simulation · {arrived ? 'Van arrived' : progress >= 75 ? 'Approaching shelter' :
            progress >= 50 ? 'Halfway to shelter' : playing ? 'On the way' : 'Paused'}</p>}
        </section>
      </div>
    </div>
    {sheet && owner && <AssignSheet bundle={b} onClose={()=>setSheet(false)}/>}
  </>;
}
