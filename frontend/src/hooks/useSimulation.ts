import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bundle, Location } from '@blanket-run/shared';
import { curve, divert, measure, trace, type Point } from '../lib/route';

type Change = { time: string; text: string };
interface Journey {
  path: Point[];
  target?: string;
  km: number;
  changes: Change[];
}
function point(place: Location): Point { return [place.lat, place.lng]; }

function initial(key: string, bundle: Bundle, hub: Location, target?: Location): Journey {
  const saved = sessionStorage.getItem(key);
  if (saved) {
    try { return JSON.parse(saved); } catch { sessionStorage.removeItem(key); }
  }
  const path = target ? curve(point(hub),point(target)) : [point(hub)];
  const changes = target && bundle.assignedAt ? [{time:bundle.assignedAt,text:'Destination set · ' + target.name}] : [];
  return { path, target: target?.locationId, km: bundle.status === 'DELIVERED' ? measure(path).km : 0, changes };
}

// One playback clock per viewer and claim. Backend actions never run on this clock.
export function useSimulation(bundle: Bundle, viewer: string, hub: Location, target?: Location) {
  const key = ['kambal-route',viewer,bundle.bundleId,bundle.claimedAt].join(':');
  const [journey, setJourney] = useState(() => initial(key, bundle, hub, target));
  const [playing, play] = useState(false);
  const route = useMemo(() => measure(journey.path),[journey.path]);
  const previous = useRef(bundle.status);
  useEffect(() => {
    if (previous.current === 'CLAIMED' && bundle.status === 'IN_TRANSIT' &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) play(true);
    if (previous.current !== 'DELIVERED' && bundle.status === 'DELIVERED') {
      play(false);
      setJourney(j => ({ ...j,km:route.km }));
    }
    previous.current = bundle.status;
  }, [bundle.status, route.km]);
  const [speed, setSpeed] = useState(1);
  const {position,passed} = trace(route, journey.km);
  const canPlay = !!target && (bundle.status === 'IN_TRANSIT' || bundle.status === 'DELIVERED') && !bundle.rerouteNeeded &&
    journey.target === target.locationId;
  const remaining = Math.max(0, route.km - journey.km);
  const arrived = !!target && route.km > 0 && remaining < .00001;
  const rate = speed * .12;

  useEffect(() => {
    if (target?.locationId === journey.target) return;
    const stamp = bundle.assignedAt ?? bundle.updatedAt;
    const entry = {time:stamp, text: target ? 'Destination set · ' + target.name : 'Reroute required · destination cleared'};
    setJourney(j => j.target === target?.locationId ? j : ({
      path: divert(j.path, j.km, target && point(target)),
      target: target?.locationId, km: j.km, changes: bundle.status === 'AVAILABLE' ? [] : [...j.changes,entry],
    }));
    play(!!target && bundle.status === 'IN_TRANSIT' && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, [bundle.assignedAt, bundle.status, bundle.updatedAt, target, journey.target]);

  useEffect(() => {
    if (target?.locationId !== journey.target) return;
    if (!canPlay || arrived) { play(false); return; }
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(tick);
    function tick(now: number) {
      const elapsed = Math.min(100, now - last);
      if (elapsed >= 30) {
        last = now;
        setJourney(j => ({ ...j, km: Math.min(route.km, j.km + elapsed * rate / 1000) }));
      }
      frame = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(frame);
  }, [playing, canPlay, arrived, rate, route, target?.locationId, journey.target]);

  // Persist a checkpoint on pause, on route changes and periodically during playback.
  const checkpoint = Math.floor(journey.km * 10);
  useEffect(() => {
    if (bundle.claimedAt) sessionStorage.setItem(key,JSON.stringify(journey));
  }, [key, bundle.claimedAt, checkpoint, playing, journey.path]);

  function restart() {
    if (!target) return;
    play(false);
    setJourney(j => ({...j, km: 0, path:curve(point(hub),point(target))}));
  }
  return { position, passed, route, journey, playing, play, speed, setSpeed, canPlay, restart, arrived,
    seconds: Math.ceil(remaining / rate), progress: route.km ? Math.min(100, 100 * journey.km / route.km) : 0 };
}
