import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatCategoryQty,
  type Bundle,
  type Category,
} from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiClientError, getErrorMessage } from '../api';
import {
  CategoryBadge,
  EmptyState,
  ErrorAlert,
  formatRelativeAge,
  SkeletonList,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function PickupsPage({ topSlot }: { topSlot?: React.ReactNode }) {
  const { devUserId, canActAsVolunteer, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedCategory, setSelectedCategory] = useState<Category | 'ALL'>('ALL');
  const [selectedCp, setSelectedCp] = useState<string>('ALL');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  const bundlesQuery = useQuery({
    queryKey: ['bundles', 'AVAILABLE', devUserId],
    queryFn: () => api.getBundles({ status: 'AVAILABLE' }),
    refetchInterval: 5_000,
  });

  const cpQuery = useQuery({
    queryKey: ['locations', 'COLLECTION_POINT', devUserId],
    queryFn: () => api.getLocations('COLLECTION_POINT'),
  });

  const cpMap = useMemo(() => {
    const map = new Map<string, { name: string; area: string; openHours: string }>();
    for (const loc of cpQuery.data ?? []) {
      map.set(loc.locationId, {
        name: loc.name,
        area: loc.area,
        openHours: loc.openHours,
      });
    }
    return map;
  }, [cpQuery.data]);

  const claimMutation = useMutation({
    mutationFn: async (bundle: Bundle) => {
      setClaimingId(bundle.bundleId);
      return api.claimBundle(bundle.bundleId);
    },
    onSuccess: (claimed) => {
      setConflictBanner(null);
      showToast(
        `Claimed ${formatCategoryQty(claimed.category, claimed.qty)}! Pick a destination shelter next.`,
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['bundles'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      navigate('/my');
    },
    onError: (err) => {
      if (err instanceof ApiClientError && err.code === 'ALREADY_CLAIMED') {
        const winner =
          (typeof err.details?.claimedByName === 'string' && err.details.claimedByName) ||
          err.message.replace(/^Just claimed by\s+/i, '');
        const msg = winner ? `Just claimed by ${winner}` : err.message;
        setConflictBanner(msg);
        showToast(msg, 'warning');
        void queryClient.invalidateQueries({ queryKey: ['bundles'] });
        void queryClient.invalidateQueries({ queryKey: ['inventory-summary'] });
        return;
      }
      showToast(getErrorMessage(err), 'error');
    },
    onSettled: () => {
      setClaimingId(null);
    },
  });

  const filteredBundles = useMemo(() => {
    const all = bundlesQuery.data ?? [];
    return all.filter((b) => {
      if (selectedCategory !== 'ALL' && b.category !== selectedCategory) return false;
      if (selectedCp !== 'ALL' && b.collectionPointId !== selectedCp) return false;
      return true;
    });
  }, [bundlesQuery.data, selectedCategory, selectedCp]);

  return (
    <div className="space-y-5">
      {topSlot}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Pickup Board</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live · 5s
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-0.5">
            Claim an available donation bundle, pick a shelter that needs it, and deliver.
          </p>
        </div>

        <Link
          to="/my"
          className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          View My Deliveries →
        </Link>
      </div>

      {conflictBanner && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-50 border-2 border-amber-400 px-4 py-3.5 flex items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <span className="text-lg" aria-hidden="true">
              ⚡
            </span>
            <div>
              <p className="text-sm font-bold text-amber-950">{conflictBanner}</p>
              <p className="text-xs text-amber-900">
                Another volunteer won the claim first. The board has refreshed with remaining bundles.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConflictBanner(null)}
            className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {user && !canActAsVolunteer && (
        <div className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs sm:text-sm text-sky-900">
          Signed in as <strong>{user.name}</strong> ({user.role}). Switch to a Volunteer account in
          the top header to claim bundles for delivery.
        </div>
      )}

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label
            htmlFor="filter-category"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            Category
          </label>
          <select
            id="filter-category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as Category | 'ALL')}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            <option value="ALL">All categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1">
          <label htmlFor="filter-cp" className="block text-xs font-semibold text-slate-600 mb-1">
            Collection Point
          </label>
          <select
            id="filter-cp"
            value={selectedCp}
            onChange={(e) => setSelectedCp(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-600"
          >
            <option value="ALL">All collection points</option>
            {(cpQuery.data ?? []).map((cp) => (
              <option key={cp.locationId} value={cp.locationId}>
                {cp.name} ({cp.area})
              </option>
            ))}
          </select>
        </div>
      </div>

      {bundlesQuery.error && (
        <ErrorAlert error={bundlesQuery.error} onRetry={() => void bundlesQuery.refetch()} />
      )}

      {bundlesQuery.isLoading ? (
        <SkeletonList count={4} />
      ) : filteredBundles.length === 0 ? (
        <EmptyState
          title="No available bundles match these filters"
          description="All matching bundles are currently claimed or delivered. Check back soon or reset your filters."
          action={
            (selectedCategory !== 'ALL' || selectedCp !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSelectedCp('ALL');
                }}
                className="min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Clear filters
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {filteredBundles.map((bundle) => {
            const cp = cpMap.get(bundle.collectionPointId);
            const isThisClaiming = claimMutation.isPending && claimingId === bundle.bundleId;

            return (
              <article
                key={bundle.bundleId}
                className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 flex flex-col justify-between gap-4 hover:border-sky-300 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge category={bundle.category} />
                    <span className="text-xs text-slate-500">
                      Logged {formatRelativeAge(bundle.createdAt)}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-slate-900 capitalize">
                      {formatCategoryQty(bundle.category, bundle.qty)}
                    </h2>
                    <p className="text-sm font-medium text-slate-700 mt-0.5">
                      📍 {cp ? cp.name : bundle.collectionPointId}
                    </p>
                    {cp && (
                      <p className="text-xs text-slate-500">
                        {cp.area} · Open {cp.openHours}
                      </p>
                    )}
                  </div>

                  {bundle.note && (
                    <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                      “{bundle.note}”
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={claimMutation.isPending || !canActAsVolunteer}
                  onClick={() => claimMutation.mutate(bundle)}
                  className="w-full min-h-[48px] rounded-xl bg-sky-700 hover:bg-sky-800 active:bg-sky-900 disabled:bg-slate-300 disabled:text-slate-600 text-white font-bold text-sm shadow-sm transition-colors"
                >
                  {isThisClaiming
                    ? 'Claiming bundle…'
                    : canActAsVolunteer
                      ? `Claim ${formatCategoryQty(bundle.category, bundle.qty)}`
                      : 'Volunteer role required to claim'}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
