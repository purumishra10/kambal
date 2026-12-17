import { CATEGORY_LABELS, type ShelterRequest, type SurgeInfo } from '@blanket-run/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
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
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Night Shelters</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Live winter needs, en-route reservations, and delivered counts per shelter.
        </p>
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
          title="No shelters found"
          description="Load demo fixtures to populate winter night shelters."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {(sheltersQuery.data ?? []).map((shelter) => {
            const openNeeds = requestsByShelter.get(shelter.locationId) ?? [];
            const isManaged = canManageShelter(shelter.locationId);
            const surge = surgeByShelter?.get(shelter.locationId);
            const inferredLevel = surge?.level ?? openNeeds[0]?.surgeLevel;

            return (
              <Link
                key={shelter.locationId}
                to={`/shelters/${shelter.locationId}`}
                className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-sky-400 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{shelter.name}</h2>
                      <p className="text-xs text-slate-500">{shelter.area}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <SurgeBadge
                        level={inferredLevel}
                        minC={surge?.overrideMinC ?? surge?.forecastMinC}
                      />
                      {isManaged && (
                        <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                          Your Shelter
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600">
                    Open {shelter.openHours} · Coordinator: {shelter.contactName} (
                    {shelter.contactPhone})
                  </p>

                  {openNeeds.length === 0 ? (
                    <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 font-medium">
                      ✓ All posted needs currently fulfilled
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {openNeeds.slice(0, 3).map((req) => (
                        <div
                          key={req.requestId}
                          className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900">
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

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs sm:text-sm">
                  <span className="text-slate-600">
                    Open needs: <strong>{openNeeds.length}</strong>
                  </span>
                  <span className="font-semibold text-sky-700">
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
