import { formatCategoryQty, type Bundle } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiClientError, getErrorMessage } from '../api';
import { AssignSheet } from '../components/AssignSheet';
import {
  CategoryBadge,
  EmptyState,
  ErrorAlert,
  formatRelativeAge,
  formatTimeRemaining,
  SkeletonList,
  StatusBadge,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const STEPS = ['Claimed', 'Destination', 'Picked up', 'Delivered'] as const;

function getCompletedStepIndex(bundle: Bundle): number {
  if (bundle.status === 'DELIVERED') return 3;
  if (bundle.status === 'IN_TRANSIT') {
    return bundle.requestId ? 2 : 0;
  }
  if (bundle.status === 'CLAIMED') {
    return bundle.requestId ? 1 : 0;
  }
  return -1;
}

function DeliveryStepper({ bundle }: { bundle: Bundle }) {
  const currentIdx = getCompletedStepIndex(bundle);

  return (
    <ol className="grid grid-cols-4 gap-1.5 text-center" aria-label="Delivery progress">
      {STEPS.map((label, idx) => {
        const isDone = idx <= currentIdx;
        const isReroutedGap = bundle.rerouteNeeded && idx === 1;
        return (
          <li key={label} className="flex flex-col items-center gap-1">
            <div
              className={`h-2 w-full rounded-full transition-colors ${
                isReroutedGap
                  ? 'bg-rose-500'
                  : isDone
                    ? 'bg-sky-700'
                    : 'bg-slate-200'
              }`}
            />
            <span
              className={`text-[11px] font-semibold ${
                isReroutedGap
                  ? 'text-rose-700'
                  : isDone
                    ? 'text-slate-900'
                    : 'text-slate-400'
              }`}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function MyDeliveriesPage() {
  const { devUserId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [assigningBundle, setAssigningBundle] = useState<Bundle | null>(null);
  const [, setClockTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const bundlesQuery = useQuery({
    queryKey: ['bundles', 'mine', devUserId],
    queryFn: () => api.getBundles({ mine: true }),
    refetchInterval: 5_000,
  });

  const locationsQuery = useQuery({
    queryKey: ['locations', 'ALL', devUserId],
    queryFn: () => api.getLocations(),
  });

  const locationMap = useMemo(() => {
    const map = new Map<string, { name: string; area: string; openHours: string }>();
    for (const loc of locationsQuery.data ?? []) {
      map.set(loc.locationId, { name: loc.name, area: loc.area, openHours: loc.openHours });
    }
    return map;
  }, [locationsQuery.data]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['bundles'] });
    void queryClient.invalidateQueries({ queryKey: ['requests'] });
    void queryClient.invalidateQueries({ queryKey: ['inventory-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['activity'] });
  };

  const pickupMutation = useMutation({
    mutationFn: (bundleId: string) => api.pickupBundle(bundleId),
    onSuccess: (updated) => {
      showToast(
        `Marked ${formatCategoryQty(updated.category, updated.qty)} as picked up!`,
        'success',
      );
      invalidateAll();
    },
    onError: (err, bundleId) => {
      if (err instanceof ApiClientError && err.code === 'NEEDS_DESTINATION') {
        const target = (bundlesQuery.data ?? []).find((b) => b.bundleId === bundleId);
        if (target) setAssigningBundle(target);
      }
      showToast(getErrorMessage(err), 'error');
    },
  });

  const deliverMutation = useMutation({
    mutationFn: (bundleId: string) => api.deliverBundle(bundleId),
    onSuccess: (updated) => {
      showToast(
        `Delivered ${formatCategoryQty(updated.category, updated.qty)}! Thank you!`,
        'success',
      );
      invalidateAll();
    },
    onError: (err, bundleId) => {
      if (err instanceof ApiClientError && err.code === 'NEEDS_DESTINATION') {
        const target = (bundlesQuery.data ?? []).find((b) => b.bundleId === bundleId);
        if (target) setAssigningBundle(target);
        void bundlesQuery.refetch();
      }
      showToast(getErrorMessage(err), 'error');
    },
  });

  const releaseMutation = useMutation({
    mutationFn: (bundleId: string) => api.releaseBundle(bundleId),
    onSuccess: () => {
      showToast('Claim released back to the pickup board.', 'info');
      invalidateAll();
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  const anyPending =
    pickupMutation.isPending || deliverMutation.isPending || releaseMutation.isPending;

  const allMine = bundlesQuery.data ?? [];
  const activeBundles = allMine.filter(
    (b) => b.status === 'CLAIMED' || b.status === 'IN_TRANSIT',
  );
  const completedBundles = allMine.filter((b) => b.status === 'DELIVERED');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Deliveries</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage your active claims, shelter destinations, pickups, and drop-offs.
          </p>
        </div>
        <Link
          to="/pickups"
          className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800"
        >
          + Claim Another Bundle
        </Link>
      </div>

      {bundlesQuery.error && (
        <ErrorAlert error={bundlesQuery.error} onRetry={() => void bundlesQuery.refetch()} />
      )}

      {bundlesQuery.isLoading ? (
        <SkeletonList count={2} />
      ) : activeBundles.length === 0 ? (
        <EmptyState
          title="No active deliveries right now"
          description="Head to the Pickup Board to claim an available bundle of blankets or winter clothing."
          action={
            <Link
              to="/pickups"
              className="min-h-[44px] inline-flex items-center rounded-xl bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Browse Pickup Board
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {activeBundles.map((bundle) => {
            const cp = locationMap.get(bundle.collectionPointId);
            const shelter = bundle.targetShelterId
              ? locationMap.get(bundle.targetShelterId)
              : undefined;
            const expiryText =
              bundle.status === 'CLAIMED' ? formatTimeRemaining(bundle.claimExpiresAt) : null;

            return (
              <article
                key={bundle.bundleId}
                className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4"
              >
                {bundle.rerouteNeeded && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border-2 border-rose-400 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-rose-900">
                        Needs new destination: {(bundle.rerouteReason || 'shelter need reduced').toLowerCase()}
                      </p>
                      <p className="text-xs text-rose-800 mt-0.5">
                        Your previous reservation was released. Pick another shelter that still needs
                        these items.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAssigningBundle(bundle)}
                      className="min-h-[44px] shrink-0 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 text-sm font-bold text-white shadow-sm"
                    >
                      Choose new shelter
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CategoryBadge category={bundle.category} />
                    <StatusBadge status={bundle.status} />
                  </div>
                  {expiryText && (
                    <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">
                      ⏳ {expiryText}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-lg font-bold text-slate-900 capitalize">
                    {formatCategoryQty(bundle.category, bundle.qty)}
                  </h2>
                  <div className="mt-1.5 grid sm:grid-cols-2 gap-2 text-xs sm:text-sm">
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                      <span className="text-xs font-semibold text-slate-500 block">
                        Pickup Point
                      </span>
                      <span className="font-semibold text-slate-900">
                        {cp ? cp.name : bundle.collectionPointId}
                      </span>
                      {cp && <span className="block text-xs text-slate-500">{cp.area}</span>}
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                      <span className="text-xs font-semibold text-slate-500 block">
                        Destination Shelter
                      </span>
                      {bundle.requestId ? (
                        <>
                          <span className="font-semibold text-slate-900">
                            {shelter ? shelter.name : bundle.targetShelterId}
                          </span>
                          {shelter && (
                            <span className="block text-xs text-slate-500">{shelter.area}</span>
                          )}
                        </>
                      ) : (
                        <span className="text-rose-700 font-semibold">
                          Not assigned yet
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <DeliveryStepper bundle={bundle} />

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {!bundle.requestId && (
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => setAssigningBundle(bundle)}
                      className="flex-1 min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-white text-sm font-bold px-4"
                    >
                      {bundle.rerouteNeeded ? 'Choose new shelter' : 'Choose destination'}
                    </button>
                  )}

                  {bundle.status === 'CLAIMED' && bundle.requestId && (
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => pickupMutation.mutate(bundle.bundleId)}
                      className="flex-1 min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-white text-sm font-bold px-4"
                    >
                      {pickupMutation.isPending ? 'Updating…' : 'Mark picked up'}
                    </button>
                  )}

                  {bundle.status === 'IN_TRANSIT' && bundle.requestId && (
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => deliverMutation.mutate(bundle.bundleId)}
                      className="flex-1 min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-sm font-bold px-4"
                    >
                      {deliverMutation.isPending ? 'Completing…' : 'Mark delivered'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={anyPending}
                    onClick={() => releaseMutation.mutate(bundle.bundleId)}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-sm font-semibold px-4"
                  >
                    Release
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {completedBundles.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="text-base font-bold text-slate-800">
            Completed Deliveries ({completedBundles.length})
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {completedBundles.map((b) => {
              const shelter = b.targetShelterId ? locationMap.get(b.targetShelterId) : undefined;
              return (
                <div
                  key={b.bundleId}
                  className="rounded-2xl bg-white border border-slate-200 p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 capitalize">
                      {formatCategoryQty(b.category, b.qty)}
                    </p>
                    <p className="text-xs text-slate-500">
                      To {shelter ? shelter.name : b.targetShelterId} ·{' '}
                      {b.deliveredAt ? formatRelativeAge(b.deliveredAt) : 'Delivered'}
                    </p>
                  </div>
                  {b.receivedQty !== undefined ? (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      ✓ Confirmed ({b.receivedQty})
                    </span>
                  ) : (
                    <StatusBadge status={b.status} />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {assigningBundle && (
        <AssignSheet
          bundle={assigningBundle}
          onClose={() => setAssigningBundle(null)}
        />
      )}
    </div>
  );
}
