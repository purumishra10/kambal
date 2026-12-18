import { lazy, Suspense, useMemo, type ComponentProps } from 'react';
import { visibleShortages } from '../../lib/mapSurface';
import { SnowflakeIcon } from '../illustrations/WinterIcons';

const DelhiMapCanvas = lazy(async () => {
  const map = await import('./DelhiMapCanvas');
  return { default: map.DelhiMapCanvas };
});

type NeighborhoodProps = Omit<ComponentProps<typeof DelhiMapCanvas>, 'needByShelter' | 'forecast' | 'heat'> & {
  heat: boolean;
  onToggle: () => void;
  loading: boolean;
  failed: boolean;
};

export function NeighborhoodMap({ heat, onToggle, loading, failed, ...props }: NeighborhoodProps) {
  const { locations, requestsByShelter } = props;
  const totals = useMemo(() => visibleShortages(locations, requestsByShelter), [locations, requestsByShelter]);
  const hasShelters = locations.some(l => l.type === 'SHELTER');
  const enabled = heat && totals.size > 0;
  return (
    <div>
      <MapPanel {...props} heat={enabled} needByShelter={totals} />
      {hasShelters && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs mt-1">
          <button type="button" aria-pressed={heat} onClick={onToggle}
            className="inline-flex items-center min-h-[44px] gap-2 font-bold text-pine-dark">
            <span aria-hidden="true" className={`rounded-full w-9 p-0.5 ${heat ? 'bg-pine' : 'bg-midnight/35'}`}>
              <span className={`block w-4 h-4 bg-ivory-paper rounded-full motion-safe:transition-transform ${heat ? 'translate-x-4' : ''}`} />
            </span>
            Shortage heatmap
          </button>
          {heat && <span className="inline-flex items-center gap-2 text-midnight-muted">
            {loading ? 'Loading shelter needs…' : enabled ? <>
              {failed ? 'Last known needs' : 'Open items nearby'}
              <b>0</b><span aria-hidden="true" className="shortage-gradient" /><b>45+</b>
            </> : failed ? 'Shelter needs unavailable' : 'No open needs at these shelters'}
          </span>}
        </div>
      )}
    </div>
  );
}

export function MapPanel(props: ComponentProps<typeof DelhiMapCanvas>) {
  const placeholder = (
    <div
      className={`grid place-items-center bg-frost rounded-2xl ${props.heightClass ?? 'h-[420px]'}`}
      role="status"
      aria-label="Loading map"
    >
      <SnowflakeIcon className="loading-flake w-9 h-9 text-pine" />
    </div>
  );
  return (
    <Suspense fallback={placeholder}>
      <DelhiMapCanvas {...props} />
    </Suspense>
  );
}
