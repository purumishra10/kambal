import { CATEGORIES, CATEGORY_LABELS } from '@blanket-run/shared';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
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
  });

  const summaryByCp = useMemo(() => {
    return new Map((summaryQuery.data ?? []).map((item) => [item.collectionPointId, item]));
  }, [summaryQuery.data]);

  const isLoading = locationsQuery.isLoading || summaryQuery.isLoading;
  const error = locationsQuery.error || summaryQuery.error;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Collection Points</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Community drop-off hubs logging winter donations into verified bundles.
        </p>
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
          title="No collection points configured"
          description="Run demo reset or load fixtures to populate Delhi collection hubs."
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
                className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-sky-400 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{cp.name}</h2>
                      <p className="text-xs text-slate-500">{cp.area}</p>
                    </div>
                    {isManaged && (
                      <span className="rounded-full bg-sky-100 border border-sky-300 px-2.5 py-0.5 text-xs font-semibold text-sky-900">
                        Your Hub
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600">
                    Open {cp.openHours} · Contact: {cp.contactName} ({cp.contactPhone})
                  </p>

                  <div className="pt-1 flex flex-wrap gap-1.5">
                    {CATEGORIES.map((cat) => {
                      const entry = summary?.byCategory[cat];
                      if (!entry || entry.qty === 0) return null;
                      return (
                        <span
                          key={cat}
                          className="rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-800"
                        >
                          {CATEGORY_LABELS[cat]}: <strong>{entry.qty}</strong> ({entry.bundleCount})
                        </span>
                      );
                    })}
                    {(!summary || summary.totalAvailableBundles === 0) && (
                      <span className="text-xs text-slate-400 italic">
                        No unclaimed bundles on shelf
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs sm:text-sm">
                  <span className="text-slate-600">
                    Available: <strong>{summary?.totalAvailableBundles ?? 0}</strong> bundles (
                    <strong>{summary?.totalAvailableQty ?? 0}</strong> items)
                  </span>
                  <span className="font-semibold text-sky-700">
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
