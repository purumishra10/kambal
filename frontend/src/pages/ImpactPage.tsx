import { Replay } from '../components/Replay';
import { useCity } from '../context/CityContext';
import { Building } from '../components/illustrations/Building';
import { KnittedPattern, AmbientGlow, Pine } from '../components/illustrations/Winter';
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
  SnowflakeIcon,
} from '../components/illustrations/WinterIcons';
import { EmptyState, ErrorAlert, formatRelativeAge, SkeletonList } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export function ImpactPage() {
  const { devUserId } = useAuth();

  const { city } = useCity();
  const impactQuery = useQuery({
    queryKey: ['impact', devUserId, city],
    queryFn: () => api.getImpact(city),
    refetchInterval: 10_000,
  });

  const locationsQuery = useQuery({
    queryKey: ['locations', 'ALL', devUserId, city],
    queryFn: () => api.getLocations(city),
  });

  const locationMap = useMemo(
    () => new Map((locationsQuery.data ?? []).map((l) => [l.locationId, l])),
    [locationsQuery.data],
  );

  const metrics = useMemo(() => {
    const impact = impactQuery.data;
    const byCategory: Record<Category, number> = {
      BLANKET: impact?.itemsDeliveredByCategory.BLANKET ?? 0,
      JACKET: impact?.itemsDeliveredByCategory.JACKET ?? 0,
      SWEATER: impact?.itemsDeliveredByCategory.SWEATER ?? 0,
      SOCKS: impact?.itemsDeliveredByCategory.SOCKS ?? 0,
      WOOLLEN_CAP: impact?.itemsDeliveredByCategory.WOOLLEN_CAP ?? 0,
    };

    const recentDeliveries = impact?.recentDeliveries ?? [];
    const shelters = new Set<string>();
    for (const item of recentDeliveries) {
      if (item.shelterId) shelters.add(item.shelterId);
    }

    const bundlesDelivered = impact?.bundlesDelivered ?? 0;
    const confirmedRatio = impact?.confirmedRatio ?? 0;
    const confirmedBundles = Math.round(confirmedRatio * bundlesDelivered);
    const confirmedPct = Math.round(confirmedRatio * 100);

    return {
      totalItems: impact?.totalItemsDelivered ?? 0,
      bundlesDelivered,
      sheltersServed: impact?.sheltersServed ?? 0,
      shelterIds: Array.from(shelters),
      activeVolunteers: impact?.activeVolunteers ?? 0,
      confirmedBundles,
      confirmedPct,
      byCategory,
      recentDeliveries,
    };
  }, [impactQuery.data]);

  const error = impactQuery.error || locationsQuery.error;
  const isLoading = impactQuery.isLoading || locationsQuery.isLoading;

  return (
    <div className="space-y-6">
      <section className="impact-sky">
        <SnowfallOverlay dense/><AmbientGlow/>
        <div className="relative">
          <p className="village-label"><SnowflakeIcon/> {city} Impact Wall <SnowflakeIcon/></p>
          <h1>Every delivery brings warmth.</h1>
          <p>Each glowing house marks a shelter reached by volunteers.</p>
          <div className="served">
            {metrics.shelterIds.map(id=><Link key={id} to={`/shelters/${id}`}>
              <Building id={id}/>{locationMap.get(id)?.name ?? id}
            </Link>)}
            {!metrics.sheltersServed && <svg aria-hidden="true" width="300" viewBox="0 0 300 142">
              <Pine x={61} y={136} scale={.68}/><Pine x={114} y={132} lit/><Pine x={198} y={136} scale={.84}/><Pine x={248} y={136} scale={.47}/>
            </svg>}
          </div>
        </div>
      </section>

      <Replay locations={locationsQuery.data??[]}/>
      {error && (
        <ErrorAlert
          error={error}
          onRetry={() => {
            void impactQuery.refetch();
            void locationsQuery.refetch();
          }}
        />
      )}

      {error && !impactQuery.data ? null : isLoading ? (
        <SkeletonList count={3} />
      ) : (
        <>
          {/* Live Animated Impact Counters */}
          <section className="impact-totals grid grid-cols-2 lg:grid-cols-4 gap-3.5">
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
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <section className="lg:col-span-5">
                <h2 className="text-2xl font-bold mb-4">Delivered donations</h2>
                <div className="quilt">
                  {CATEGORIES.map(cat=><div key={cat} data-kind={cat}>
                    <KnittedPattern/>
                    <CategoryIllustration category={cat} className="w-24"/>
                    <div><AnimatedCounter value={metrics.byCategory[cat]} className="font-display block text-3xl"/>
                    {CATEGORY_LABELS[cat]}</div>
                  </div>)}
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
                    const shelterName =
                      b.shelterName ??
                      (b.shelterId ? locationMap.get(b.shelterId)?.name ?? b.shelterId : 'Shelter');
                    const effectiveQty = b.receivedQty ?? b.qty;
                    return (
                      <li
                        key={b.bundleId}
                        className="rounded-2xl bg-ivory border border-midnight/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 rounded-xl bg-pine-soft flex items-center justify-center">
                            <CategoryIllustration category={b.category} className="w-12 h-10" />
                          </div>
                          <div>
                            <p className="font-display text-base font-bold text-midnight capitalize">
                              {formatCategoryQty(b.category, effectiveQty)}
                            </p>
                            <p className="text-xs text-midnight-muted">
                              Delivered by{' '}
                              <strong className="text-midnight">
                                {b.volunteerName || 'Volunteer'}
                              </strong>{' '}
                              to{' '}
                              <strong className="text-midnight">
                                {shelterName}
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
                            {formatRelativeAge(b.deliveredAt)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          )}

          <p className="text-xs text-midnight-muted text-center">Totals use shelter-confirmed quantities when available and delivered quantities otherwise.</p>
        </>
      )}
    </div>
  );
}
