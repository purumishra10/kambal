import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatCategoryQty,
  type Category,
  type SurgeInfo,
} from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api';
import { RequestProgressBar } from '../components/RequestProgressBar';
import {
  EmptyState,
  ErrorAlert,
  formatRelativeAge,
  RoleBadge,
  SkeletonList,
  StatusBadge,
  SurgeBadge,
  UrgencyChip,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function HomePage({
  surgeList,
  adminExtraControls,
}: {
  surgeList?: SurgeInfo[];
  adminExtraControls?: React.ReactNode;
}) {
  const { devUserId, user, authMode } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const summaryQuery = useQuery({
    queryKey: ['inventory-summary', devUserId],
    queryFn: () => api.getInventorySummary(),
  });

  const openRequestsQuery = useQuery({
    queryKey: ['requests', 'OPEN', devUserId],
    queryFn: () => api.getRequests({ status: 'OPEN' }),
  });

  const sheltersQuery = useQuery({
    queryKey: ['locations', 'SHELTER', devUserId],
    queryFn: () => api.getLocations('SHELTER'),
  });

  const myBundlesQuery = useQuery({
    queryKey: ['bundles', 'mine', devUserId],
    queryFn: () => api.getBundles({ mine: true }),
    enabled: Boolean(user && (user.role === 'VOLUNTEER' || user.role === 'ADMIN')),
  });

  const activityQuery = useQuery({
    queryKey: ['activity', devUserId],
    queryFn: () => api.getActivity(8),
  });

  const resetDemoMutation = useMutation({
    mutationFn: () => api.resetDemo(),
    onSuccess: (res) => {
      showToast(res.message, 'success');
      void queryClient.invalidateQueries();
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const sweepMutation = useMutation({
    mutationFn: () => api.runSweep(),
    onSuccess: (res) => {
      showToast(`Sweep complete: ${res.sweptCount} expired claims released.`, 'info');
      void queryClient.invalidateQueries();
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const invariantsMutation = useMutation({
    mutationFn: () => api.getInvariants(),
    onSuccess: (report) => {
      if (report.ok) {
        showToast(
          `Invariants clean (${report.counts.bundles} bundles, ${report.counts.requests} requests verified).`,
          'success',
        );
      } else {
        showToast(`Found ${report.violations.length} invariant violations!`, 'error');
      }
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  const stockTotals = useMemo(() => {
    const totals: Record<Category, { qty: number; bundles: number }> = {
      BLANKET: { qty: 0, bundles: 0 },
      JACKET: { qty: 0, bundles: 0 },
      SWEATER: { qty: 0, bundles: 0 },
      SOCKS: { qty: 0, bundles: 0 },
      WOOLLEN_CAP: { qty: 0, bundles: 0 },
    };

    for (const cp of summaryQuery.data ?? []) {
      for (const cat of CATEGORIES) {
        const entry = cp.byCategory[cat];
        if (entry) {
          totals[cat].qty += entry.qty;
          totals[cat].bundles += entry.bundleCount;
        }
      }
    }
    return totals;
  }, [summaryQuery.data]);

  const shelterMap = useMemo(() => {
    return new Map((sheltersQuery.data ?? []).map((s) => [s.locationId, s]));
  }, [sheltersQuery.data]);

  const surgeMap = useMemo(() => {
    return new Map((surgeList ?? []).map((s) => [s.locationId, s]));
  }, [surgeList]);

  const myActiveBundles = (myBundlesQuery.data ?? []).filter(
    (b) => b.status === 'CLAIMED' || b.status === 'IN_TRANSIT',
  );
  const rerouteCount = myActiveBundles.filter((b) => b.rerouteNeeded).length;

  return (
    <div className="space-y-6">
      {/* Role-aware Hero Card */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-sky-900 text-white p-5 sm:p-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-sky-300 font-semibold">
                Winter Shelter Dispatch
              </span>
              {user && <RoleBadge role={user.role} />}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {user ? `Welcome, ${user.name}` : 'Blanket Run'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-xl">
              {user?.role === 'COLLECTION_ADMIN'
                ? 'Log sorted blanket and winter clothing bundles at your collection hub so volunteers can dispatch them immediately.'
                : user?.role === 'SHELTER_COORD'
                  ? 'Keep your shelter’s live winter needs up to date and confirm incoming volunteer deliveries.'
                  : 'Turn donated blankets and winter jackets into verified shelter deliveries—with zero double claims or wasted trips.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(user?.role === 'VOLUNTEER' || user?.role === 'ADMIN') && (
              <Link
                to="/pickups"
                className="min-h-[44px] inline-flex items-center rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-4 shadow-sm"
              >
                Browse Pickup Board →
              </Link>
            )}
            {user?.role === 'COLLECTION_ADMIN' && user.locationIds[0] && (
              <Link
                to={`/collection-points/${user.locationIds[0]}`}
                className="min-h-[44px] inline-flex items-center rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-4 shadow-sm"
              >
                Manage My Hub →
              </Link>
            )}
            {user?.role === 'SHELTER_COORD' && user.locationIds[0] && (
              <Link
                to={`/shelters/${user.locationIds[0]}`}
                className="min-h-[44px] inline-flex items-center rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm px-4 shadow-sm"
              >
                Manage My Shelter →
              </Link>
            )}
            <Link
              to="/map"
              className="min-h-[44px] inline-flex items-center rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm px-4"
            >
              🗺 Open Live Map
            </Link>
          </div>
        </div>

        {(user?.role === 'ADMIN' || authMode === 'dev') && (
          <div className="mt-4 pt-4 border-t border-white/15 flex flex-wrap items-center gap-2">
            <span className="text-xs text-sky-200 font-medium mr-1">Demo & Admin Controls:</span>
            <button
              type="button"
              disabled={resetDemoMutation.isPending}
              onClick={() => resetDemoMutation.mutate()}
              className="min-h-[38px] rounded-lg bg-white/10 hover:bg-white/20 px-3 text-xs font-semibold text-white disabled:opacity-50"
            >
              {resetDemoMutation.isPending ? 'Resetting…' : 'Reset Demo Seed'}
            </button>
            {user?.role === 'ADMIN' && (
              <>
                <button
                  type="button"
                  disabled={sweepMutation.isPending}
                  onClick={() => sweepMutation.mutate()}
                  className="min-h-[38px] rounded-lg bg-white/10 hover:bg-white/20 px-3 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Run Claim Sweep
                </button>
                <button
                  type="button"
                  disabled={invariantsMutation.isPending}
                  onClick={() => invariantsMutation.mutate()}
                  className="min-h-[38px] rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 px-3 text-xs font-semibold text-emerald-100 disabled:opacity-50"
                >
                  Verify Stock Invariants
                </button>
              </>
            )}
            {adminExtraControls}
          </div>
        )}
      </section>

      {/* Active deliveries alert / quick card */}
      {myActiveBundles.length > 0 && (
        <section
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            rerouteCount > 0
              ? 'bg-rose-50 border-rose-300'
              : 'bg-sky-50 border-sky-200'
          }`}
        >
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              My Active Deliveries ({myActiveBundles.length})
            </h2>
            {rerouteCount > 0 ? (
              <p className="text-xs sm:text-sm font-semibold text-rose-800">
                ⚠ {rerouteCount} bundle needs a new shelter destination after a mid-route need
                reduction.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2 pt-0.5">
                {myActiveBundles.map((b) => (
                  <span
                    key={b.bundleId}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-sky-200 px-2.5 py-1 text-xs font-medium text-slate-800"
                  >
                    {formatCategoryQty(b.category, b.qty)} · <StatusBadge status={b.status} />
                  </span>
                ))}
              </div>
            )}
          </div>
          <Link
            to="/my"
            className={`min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-xl px-4 text-sm font-bold text-white ${
              rerouteCount > 0 ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-700 hover:bg-sky-800'
            }`}
          >
            {rerouteCount > 0 ? 'Reroute Now →' : 'Open My Deliveries →'}
          </Link>
        </section>
      )}

      {/* Available Stock by Category */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Available Stock by Category</h2>
          <Link
            to="/collection-points"
            className="text-xs sm:text-sm font-semibold text-sky-700 hover:underline"
          >
            {(summaryQuery.data ?? []).length} Collection Points →
          </Link>
        </div>

        {summaryQuery.error && (
          <ErrorAlert error={summaryQuery.error} onRetry={() => void summaryQuery.refetch()} />
        )}

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {CATEGORIES.map((cat) => {
            const entry = stockTotals[cat];
            return (
              <Link
                key={cat}
                to="/pickups"
                className="rounded-2xl bg-white border border-slate-200 p-4 hover:border-sky-300 transition-colors"
              >
                <span className="text-xs font-semibold text-slate-500 block">
                  {CATEGORY_LABELS[cat]}
                </span>
                <span className="text-2xl font-extrabold text-slate-900 mt-1 block">
                  {entry.qty}
                </span>
                <span className="text-xs text-slate-500">
                  {entry.bundles} unclaimed {entry.bundles === 1 ? 'bundle' : 'bundles'}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Two-column Open Shelter Needs & Recent Activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Open Shelter Needs</h2>
            <Link
              to="/shelters"
              className="text-xs sm:text-sm font-semibold text-sky-700 hover:underline"
            >
              All Shelters →
            </Link>
          </div>

          {openRequestsQuery.error && (
            <ErrorAlert
              error={openRequestsQuery.error}
              onRetry={() => void openRequestsQuery.refetch()}
            />
          )}

          {openRequestsQuery.isLoading ? (
            <SkeletonList count={3} />
          ) : (openRequestsQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="No open shelter needs right now"
              description="Click 'Reset Demo Seed' above to load the winter shelter scenario, or post a new shelter need."
            />
          ) : (
            <div className="grid gap-3">
              {(openRequestsQuery.data ?? []).slice(0, 6).map((req) => {
                const shelter = shelterMap.get(req.shelterId);
                const surge = surgeMap.get(req.shelterId);
                return (
                  <Link
                    key={req.requestId}
                    to={`/shelters/${req.shelterId}`}
                    className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5 hover:border-sky-300 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">
                          {shelter ? shelter.name : req.shelterId} ·{' '}
                          <span className="text-sky-800">{CATEGORY_LABELS[req.category]}</span>
                        </h3>
                        {shelter && <p className="text-xs text-slate-500">{shelter.area}</p>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <SurgeBadge
                          level={surge?.level ?? req.surgeLevel}
                          minC={surge?.overrideMinC ?? surge?.forecastMinC}
                        />
                        <UrgencyChip
                          urgency={req.effectiveUrgency ?? req.urgency}
                          escalatedFrom={req.urgency}
                        />
                      </div>
                    </div>
                    <RequestProgressBar req={req} />
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Live Dispatch Feed</h2>
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            {(activityQuery.data ?? []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No recent activity yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {(activityQuery.data ?? []).map((act) => (
                  <li key={act.sk} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-xs text-slate-800 leading-snug">{act.summary}</p>
                    {act.createdAt && (
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeAge(act.createdAt)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
