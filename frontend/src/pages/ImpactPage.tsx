import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatCategoryQty,
  type Category,
} from '@blanket-run/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { AnimatedCounter, SnowfallOverlay } from '../components/illustrations/MotionPrimitives';
import {
  CategoryIllustration,
  CheckRibbonSvg,
  DeliveryVanIllustration,
  FestiveLightsGarland,
  PineTreeIllustration,
  ShelterHouseIllustration,
  SnowflakeIcon,
  StreetLampIllustration,
} from '../components/illustrations/WinterIcons';
import { EmptyState, ErrorAlert, formatRelativeAge, SkeletonList } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export function ImpactPage() {
  const { devUserId } = useAuth();

  const deliveredQuery = useQuery({
    queryKey: ['bundles', 'DELIVERED', 'impact', devUserId],
    queryFn: () => api.getBundles({ status: 'DELIVERED' }),
    refetchInterval: 10_000,
  });

  const locationsQuery = useQuery({
    queryKey: ['locations', 'ALL', devUserId],
    queryFn: () => api.getLocations(),
  });

  const locationMap = useMemo(
    () => new Map((locationsQuery.data ?? []).map((l) => [l.locationId, l])),
    [locationsQuery.data],
  );

  const metrics = useMemo(() => {
    const delivered = deliveredQuery.data ?? [];
    const byCategory: Record<Category, number> = {
      BLANKET: 0,
      JACKET: 0,
      SWEATER: 0,
      SOCKS: 0,
      WOOLLEN_CAP: 0,
    };

    const shelters = new Set<string>();
    const volunteers = new Set<string>();
    let totalItems = 0;
    let confirmedBundles = 0;

    for (const b of delivered) {
      const effectiveQty = b.receivedQty ?? b.qty;
      totalItems += effectiveQty;
      byCategory[b.category] += effectiveQty;
      if (b.targetShelterId) shelters.add(b.targetShelterId);
      if (b.claimedBy) volunteers.add(b.claimedBy);
      if (b.receivedQty !== undefined) confirmedBundles += 1;
    }

    const sortedRecent = [...delivered].sort((a, b) =>
      (b.deliveredAt ?? b.updatedAt).localeCompare(a.deliveredAt ?? a.updatedAt),
    );

    const maxCategoryQty = Math.max(1, ...Object.values(byCategory));
    const confirmedPct =
      delivered.length > 0 ? Math.round((confirmedBundles / delivered.length) * 100) : 0;

    return {
      totalItems,
      bundlesDelivered: delivered.length,
      sheltersServed: shelters.size,
      activeVolunteers: volunteers.size,
      confirmedBundles,
      confirmedPct,
      byCategory,
      maxCategoryQty,
      recentDeliveries: sortedRecent,
    };
  }, [deliveredQuery.data]);

  const error = deliveredQuery.error || locationsQuery.error;
  const isLoading = deliveredQuery.isLoading || locationsQuery.isLoading;

  return (
    <div className="space-y-6">
      {/* Celebratory Community Winter Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-midnight text-ivory p-6 sm:p-8 shadow-storybook-hover border border-frost/15">
        <SnowfallOverlay />
        <div className="pointer-events-none absolute top-0 inset-x-0">
          <FestiveLightsGarland className="w-full h-6 opacity-85" />
        </div>

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6 pt-2">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-gold/20 border border-amber-gold/40 px-3 py-1 text-xs font-bold text-amber-gold">
              <SnowflakeIcon className="w-3.5 h-3.5" />
              Community Impact Wall
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ivory">
              Every delivered bundle warms a winter night.
            </h1>
            <p className="text-sm text-frost/90 leading-relaxed">
              Verified winter donations carried by volunteers from neighborhood hubs straight to
              Delhi’s night shelters.
            </p>
          </div>

          <div className="flex items-end gap-3 shrink-0 self-start md:self-center">
            <PineTreeIllustration className="w-10 h-12" />
            <StreetLampIllustration className="w-9 h-14" />
            <ShelterHouseIllustration className="w-16 h-16" />
          </div>
        </div>
      </section>

      {error && (
        <ErrorAlert
          error={error}
          onRetry={() => {
            void deliveredQuery.refetch();
            void locationsQuery.refetch();
          }}
        />
      )}

      {isLoading ? (
        <SkeletonList count={3} />
      ) : (
        <>
          {/* Live Animated Impact Counters */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl bg-ivory-paper border border-pine/25 p-5 shadow-storybook">
              <p className="text-xs font-bold uppercase tracking-wider text-midnight-muted">
                Items Delivered
              </p>
              <p className="font-display text-4xl font-bold text-pine mt-2">
                <AnimatedCounter value={metrics.totalItems} />
              </p>
              <p className="text-xs text-midnight-muted mt-1">
                Across {metrics.bundlesDelivered}{' '}
                {metrics.bundlesDelivered === 1 ? 'completed run' : 'completed runs'}
              </p>
            </div>

            <div className="rounded-2xl bg-ivory-paper border border-midnight/12 p-5 shadow-storybook">
              <p className="text-xs font-bold uppercase tracking-wider text-midnight-muted">
                Shelters Served
              </p>
              <p className="font-display text-4xl font-bold text-midnight mt-2">
                <AnimatedCounter value={metrics.sheltersServed} />
              </p>
              <p className="text-xs text-midnight-muted mt-1">Night shelters warmed</p>
            </div>

            <div className="rounded-2xl bg-ivory-paper border border-midnight/12 p-5 shadow-storybook">
              <p className="text-xs font-bold uppercase tracking-wider text-midnight-muted">
                Active Volunteers
              </p>
              <p className="font-display text-4xl font-bold text-midnight mt-2">
                <AnimatedCounter value={metrics.activeVolunteers} />
              </p>
              <p className="text-xs text-midnight-muted mt-1">Neighbors who delivered</p>
            </div>

            <div className="rounded-2xl bg-ivory-paper border border-amber-gold/55 p-5 shadow-storybook">
              <p className="text-xs font-bold uppercase tracking-wider text-midnight-muted">
                Receipt Confirmed
              </p>
              <p className="font-display text-4xl font-bold text-amber-gold-dark mt-2">
                <AnimatedCounter value={metrics.confirmedPct} suffix="%" />
              </p>
              <div className="mt-2 h-2 w-full rounded-full bg-frost overflow-hidden">
                <div
                  style={{ width: `${metrics.confirmedPct}%` }}
                  className="h-full bg-pine rounded-full transition-all duration-700"
                />
              </div>
              <p className="text-[11px] text-midnight-muted mt-1">
                {metrics.confirmedBundles} of {metrics.bundlesDelivered} verified by shelter
              </p>
            </div>
          </section>

          {metrics.bundlesDelivered === 0 ? (
            <EmptyState
              illustration={<DeliveryVanIllustration className="w-16 h-16" />}
              title="Ready for tonight’s first winter delivery"
              description="No bundles have been marked delivered yet in this live session. Claim a bundle from the Pickup Board and complete a run to watch the Impact Wall light up."
              action={
                <Link
                  to="/pickups"
                  className="min-h-[44px] inline-flex items-center rounded-xl bg-pine hover:bg-pine-dark px-5 text-sm font-bold text-ivory transition-colors"
                >
                  Start First Delivery →
                </Link>
              }
            />
          ) : (
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Category Breakdown */}
              <section className="lg:col-span-5 rounded-3xl bg-ivory-paper border border-midnight/12 shadow-storybook p-5 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-midnight">
                    Warmth Delivered by Category
                  </h2>
                  <p className="text-xs text-midnight-muted">
                    Actual delivered item totals from completed bundles.
                  </p>
                </div>

                <div className="space-y-3.5">
                  {CATEGORIES.map((cat) => {
                    const qty = metrics.byCategory[cat];
                    const widthPct = qty > 0 ? Math.max(8, (qty / metrics.maxCategoryQty) * 100) : 0;
                    return (
                      <div key={cat} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs sm:text-sm">
                          <span className="inline-flex items-center gap-2 font-bold text-midnight">
                            <CategoryIllustration category={cat} className="w-6 h-6" />
                            {CATEGORY_LABELS[cat]}
                          </span>
                          <span className="font-display text-base font-bold text-pine">{qty}</span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-frost overflow-hidden">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-pine transition-all duration-700"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Recent Deliveries Feed */}
              <section className="lg:col-span-7 rounded-3xl bg-ivory-paper border border-midnight/12 shadow-storybook p-5 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-midnight">
                    Recent Winter Deliveries
                  </h2>
                  <p className="text-xs text-midnight-muted">
                    Live feed of completed shelter drop-offs.
                  </p>
                </div>

                <ul className="space-y-3">
                  {metrics.recentDeliveries.slice(0, 12).map((b) => {
                    const shelter = b.targetShelterId
                      ? locationMap.get(b.targetShelterId)
                      : undefined;
                    const effectiveQty = b.receivedQty ?? b.qty;
                    return (
                      <li
                        key={b.bundleId}
                        className="rounded-2xl bg-ivory border border-midnight/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 rounded-xl bg-pine-soft flex items-center justify-center">
                            <CategoryIllustration category={b.category} className="w-8 h-8" />
                          </div>
                          <div>
                            <p className="font-display text-base font-bold text-midnight capitalize">
                              {formatCategoryQty(b.category, effectiveQty)}
                            </p>
                            <p className="text-xs text-midnight-muted">
                              Delivered by{' '}
                              <strong className="text-midnight">
                                {b.claimedByName || 'Volunteer'}
                              </strong>{' '}
                              to{' '}
                              <strong className="text-midnight">
                                {shelter?.name ?? b.targetShelterId ?? 'Shelter'}
                              </strong>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {b.receivedQty !== undefined && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-pine-soft border border-pine/25 px-2.5 py-0.5 text-[11px] font-bold text-pine-dark">
                              <CheckRibbonSvg className="w-3.5 h-3.5" />
                              Confirmed
                            </span>
                          )}
                          <span className="text-xs text-midnight-muted">
                            {formatRelativeAge(b.deliveredAt ?? b.updatedAt)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          )}

          <p className="text-[11px] text-midnight-muted/80 text-center">
            Live figures computed directly from backend delivery records (<code>GET /bundles?status=DELIVERED</code>)
            since a dedicated <code>/impact</code> summary route is not exposed on the backend API.
          </p>
        </>
      )}
    </div>
  );
}
