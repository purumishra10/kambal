import { useCity } from '../context/CityContext';
import { Building } from '../components/illustrations/Building';
import {
  CATEGORY_LABELS,
  type Location,
  type ShelterRequest,
  type SurgeInfo,
} from '@blanket-run/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import {
  DonationBoxIllustration,
  MapPinSvg,
  ShelterHouseIllustration,
} from '../components/illustrations/WinterIcons';
import { NeighborhoodMap } from '../components/map/MapPanel';
import { ErrorAlert, SkeletonList, SurgeBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';

type MapFilter = 'ALL' | 'COLLECTION_POINT' | 'SHELTER' | 'URGENT';

export function MapPage({ surgeByShelter }: { surgeByShelter: Map<string, SurgeInfo> }) {
  const { devUserId } = useAuth();
  const [params, setParams] = useSearchParams();
  const heat = params.get('layer') !== 'pins';
  const view = params.get('view');
  const filter: MapFilter = view === 'SHELTER' || view === 'COLLECTION_POINT' || view === 'URGENT' ? view : 'ALL';
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);

  const { city } = useCity();
  const locationsQuery = useQuery({
    queryKey: ['locations', 'ALL', devUserId, city],
    queryFn: () => api.getLocations(city),
  });

  const summaryQuery = useQuery({
    queryKey: ['inventory-summary', devUserId, city],
    queryFn: () => api.getInventorySummary(city),
    refetchInterval: 10_000,
  });

  const openRequestsQuery = useQuery({
    queryKey: ['requests', 'OPEN', devUserId, city],
    queryFn: () => api.getRequests({ status: 'OPEN' }, city),
    refetchInterval: 10_000,
  });

  const summaryByCp = useMemo(
    () => new Map((summaryQuery.data ?? []).map((item) => [item.collectionPointId, item])),
    [summaryQuery.data],
  );

  const requestsByShelter = useMemo(() => {
    const map = new Map<string, ShelterRequest[]>();
    for (const req of openRequestsQuery.data ?? []) {
      const list = map.get(req.shelterId) ?? [];
      list.push(req);
      map.set(req.shelterId, list);
    }
    return map;
  }, [openRequestsQuery.data]);

  const isShelterUrgent = (loc: Location) => {
    if (loc.type !== 'SHELTER') return false;
    const surge = surgeByShelter.get(loc.locationId);
    if (surge?.level === 'COLD_NIGHT') return true;
    const reqs = requestsByShelter.get(loc.locationId) ?? [];
    return reqs.some((r) => (r.effectiveUrgency ?? r.urgency) === 'HIGH' && r.qtyOpen > 0);
  };

  const filteredLocations = useMemo(() => {
    const all = locationsQuery.data ?? [];
    return all.filter((loc) => {
      if (filter === 'ALL') return true;
      if (filter === 'COLLECTION_POINT') return loc.type === 'COLLECTION_POINT';
      if (filter === 'SHELTER') return loc.type === 'SHELTER';
      return isShelterUrgent(loc);
    });
  }, [locationsQuery.data, filter, requestsByShelter, surgeByShelter]);

  const error = locationsQuery.error || summaryQuery.error || openRequestsQuery.error;
  const isLoading = locationsQuery.isLoading;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-midnight">
            Live Map
          </h1>
          <p className="text-sm text-midnight-muted mt-1">
            Explore {city} collection hubs and night shelters with real-time stock and urgency.
          </p>
        </div>

        <div className="legend" aria-label="Map legend">
          <span><DonationBoxIllustration/> Collection point</span>
          <span><ShelterHouseIllustration/> Shelter</span>
          <span><ShelterHouseIllustration/> Urgent or surge</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter map locations"
      >
        {(
          [
            { id: 'ALL', label: 'All Locations' },
            { id: 'COLLECTION_POINT', label: 'Collection Points' },
            { id: 'SHELTER', label: 'Night Shelters' },
            { id: 'URGENT', label: 'Urgent Shelters' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id} aria-pressed={filter===opt.id}
            type="button"
            onClick={() => {
              const next = new URLSearchParams(params);
              if (opt.id === 'ALL') next.delete('view');
              else next.set('view', opt.id);
              setParams(next, { replace: true, preventScrollReset: true });
              setSelectedLocationId(null);
            }}
            className={`min-h-[44px] rounded-xl px-4 text-xs sm:text-sm font-bold transition-all ${
              filter === opt.id
                ? opt.id === 'URGENT'
                  ? 'bg-cranberry text-ivory shadow-sm'
                  : 'bg-midnight text-ivory shadow-sm'
                : 'bg-ivory-paper border border-midnight/15 text-midnight hover:bg-frost-light'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {error && (
        <ErrorAlert
          error={error}
          onRetry={() => {
            void locationsQuery.refetch();
            void summaryQuery.refetch();
            void openRequestsQuery.refetch();
          }}
        />
      )}

      {isLoading ? (
        <SkeletonList count={3} />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <NeighborhoodMap
              heat={heat}
              onToggle={() => {
                const next = new URLSearchParams(params);
                if (heat) next.set('layer', 'pins');
                else next.delete('layer');
                setParams(next, { replace: true, preventScrollReset: true });
              }}
              loading={openRequestsQuery.isPending}
              failed={openRequestsQuery.isError}
              locations={filteredLocations}
              summaryByCp={summaryByCp}
              requestsByShelter={requestsByShelter}
              surgeByShelter={surgeByShelter}
              selectedLocationId={selectedLocationId}
              onSelectLocation={setSelectedLocationId}
              heightClass="h-[430px] sm:h-[520px]"
            />
          </div>

          <aside
            aria-label="Map locations directory"
            className="lg:col-span-4 space-y-2.5 lg:max-h-[520px] lg:overflow-y-auto pr-0.5"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-midnight-muted px-1">
              Showing {filteredLocations.length}{' '}
              {filteredLocations.length === 1 ? 'location' : 'locations'} — tap to focus
            </p>
            {filteredLocations.map((loc) => {
              const isSelected = loc.locationId === selectedLocationId;
              const isCp = loc.type === 'COLLECTION_POINT';
              const summary = isCp ? summaryByCp.get(loc.locationId) : undefined;
              const needs = !isCp ? requestsByShelter.get(loc.locationId) ?? [] : [];
              const surge = !isCp ? surgeByShelter.get(loc.locationId) : undefined;
              const urgent = isShelterUrgent(loc);

              return (
                <div
                  key={loc.locationId}
                  className={`relative rounded-2xl border p-3.5 transition-all space-y-2 ${
                    isSelected
                      ? 'bg-ivory border-amber-gold shadow-storybook-hover ring-2 ring-amber-gold/40'
                      : urgent
                        ? 'bg-ivory-paper border-cranberry/35 hover:border-cranberry'
                        : 'bg-ivory-paper border-midnight/12 hover:border-pine/50'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <Building id={loc.locationId} urgent={urgent}/>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <h2 className="font-display text-sm font-bold text-midnight leading-tight">
                          <button
                            type="button"
                            className="text-left after:absolute after:inset-0 after:rounded-2xl"
                            onClick={() => setSelectedLocationId(loc.locationId)}
                            aria-label={`Focus map on ${loc.name}`}
                            aria-pressed={isSelected}
                          >
                            {loc.name}
                          </button>
                        </h2>
                        {surge && (
                          <SurgeBadge
                            level={surge.level}
                            minC={surge.overrideMinC ?? surge.forecastMinC}
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-midnight-muted flex items-center gap-1 mt-0.5">
                        <MapPinSvg className="w-3 h-3 shrink-0" />
                        <span className="truncate">{loc.area}</span>
                      </p>
                    </div>
                  </div>

                  {isCp ? (
                    <p className="text-xs text-midnight">
                      <strong className="text-pine-dark">{summary?.totalAvailableQty ?? 0}</strong>{' '}
                      items ready ({summary?.totalAvailableBundles ?? 0} bundles)
                    </p>
                  ) : needs.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {needs.slice(0, 2).map((r) => (
                        <span
                          key={r.requestId}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                            (r.effectiveUrgency ?? r.urgency) === 'HIGH'
                              ? 'bg-cranberry-soft text-cranberry-dark'
                              : 'bg-frost-light text-midnight'
                          }`}
                        >
                          {CATEGORY_LABELS[r.category]}: {Math.max(0, r.qtyOpen)} open
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-medium text-pine-dark">All posted needs covered</p>
                  )}

                  <div className="pt-1 flex justify-end">
                    <Link
                      to={isCp ? `/collection-points/${loc.locationId}` : `/shelters/${loc.locationId}`}
                      aria-label={`Open ${isCp ? 'hub' : 'shelter'} · ${loc.name}`}
                      className="relative z-10 min-h-[44px] inline-flex items-center rounded-lg bg-frost-light hover:bg-frost px-3 text-xs font-bold text-midnight transition-colors"
                    >
                      {isCp ? 'Open Hub →' : 'Open Shelter →'}
                    </Link>
                  </div>
                </div>
              );
            })}
          </aside>
        </div>
      )}
    </div>
  );
}
