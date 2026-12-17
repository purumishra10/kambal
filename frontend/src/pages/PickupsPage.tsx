import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatCategoryQty,
  type Bundle,
  type Category,
} from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiClientError, getErrorMessage } from '../api';
import {
  AlertBeaconSvg,
  CategoryIllustration,
  ClockSvg,
  DonationBoxIllustration,
  MapPinSvg,
} from '../components/illustrations/WinterIcons';
import {
  CategoryBadge,
  EmptyState,
  ErrorAlert,
  formatRelativeAge,
  SkeletonList,
  StatusBadge,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function PickupsPage({ topSlot }: { topSlot?: React.ReactNode }) {
  const { devUserId, canActAsVolunteer, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCatParam = searchParams.get('category');
  const validInitialCat: Category | 'ALL' =
    initialCatParam && (CATEGORIES as readonly string[]).includes(initialCatParam)
      ? (initialCatParam as Category)
      : 'ALL';

  const [selectedCategory, setSelectedCategory] = useState<Category | 'ALL'>(validInitialCat);
  const [selectedCp, setSelectedCp] = useState<string>('ALL');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  useEffect(() => {
    const param = searchParams.get('category');
    if (param && (CATEGORIES as readonly string[]).includes(param)) {
      setSelectedCategory(param as Category);
    }
  }, [searchParams]);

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
        `Claimed ${formatCategoryQty(claimed.category, claimed.qty)}! Choose a destination shelter next.`,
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
        const msg = winner
          ? `Just claimed by ${winner}. Let's find another bundle.`
          : `${err.message}. Let's find another bundle.`;
        setConflictBanner(msg);
        showToast(msg, 'warning');
        void queryClient.invalidateQueries({ queryKey: ['bundles'] });
        void queryClient.invalidateQueries({ queryKey: ['inventory-summary'] });
        void bundlesQuery.refetch();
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

  const handleCategoryChange = (next: Category | 'ALL') => {
    setSelectedCategory(next);
    if (next === 'ALL') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', next);
    }
    setSearchParams(searchParams, { replace: true });
  };

  return (
    <div className="space-y-5">
      {topSlot}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-midnight">
              Pickup Board
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pine-soft border border-pine/25 px-3 py-1 text-xs font-semibold text-pine-dark">
              <span className="h-2 w-2 rounded-full bg-pine animate-pulse" />
              Live · refreshes every 5s
            </span>
          </div>
          <p className="text-sm text-midnight-muted mt-1">
            Claim a packed donation bundle, choose a shelter that needs it, and bring warmth to their
            door.
          </p>
        </div>

        <Link
          to="/my"
          className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-midnight/20 bg-ivory-paper px-4 text-sm font-bold text-midnight hover:bg-frost-light transition-colors"
        >
          My Deliveries →
        </Link>
      </div>

      {/* Friendly & prominent 409 ALREADY_CLAIMED banner */}
      {conflictBanner && (
        <div
          role="alert"
          className="animate-status-pop rounded-2xl bg-amber-gold-soft border-2 border-amber-gold px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-storybook"
        >
          <div className="flex items-start gap-3">
            <span className="h-10 w-10 shrink-0 rounded-xl bg-amber-gold text-midnight flex items-center justify-center">
              <AlertBeaconSvg className="w-5 h-5" />
            </span>
            <div>
              <p className="font-display text-base font-bold text-midnight">{conflictBanner}</p>
              <p className="text-xs sm:text-sm text-midnight-muted mt-0.5">
                Every bundle is claimed atomically so two volunteers never make a duplicate trip.
                The board has refreshed with remaining bundles.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConflictBanner(null)}
            className="min-h-[44px] px-4 rounded-xl bg-ivory-paper border border-midnight/15 text-xs font-bold text-midnight hover:bg-white self-start sm:self-center shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {user && !canActAsVolunteer && (
        <div className="rounded-2xl bg-frost-light border border-frost-deep px-4 py-3.5 text-xs sm:text-sm text-midnight">
          Signed in as <strong>{user.name}</strong> ({user.role}). Switch to a Volunteer account in
          the top bar to claim bundles for delivery.
        </div>
      )}

      {/* Interactive Category Pill Filters + Collection Point Filter */}
      <div className="rounded-2xl bg-ivory-paper border border-midnight/10 shadow-storybook p-4 space-y-3.5">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
          <button
            type="button"
            onClick={() => handleCategoryChange('ALL')}
            className={`min-h-[44px] rounded-xl px-3.5 text-xs sm:text-sm font-bold transition-all ${
              selectedCategory === 'ALL'
                ? 'bg-midnight text-ivory shadow-sm'
                : 'bg-ivory border border-midnight/12 text-midnight hover:bg-frost-light'
            }`}
          >
            All ({(bundlesQuery.data ?? []).length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = (bundlesQuery.data ?? []).filter((b) => b.category === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-semibold transition-all ${
                  active
                    ? 'bg-pine text-ivory shadow-sm'
                    : 'bg-ivory border border-midnight/12 text-midnight hover:bg-frost-light'
                }`}
              >
                <CategoryIllustration category={cat} className="w-5 h-5" />
                <span>{CATEGORY_LABELS[cat]}</span>
                <span className={`text-[11px] ${active ? 'text-frost' : 'text-midnight-muted'}`}>
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1 border-t border-midnight/10">
          <label
            htmlFor="filter-cp"
            className="text-xs font-bold uppercase tracking-wider text-midnight-muted shrink-0"
          >
            Collection Point:
          </label>
          <select
            id="filter-cp"
            value={selectedCp}
            onChange={(e) => setSelectedCp(e.target.value)}
            className="flex-1 min-h-[44px] rounded-xl border border-midnight/15 bg-ivory px-3.5 text-sm font-medium text-midnight focus:outline-none focus:ring-2 focus:ring-amber-gold"
          >
            <option value="ALL">All collection points</option>
            {(cpQuery.data ?? []).map((cp) => (
              <option key={cp.locationId} value={cp.locationId}>
                {cp.name} ({cp.area})
              </option>
            ))}
          </select>
          {(selectedCategory !== 'ALL' || selectedCp !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                handleCategoryChange('ALL');
                setSelectedCp('ALL');
              }}
              className="min-h-[44px] rounded-xl border border-midnight/15 bg-ivory hover:bg-frost-light px-3.5 text-xs font-bold text-midnight"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {bundlesQuery.error && (
        <ErrorAlert error={bundlesQuery.error} onRetry={() => void bundlesQuery.refetch()} />
      )}

      {bundlesQuery.isLoading ? (
        <SkeletonList count={4} />
      ) : filteredBundles.length === 0 ? (
        <EmptyState
          illustration={<DonationBoxIllustration className="w-14 h-14" />}
          title="No available bundles match these filters"
          description="All matching bundles are currently claimed or delivered. Try broadening your filters or check back shortly."
          action={
            (selectedCategory !== 'ALL' || selectedCp !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  handleCategoryChange('ALL');
                  setSelectedCp('ALL');
                }}
                className="min-h-[44px] rounded-xl bg-midnight px-5 text-sm font-bold text-ivory hover:bg-midnight-soft"
              >
                Show all available bundles
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredBundles.map((bundle) => {
            const cp = cpMap.get(bundle.collectionPointId);
            const isThisClaiming = claimMutation.isPending && claimingId === bundle.bundleId;

            return (
              <article
                key={bundle.bundleId}
                className="group rounded-3xl bg-ivory-paper border border-midnight/12 shadow-storybook hover:shadow-storybook-hover hover:border-pine/45 p-5 flex flex-col justify-between gap-4 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-14 w-14 shrink-0 rounded-2xl bg-frost-light border border-frost-deep flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                        <CategoryIllustration category={bundle.category} className="w-11 h-11" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CategoryBadge category={bundle.category} />
                          <StatusBadge status={bundle.status} />
                        </div>
                        <h2 className="font-display text-xl font-bold text-midnight capitalize mt-1">
                          {formatCategoryQty(bundle.category, bundle.qty)}
                        </h2>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-ivory border border-midnight/10 p-3 space-y-1 text-xs sm:text-sm">
                    <p className="font-bold text-midnight flex items-center gap-1.5">
                      <MapPinSvg className="w-4 h-4 text-pine shrink-0" />
                      <span>{cp ? cp.name : bundle.collectionPointId}</span>
                    </p>
                    {cp && (
                      <p className="text-xs text-midnight-muted pl-5">
                        {cp.area} · Open {cp.openHours}
                      </p>
                    )}
                    <p className="text-xs text-midnight-muted flex items-center gap-1.5 pt-0.5">
                      <ClockSvg className="w-3.5 h-3.5 shrink-0" />
                      <span>Listed {formatRelativeAge(bundle.createdAt)}</span>
                    </p>
                  </div>

                  {bundle.note && (
                    <p className="text-xs text-midnight-muted bg-frost-light/60 rounded-xl px-3.5 py-2.5 border border-frost-deep/70 italic">
                      “{bundle.note}”
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={claimMutation.isPending || !canActAsVolunteer}
                  onClick={() => claimMutation.mutate(bundle)}
                  className="w-full min-h-[48px] rounded-xl bg-pine hover:bg-pine-dark active:scale-[0.98] disabled:bg-midnight/20 disabled:text-midnight-muted text-ivory font-bold text-sm shadow-sm transition-all"
                >
                  {isThisClaiming
                    ? 'Claiming bundle…'
                    : canActAsVolunteer
                      ? `Claim ${formatCategoryQty(bundle.category, bundle.qty)}`
                      : 'Switch to Volunteer role to claim'}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
