import { CATEGORIES, CATEGORY_LABELS } from '@blanket-run/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import {
  CategoryIllustration,
  ClockSvg,
  DonationBoxIllustration,
  MapPinSvg,
} from '../components/illustrations/WinterIcons';
import { EmptyState, ErrorAlert, SkeletonList } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export function CollectionPointsPage() {
  const { devUserId, canManageCollectionPoint } = useAuth();

  const locationsQuery = useQuery({
    queryKey: ['locations', 'COLLECTION_POINT', devUserId],
    queryFn: () => api.getLocations('COLLECTION_POINT'),
  });

  const summaryQuery = useQuery({
    queryKey: ['inventory-summary', devUserId],
    queryFn: () => api.getInventorySummary(),
    refetchInterval: 10_000,
  });

  const summaryByCp = useMemo(() => {
    return new Map((summaryQuery.data ?? []).map((item) => [item.collectionPointId, item]));
  }, [summaryQuery.data]);

  const isLoading = locationsQuery.isLoading || summaryQuery.isLoading;
  const error = locationsQuery.error || summaryQuery.error;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-midnight">
            Collection Points
          </h1>
          <p className="text-sm text-midnight-muted mt-1">
            Neighborhood drop-off hubs sorting winter donations into ready-to-claim bundles.
          </p>
        </div>
        <Link
          to="/map"
          className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-midnight/20 bg-ivory-paper px-4 text-sm font-bold text-midnight hover:bg-frost-light transition-colors"
        >
          View Hubs on Map →
        </Link>
      </div>

      {error && (
        <ErrorAlert
          error={error}
          onRetry={() => {
            void locationsQuery.refetch();
            void summaryQuery.refetch();
          }}
        />
      )}

      {isLoading ? (
        <SkeletonList count={4} />
      ) : (locationsQuery.data ?? []).length === 0 ? (
        <EmptyState
          illustration={<DonationBoxIllustration className="w-14 h-14" />}
          title="No collection points configured"
          description="Reset demo seed from the Home page to populate Delhi collection hubs."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {(locationsQuery.data ?? []).map((cp) => {
            const summary = summaryByCp.get(cp.locationId);
            const isManaged = canManageCollectionPoint(cp.locationId);

            return (
              <Link
                key={cp.locationId}
                to={`/collection-points/${cp.locationId}`}
                className={`group rounded-3xl bg-ivory-paper border shadow-storybook hover:shadow-storybook-hover p-5 flex flex-col justify-between gap-4 transition-all ${
                  isManaged
                    ? 'border-pine/50 hover:border-pine'
                    : 'border-midnight/12 hover:border-amber-gold'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="h-12 w-12 shrink-0 rounded-2xl bg-pine-soft border border-pine/20 flex items-center justify-center transition-transform group-hover:scale-105">
                        <DonationBoxIllustration className="w-9 h-9" />
                      </div>
                      <div>
                        <h2 className="font-display text-lg sm:text-xl font-bold text-midnight leading-snug">
                          {cp.name}
                        </h2>
                        <p className="text-xs text-midnight-muted flex items-center gap-1 mt-0.5">
                          <MapPinSvg className="w-3.5 h-3.5 text-pine shrink-0" />
                          <span>{cp.area}</span>
                        </p>
                      </div>
                    </div>
                    {isManaged && (
                      <span className="shrink-0 rounded-full bg-pine text-ivory px-2.5 py-1 text-[11px] font-bold">
                        Your Hub
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-midnight-muted flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="inline-flex items-center gap-1 font-medium text-midnight">
                      <ClockSvg className="w-3.5 h-3.5 text-amber-gold-dark" />
                      {cp.openHours}
                    </span>
                    <span>·</span>
                    <span>
                      {cp.contactName} ({cp.contactPhone})
                    </span>
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {CATEGORIES.map((cat) => {
                      const entry = summary?.byCategory[cat];
                      if (!entry || entry.qty === 0) return null;
                      return (
                        <span
                          key={cat}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-ivory border border-midnight/10 px-2.5 py-1.5 text-xs font-medium text-midnight"
                        >
                          <CategoryIllustration category={cat} className="w-4 h-4" />
                          <span>
                            {CATEGORY_LABELS[cat]}: <strong>{entry.qty}</strong>
                          </span>
                          <span className="text-[11px] text-midnight-muted">
                            ({entry.bundleCount})
                          </span>
                        </span>
                      );
                    })}
                    {(!summary || summary.totalAvailableBundles === 0) && (
                      <span className="text-xs text-midnight-muted italic">
                        All packed bundles have been claimed
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-midnight/10 text-xs sm:text-sm">
                  <span className="text-midnight-muted">
                    Available: <strong className="text-midnight">{summary?.totalAvailableBundles ?? 0}</strong>{' '}
                    bundles (<strong className="text-midnight">{summary?.totalAvailableQty ?? 0}</strong> items)
                  </span>
                  <span className="font-bold text-pine group-hover:text-pine-dark">
                    {isManaged ? 'Manage & Add →' : 'View bundles →'}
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
