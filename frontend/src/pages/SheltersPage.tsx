import { CATEGORY_LABELS, type ShelterRequest, type SurgeInfo } from '@blanket-run/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import {
  CategoryIllustration,
  CheckRibbonSvg,
  ClockSvg,
  MapPinSvg,
  ShelterHouseIllustration,
} from '../components/illustrations/WinterIcons';
import { RequestProgressBar } from '../components/RequestProgressBar';
import { EmptyState, ErrorAlert, SkeletonList, SurgeBadge, UrgencyChip } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export function SheltersPage({ surgeByShelter }: { surgeByShelter?: Map<string, SurgeInfo> }) {
  const { devUserId, canManageShelter } = useAuth();

  const sheltersQuery = useQuery({
    queryKey: ['locations', 'SHELTER', devUserId],
    queryFn: () => api.getLocations('SHELTER'),
  });

  const requestsQuery = useQuery({
    queryKey: ['requests', 'OPEN', devUserId],
    queryFn: () => api.getRequests({ status: 'OPEN' }),
    refetchInterval: 10_000,
  });

  const requestsByShelter = useMemo(() => {
    const map = new Map<string, ShelterRequest[]>();
    for (const req of requestsQuery.data ?? []) {
      const list = map.get(req.shelterId) ?? [];
      list.push(req);
      map.set(req.shelterId, list);
    }
    return map;
  }, [requestsQuery.data]);

  const isLoading = sheltersQuery.isLoading || requestsQuery.isLoading;
  const error = sheltersQuery.error || requestsQuery.error;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-midnight">
            Night Shelters
          </h1>
          <p className="text-sm text-midnight-muted mt-1">
            Live winter needs, en-route volunteer reservations, and delivered warmth per shelter.
          </p>
        </div>
        <Link
          to="/map"
          className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-midnight/20 bg-ivory-paper px-4 text-sm font-bold text-midnight hover:bg-frost-light transition-colors"
        >
          View Shelters on Map →
        </Link>
      </div>

      {error && (
        <ErrorAlert
          error={error}
          onRetry={() => {
            void sheltersQuery.refetch();
            void requestsQuery.refetch();
          }}
        />
      )}

      {isLoading ? (
        <SkeletonList count={4} />
      ) : (sheltersQuery.data ?? []).length === 0 ? (
        <EmptyState
          illustration={<ShelterHouseIllustration className="w-14 h-14" />}
          title="No shelters found"
          description="Reset demo seed from the Home page to populate winter night shelters."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {(sheltersQuery.data ?? []).map((shelter) => {
            const openNeeds = requestsByShelter.get(shelter.locationId) ?? [];
            const isManaged = canManageShelter(shelter.locationId);
            const surge = surgeByShelter?.get(shelter.locationId);
            const inferredLevel = surge?.level ?? openNeeds[0]?.surgeLevel;
            const hasHighUrgency = openNeeds.some(
              (r) => (r.effectiveUrgency ?? r.urgency) === 'HIGH' && r.qtyOpen > 0,
            );

            return (
              <Link
                key={shelter.locationId}
                to={`/shelters/${shelter.locationId}`}
                className={`group rounded-3xl bg-ivory-paper border shadow-storybook hover:shadow-storybook-hover p-5 flex flex-col justify-between gap-4 transition-all ${
                  inferredLevel === 'COLD_NIGHT' || hasHighUrgency
                    ? 'border-cranberry/40 hover:border-cranberry'
                    : 'border-midnight/12 hover:border-pine/50'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3">
                      <div className="h-12 w-12 shrink-0 rounded-2xl bg-amber-gold-soft border border-amber-gold/40 flex items-center justify-center transition-transform group-hover:scale-105">
                        <ShelterHouseIllustration className="w-9 h-9" />
                      </div>
                      <div>
                        <h2 className="font-display text-lg sm:text-xl font-bold text-midnight leading-snug">
                          {shelter.name}
                        </h2>
                        <p className="text-xs text-midnight-muted flex items-center gap-1 mt-0.5">
                          <MapPinSvg className="w-3.5 h-3.5 text-cranberry shrink-0" />
                          <span>{shelter.area}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <SurgeBadge
                        level={inferredLevel}
                        minC={surge?.overrideMinC ?? surge?.forecastMinC}
                      />
                      {isManaged && (
                        <span className="rounded-full bg-amber-gold text-midnight px-2.5 py-0.5 text-[11px] font-bold">
                          Your Shelter
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-midnight-muted flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="inline-flex items-center gap-1 font-medium text-midnight">
                      <ClockSvg className="w-3.5 h-3.5 text-pine" />
                      {shelter.openHours}
                    </span>
                    <span>·</span>
                    <span>
                      Coordinator: {shelter.contactName} ({shelter.contactPhone})
                    </span>
                  </p>

                  {openNeeds.length === 0 ? (
                    <div className="text-xs text-pine-dark bg-pine-soft border border-pine/25 rounded-2xl px-3.5 py-2.5 font-semibold flex items-center gap-2">
                      <CheckRibbonSvg className="w-4 h-4 shrink-0" />
                      <span>All posted needs currently fulfilled</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {openNeeds.slice(0, 3).map((req) => (
                        <div
                          key={req.requestId}
                          className="rounded-2xl bg-ivory border border-midnight/10 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-midnight">
                              <CategoryIllustration category={req.category} className="w-5 h-5" />
                              {CATEGORY_LABELS[req.category]}
                            </span>
                            <UrgencyChip
                              urgency={req.effectiveUrgency ?? req.urgency}
                              escalatedFrom={req.urgency}
                            />
                          </div>
                          <RequestProgressBar req={req} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-midnight/10 text-xs sm:text-sm">
                  <span className="text-midnight-muted">
                    Open requests: <strong className="text-midnight">{openNeeds.length}</strong>
                  </span>
                  <span className="font-bold text-pine group-hover:text-pine-dark">
                    {isManaged ? 'Manage Needs →' : 'View details →'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
