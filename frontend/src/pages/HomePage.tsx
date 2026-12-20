import { cityOf } from '@blanket-run/shared';
import { useCity } from '../context/CityContext';
import { KnittedPattern, AmbientGlow } from '../components/illustrations/Winter';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatCategoryQty,
  type Category,
  type ShelterRequest,
  type SurgeInfo,
} from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api';
import { AnimatedCounter } from '../components/illustrations/MotionPrimitives';
import {
  AlertBeaconSvg,
  CategoryIllustration,
  DeliveryVanIllustration,
  DonationBoxIllustration,
  RouteCompassSvg,
  ShelterHouseIllustration,
  SnowflakeIcon,
} from '../components/illustrations/WinterIcons';
import { WinterNeighborhoodScene } from '../components/illustrations/WinterNeighborhoodScene';
import { NeighborhoodMap } from '../components/map/MapPanel';
import { DemoTraceStudio } from '../components/DemoTraceStudio';
import { RequestProgressBar } from '../components/RequestProgressBar';
import {
  EmptyState,
  ErrorAlert,
  formatRelativeAge,
  SkeletonList,
  StatusBadge,
  SurgeBadge,
  UrgencyChip,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { canViewCommandCenter } from '../lib/commandCenter';

export function HomePage({
  surgeList,
  adminExtraControls,
}: {
  surgeList?: SurgeInfo[];
  adminExtraControls?: React.ReactNode;
}) {
  const { devUserId, user, authMode } = useAuth();
  const [heat, setHeat] = React.useState(true);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const { city } = useCity();
  const summaryQuery = useQuery({
    queryKey: ['inventory-summary', devUserId, city],
    queryFn: () => api.getInventorySummary(city),
    refetchInterval: 15_000,
  });

  const openRequestsQuery = useQuery({
    queryKey: ['requests', 'OPEN', devUserId, city],
    queryFn: () => api.getRequests({ status: 'OPEN' }, city),
    refetchInterval: 15_000,
  });

  const locationsQuery = useQuery({
    queryKey: ['locations', 'ALL', devUserId, city],
    queryFn: () => api.getLocations(city),
  });

  const claimedBundlesQuery = useQuery({
    queryKey: ['bundles', 'CLAIMED', devUserId, city],
    queryFn: () => api.getBundles({ status: 'CLAIMED' }, city),
    refetchInterval: 15_000,
  });

  const inTransitBundlesQuery = useQuery({
    queryKey: ['bundles', 'IN_TRANSIT', devUserId, city],
    queryFn: () => api.getBundles({ status: 'IN_TRANSIT' }, city),
    refetchInterval: 15_000,
  });

  const myBundlesQuery = useQuery({
    queryKey: ['bundles', 'mine', devUserId],
    queryFn: () => api.getBundles({ mine: true }),
    enabled: Boolean(user && (user.role === 'VOLUNTEER' || user.role === 'ADMIN')),
    refetchInterval: 10_000,
  });

  const activityQuery = useQuery({
    queryKey: ['activity', devUserId, city],
    queryFn: () => api.getActivity(8, city),
    refetchInterval: 15_000,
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
          `Invariants verified clean (${report.counts.bundles} bundles, ${report.counts.requests} requests).`,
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

  const totalAvailableItems = useMemo(
    () => (summaryQuery.data ?? []).reduce((sum, cp) => sum + cp.totalAvailableQty, 0),
    [summaryQuery.data],
  );

  const openRequests = openRequestsQuery.data ?? [];
  const totalOpenNeedItems = useMemo(
    () => openRequests.reduce((sum, r) => sum + Math.max(0, r.qtyOpen), 0),
    [openRequests],
  );
  const urgentRequestsCount = useMemo(
    () =>
      openRequests.filter(
        (r) => (r.effectiveUrgency ?? r.urgency) === 'HIGH' && r.qtyOpen > 0,
      ).length,
    [openRequests],
  );
  const activeDeliveriesCount =
    (claimedBundlesQuery.data?.length ?? 0) + (inTransitBundlesQuery.data?.length ?? 0);

  const allLocations = locationsQuery.data ?? [];
  const managedId = allLocations.find(loc => user?.locationIds.includes(loc.locationId))?.locationId;
  const shelterMap = useMemo(
    () => new Map(allLocations.filter((l) => l.type === 'SHELTER').map((s) => [s.locationId, s])),
    [allLocations],
  );
  const summaryByCp = useMemo(
    () => new Map((summaryQuery.data ?? []).map((item) => [item.collectionPointId, item])),
    [summaryQuery.data],
  );
  const requestsByShelter = useMemo(() => {
    const map = new Map<string, ShelterRequest[]>();
    for (const req of openRequests) {
      const list = map.get(req.shelterId) ?? [];
      list.push(req);
      map.set(req.shelterId, list);
    }
    return map;
  }, [openRequests]);
  const surgeMap = useMemo(
    () => new Map((surgeList ?? []).map((s) => [s.locationId, s])),
    [surgeList],
  );
  const isColdNightSurge = (surgeList ?? []).some((s) => s.level === 'COLD_NIGHT');

  const myActiveBundles = (myBundlesQuery.data ?? []).filter(
    (b) => b.status === 'CLAIMED' || b.status === 'IN_TRANSIT',
  );
  const rerouteCount = myActiveBundles.filter((b) => b.rerouteNeeded).length;

  return (
    <>
      <section className="hero" onPointerMove={event=>{
        if(event.pointerType==='mouse' && !matchMedia('(prefers-reduced-motion: reduce)').matches){
          event.currentTarget.style.setProperty('--wind', (event.clientX/window.innerWidth-.5)*24+'px');
        }
      }} onPointerLeave={event=>event.currentTarget.style.setProperty('--wind','0px')}>
        <WinterNeighborhoodScene surgeActive={isColdNightSurge}/>
        <div className="hero-copy">
          <p className="village-label"><SnowflakeIcon/> {city} Night Shelter Network <SnowflakeIcon/></p>
          <h1>A little warmth<br/><em>goes a long way.</em></h1>
          <p className="hero-intro">{user?.role === 'COLLECTION_ADMIN'
            ? 'Sort and log winter donations for volunteers to collect.'
            : user?.role === 'SHELTER_COORD'
              ? 'Update your shelter’s needs and confirm incoming deliveries.'
              : 'Bring blankets and winter clothing from local collection points to ' + city + '’s night shelters.'}</p>
          <div className="hero-actions">
            <Link to="/pickups">Find a pickup <span aria-hidden="true">→</span></Link>
            <Link to="/shelters">View shelters</Link>
            <Link to="/my">My deliveries {myActiveBundles.length > 0 && <b>({myActiveBundles.length})</b>}</Link>
              {user?.role === 'COLLECTION_ADMIN' && managedId && (
                <Link
                  to={`/collection-points/${managedId}`}
                  className="min-h-[48px] inline-flex items-center justify-center rounded-xl bg-ivory text-midnight hover:bg-frost-light font-bold text-sm px-4 transition-colors"
                >
                  Manage My Hub →
                </Link>
              )}
              {user?.role === 'SHELTER_COORD' && managedId && (
                <Link
                  to={`/shelters/${managedId}`}
                  className="min-h-[48px] inline-flex items-center justify-center rounded-xl bg-ivory text-midnight hover:bg-frost-light font-bold text-sm px-4 transition-colors"
                >
                  Manage My Shelter →
                </Link>
              )}
          </div>
        </div>
      </section>
      <div className="home-body space-y-7 mx-auto max-w-6xl px-3 sm:px-6">
      {/* Active deliveries / Reroute callout */}
      {myActiveBundles.length > 0 && (
        <section
          className={`rounded-3xl border-2 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-storybook ${
            rerouteCount > 0
              ? 'bg-cranberry-soft border-cranberry animate-reroute-pulse'
              : 'bg-ivory-paper border-pine/30'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="shrink-0">
              {rerouteCount > 0 ? (
                <div className="h-11 w-11 rounded-2xl bg-cranberry text-ivory flex items-center justify-center">
                  <AlertBeaconSvg className="w-6 h-6" />
                </div>
              ) : (
                <DeliveryVanIllustration className="w-12 h-12" />
              )}
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-midnight">
                Your Active Deliveries ({myActiveBundles.length}) · All cities
              </h2>
              {rerouteCount > 0 ? (
                <p className="text-xs sm:text-sm font-semibold text-cranberry-dark">
                  {rerouteCount} {rerouteCount === 1 ? 'bundle requires' : 'bundles require'} a new
                  shelter destination after a shelter reduced its need.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {myActiveBundles.map((b) => (
                    <Link
                      to={'/live?bundle=' + b.bundleId}
                      key={b.bundleId}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-ivory border border-midnight/12 px-2.5 py-1 text-xs font-semibold text-midnight"
                    >
                      {cityOf(b)} · {formatCategoryQty(b.category, b.qty)} · <StatusBadge status={b.status} /> →
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
          <Link
            to="/my"
            className={`min-h-[44px] shrink-0 inline-flex items-center justify-center rounded-xl px-5 text-sm font-bold text-ivory shadow-sm transition-colors ${
              rerouteCount > 0
                ? 'bg-cranberry hover:bg-cranberry-dark'
                : 'bg-pine hover:bg-pine-dark'
            }`}
          >
            {rerouteCount > 0 ? 'Reroute Now →' : 'Open My Deliveries →'}
          </Link>
        </section>
      )}

      {/* Live Backend Metrics Grid (Zero hardcoded stats) */}
      <section aria-label="Live community logistics metrics" className="stats grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Link
          to="/pickups"
          className="group rounded-2xl bg-ivory-paper border border-midnight/10 p-4 sm:p-5 shadow-storybook hover:shadow-storybook-hover hover:border-pine/40 transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-midnight-muted">
              Available Items
            </span>
            <DonationBoxIllustration className="w-9 h-9 transition-transform group-hover:-translate-y-0.5" />
          </div>
          <p className="font-display text-3xl sm:text-4xl font-bold text-pine mt-2">
            <AnimatedCounter value={totalAvailableItems} />
          </p>
          <p className="text-xs text-midnight-muted mt-1">
            Ready at {(summaryQuery.data ?? []).length} collection hubs
          </p>
        </Link>

        <Link
          to="/shelters"
          className="group rounded-2xl bg-ivory-paper border border-midnight/10 p-4 sm:p-5 shadow-storybook hover:shadow-storybook-hover hover:border-amber-gold transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-midnight-muted">
              Open Shelter Needs
            </span>
            <ShelterHouseIllustration className="w-9 h-9 transition-transform group-hover:-translate-y-0.5" />
          </div>
          <p className="font-display text-3xl sm:text-4xl font-bold text-midnight mt-2">
            <AnimatedCounter value={totalOpenNeedItems} />
          </p>
          <p className="text-xs text-midnight-muted mt-1">
            Items across {openRequests.length} open requests
          </p>
        </Link>

        <Link
          to={canViewCommandCenter(user?.role) ? '/command-center' : '/my'}
          className="group rounded-2xl bg-ivory-paper border border-midnight/10 p-4 sm:p-5 shadow-storybook hover:shadow-storybook-hover hover:border-pine/40 transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-midnight-muted">
              Citywide Active Deliveries
            </span>
            <DeliveryVanIllustration className="w-9 h-9 transition-transform group-hover:-translate-y-0.5" />
          </div>
          <p className="font-display text-3xl sm:text-4xl font-bold text-midnight mt-2">
            <AnimatedCounter value={activeDeliveriesCount} />
          </p>
          <p className="text-xs text-midnight-muted mt-1">
            {inTransitBundlesQuery.data?.length ?? 0} in transit · {claimedBundlesQuery.data?.length ?? 0}{' '}
            claimed · {canViewCommandCenter(user?.role) ? 'Command Center' : 'View mine'} →
          </p>
        </Link>

        <Link
          to="/shelters"
          className={`group rounded-2xl border p-4 sm:p-5 shadow-storybook hover:shadow-storybook-hover transition-all ${
            urgentRequestsCount > 0
              ? 'bg-cranberry-soft/65 border-cranberry/35 hover:border-cranberry'
              : 'bg-ivory-paper border-midnight/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-cranberry-dark">
              Urgent Requests
            </span>
            <span className="h-9 w-9 rounded-xl bg-cranberry/15 text-cranberry flex items-center justify-center">
              <AlertBeaconSvg className="w-5 h-5" />
            </span>
          </div>
          <p className="font-display text-3xl sm:text-4xl font-bold text-cranberry mt-2">
            <AnimatedCounter value={urgentRequestsCount} />
          </p>
          <p className="text-xs text-midnight-muted mt-1">
            High-priority shelter needs tonight
          </p>
        </Link>
      </section>

      {/* Available Stock by Category */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-midnight">
              Browse donations
            </h2>
            <p className="text-xs sm:text-sm text-midnight-muted">
              Choose a category to see available pickups.
            </p>
          </div>
          <Link
            to="/collection-points"
            className="min-h-[44px] inline-flex items-center text-xs sm:text-sm font-bold text-pine hover:text-pine-dark underline decoration-pine/30 underline-offset-4"
          >
            All {(summaryQuery.data ?? []).length} Hubs →
          </Link>
        </div>

        {summaryQuery.error && (
          <ErrorAlert error={summaryQuery.error} onRetry={() => void summaryQuery.refetch()} />
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {CATEGORIES.map((cat) => {
            const entry = stockTotals[cat];
            return (
              <Link
                key={cat}
                to={`/pickups?category=${cat}`}
                className="goods-card"
                data-kind={cat}
              >
                <KnittedPattern/><AmbientGlow/>
                <CategoryIllustration category={cat} className="stock-art"/>
                <h3 className="font-display">{CATEGORY_LABELS[cat]}</h3>
                <span><AnimatedCounter value={entry.qty}/> items · {entry.bundles} {entry.bundles===1?'bundle':'bundles'}</span>
                <b aria-hidden="true">↗</b>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Interactive Map Preview + Live Dispatch Feed */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-midnight">
                Live Winter Neighborhood Map
              </h2>
              <p className="text-xs text-midnight-muted">
                {heat ? 'Darker shades show more unmet needs.' : 'House pins mark shelters.'} Green pins mark donation hubs.
              </p>
            </div>
            <Link
              to={heat ? '/map' : '/map?layer=pins'}
              className="min-h-[44px] shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-midnight hover:bg-midnight-soft text-ivory text-xs font-bold px-3.5 transition-colors"
            >
              <RouteCompassSvg className="w-4 h-4 text-amber-gold" />
              <span>Full Map →</span>
            </Link>
          </div>

          {locationsQuery.isLoading ? (
            <div className="h-[310px] rounded-2xl bg-frost/60 animate-pulse border border-midnight/10" />
          ) : (
            <NeighborhoodMap
              heat={heat}
              onToggle={() => setHeat(value => !value)}
              loading={openRequestsQuery.isPending}
              failed={openRequestsQuery.isError}
              locations={allLocations}
              summaryByCp={summaryByCp}
              requestsByShelter={requestsByShelter}
              surgeByShelter={surgeMap}
              heightClass="h-[350px] sm:h-[310px]"
              interactive={false}
            />
          )}
        </section>

        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-midnight">Live Dispatch Feed</h2>
            <Link
              to="/impact"
              className="text-xs font-bold text-pine hover:underline underline-offset-4"
            >
              Impact Wall →
            </Link>
          </div>

          <div className="rounded-2xl bg-ivory-paper border border-midnight/10 shadow-storybook p-4 h-[310px] lg:h-[358px] overflow-y-auto">
            {(activityQuery.data ?? []).length === 0 ? (
              <p className="text-xs text-midnight-muted py-12 text-center">
                No dispatch activity logged yet.
              </p>
            ) : (
              <ul className="divide-y divide-midnight/10">
                {(activityQuery.data ?? []).map((act) => (
                  <li key={act.sk} className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                        act.type === 'BUNDLE_DELIVERED' || act.type === 'DELIVERY_CONFIRMED'
                          ? 'bg-pine'
                          : act.type === 'BUNDLE_REROUTE_NEEDED'
                            ? 'bg-cranberry'
                            : 'bg-amber-gold'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm text-midnight leading-snug">{act.summary}</p>
                      {act.createdAt && (
                        <span className="text-[11px] text-midnight-muted">
                          {formatRelativeAge(act.createdAt)}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Urgent Open Shelter Needs */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-midnight">
              Shelters Needing Warmth Tonight
            </h2>
            <p className="text-xs sm:text-sm text-midnight-muted">
              Sorted by live Cold-Night Surge status and highest urgency.
            </p>
          </div>
          <Link
            to="/shelters"
            className="min-h-[44px] inline-flex items-center text-xs sm:text-sm font-bold text-pine hover:text-pine-dark underline decoration-pine/30 underline-offset-4"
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
        ) : openRequests.length === 0 ? (
          <EmptyState
            illustration={<ShelterHouseIllustration className="w-14 h-14" />}
            title="All shelter needs are currently covered"
            description="Reset the demo seed above to load the winter scenario, or post a new shelter need as a Shelter Coordinator."
          />
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {openRequests.slice(0, 6).map((req) => {
              const shelter = shelterMap.get(req.shelterId);
              const surge = surgeMap.get(req.shelterId);
              const isUrgent = (req.effectiveUrgency ?? req.urgency) === 'HIGH';
              return (
                <Link
                  key={req.requestId}
                  to={`/shelters/${req.shelterId}`}
                  className={`rounded-2xl bg-ivory-paper border p-4 sm:p-5 space-y-3 shadow-storybook hover:shadow-storybook-hover transition-all ${
                    isUrgent
                      ? 'border-cranberry/35 hover:border-cranberry'
                      : 'border-midnight/10 hover:border-pine/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3">
                      <div className="h-11 w-11 shrink-0 rounded-2xl bg-frost-light border border-frost-deep flex items-center justify-center">
                        <CategoryIllustration category={req.category} className="w-8 h-8" />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-midnight leading-snug">
                          {shelter ? shelter.name : req.shelterId}
                        </h3>
                        <p className="text-xs font-semibold text-pine">
                          {CATEGORY_LABELS[req.category]}
                          {shelter ? ` · ${shelter.area}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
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
        {(user?.role === 'ADMIN' || authMode === 'dev') && (
          <details className="admin-tools"><summary>Demo &amp; dispatch controls</summary><div className="flex flex-wrap gap-2 py-3">

            <button
              type="button"
              disabled={resetDemoMutation.isPending}
              onClick={() => resetDemoMutation.mutate()}
              className="min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 border border-frost/20 px-3.5 text-xs font-semibold text-ivory disabled:opacity-50 transition-colors"
            >
              {resetDemoMutation.isPending ? 'Resetting…' : 'Reset Demo Seed'}
            </button>
            {user?.role === 'ADMIN' && (
              <>
                <button
                  type="button"
                  disabled={sweepMutation.isPending}
                  onClick={() => sweepMutation.mutate()}
                  className="min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 border border-frost/20 px-3.5 text-xs font-semibold text-ivory disabled:opacity-50 transition-colors"
                >
                  Run Claim Sweep
                </button>
                <button
                  type="button"
                  disabled={invariantsMutation.isPending}
                  onClick={() => invariantsMutation.mutate()}
                  className="min-h-[40px] rounded-xl bg-pine/80 hover:bg-pine border border-frost/20 px-3.5 text-xs font-semibold text-ivory disabled:opacity-50 transition-colors"
                >
                  Verify Stock Invariants
                </button>
              </>
            )}
            {adminExtraControls}
          </div>
          <DemoTraceStudio />
          </details>
        )}
      </div>
    </>
  );
}
