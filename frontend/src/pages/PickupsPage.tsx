import { KnittedPattern, AmbientGlow } from '../components/illustrations/Winter';
import { Bow } from '../components/illustrations/WinterIcons';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatCategoryQty,
  type Bundle,
  type Category,
} from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState, useLayoutEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiClientError, getErrorMessage } from '../api';
import {
  AlertBeaconSvg,
  CategoryIllustration,
  ClockSvg,
  DonationBoxIllustration,
  MapPinSvg,
} from '../components/illustrations/WinterIcons';
import {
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
  const [claimed, setClaimed] = useState<Bundle | null>(null);
  const [unavailable, setUnavailable] = useState<Bundle | null>(null);
  const receipt = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (claimed) receipt.current?.showModal();
  }, [claimed]);
  useEffect(() => {
    if (!unavailable) return;
    const timeout = window.setTimeout(() => setUnavailable(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [unavailable]);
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
      setClaimed(claimed);
    },
    onError: (err, bundle) => {
      if (err instanceof ApiClientError && err.code === 'ALREADY_CLAIMED') {
        setUnavailable(bundle);
        const msg = err.message;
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

  const previousIndex = useRef(0);
  const grid = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number[]>());
  const filteredBundles = useMemo(() => {
    const all = [...(bundlesQuery.data ?? [])];
    if (unavailable && !all.some(b => b.bundleId === unavailable.bundleId)) {
      all.splice(previousIndex.current, 0, unavailable);
    }
    return all.filter((b) => {
      if (selectedCategory !== 'ALL' && b.category !== selectedCategory) return false;
      if (selectedCp !== 'ALL' && b.collectionPointId !== selectedCp) return false;
      return true;
    });
  }, [bundlesQuery.data, selectedCategory, selectedCp, unavailable]);

  // Only animate actual insertions and moves. Polling keeps existing keys and offsets.
  useLayoutEffect(() => {
    const next = new Map<string, number[]>();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    grid.current?.querySelectorAll('article').forEach((el, i) => {
      const id = el.dataset.id!;
      const old = positions.current.get(id);
      const x = el.offsetLeft, y = el.offsetTop;
      next.set(id, [x,y]);
      if (reduced || (old && old[0] === x && old[1] === y)) return;
      el.animate([
        old ? {transform: `translate(${old[0]!-x}px,${old[1]!-y}px)`} : {opacity:0,transform:'translateY(18px)'},
        {opacity:1, transform:'none'}
      ], {duration:320, delay:old?0:Math.min(i,6)*45, fill:'backwards', easing:'ease-out'});
    });
    positions.current = next;
  }, [filteredBundles]);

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
                Choose another available bundle below.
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

      {claimed && <dialog ref={receipt} className="receipt animate-sheet-up" onClose={()=>setClaimed(null)} aria-labelledby="claimed-title">
        <div className="relative mx-auto w-44">
          <CategoryIllustration category={claimed.category} className="w-full"/>
          <svg className="absolute inset-0" viewBox="0 0 160 124" aria-hidden="true">
            <path className="tie" stroke="#b82c44" strokeWidth="9" d="M80 109V31"/>
            <g transform="translate(80 31)"><Bow/></g>
          </svg>
        </div>
        <h2 className="text-2xl font-bold" id="claimed-title">Bundle claimed!</h2>
        <p className="my-3">Choose a shelter for {formatCategoryQty(claimed.category,claimed.qty)}.</p>
        <Link className="block rounded-lg bg-pine text-ivory font-bold p-3" to="/my">Continue to My Deliveries →</Link>
        <button className="mt-3 min-h-11" onClick={()=>receipt.current?.close()}>Keep browsing</button>
      </dialog>}
      <div className="market-controls">
        <div className="selector" role="group" aria-label="Filter by category">
          <i aria-hidden="true" style={{'--choice':selectedCategory==='ALL'?0:CATEGORIES.indexOf(selectedCategory)+1} as React.CSSProperties}/>
          {(['ALL',...CATEGORIES] as const).map(cat=>
            <button key={cat} aria-pressed={cat===selectedCategory} onClick={()=>handleCategoryChange(cat)}>
              {cat==='ALL'?<DonationBoxIllustration className="w-9 h-9"/>:<CategoryIllustration category={cat} className="w-12 h-10"/>}
              <span>{cat==='ALL'?'All':CATEGORY_LABELS[cat]} ({(bundlesQuery.data??[]).filter(b=>cat==='ALL'||b.category===cat).length})</span>
            </button>)}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-3">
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
        <div ref={grid} className="market-grid">
          {filteredBundles.map((bundle) => {
            const cp = cpMap.get(bundle.collectionPointId);
            const isThisClaiming = claimMutation.isPending && claimingId === bundle.bundleId;

            return (
              <article
                key={bundle.bundleId}
                data-id={bundle.bundleId}
                data-kind={bundle.category}
                className={unavailable?.bundleId===bundle.bundleId?'parcel sold':'parcel'}
              >
                <div>
                  <div className="parcel-art">
                    <KnittedPattern/><AmbientGlow/>
                    <CategoryIllustration category={bundle.category} className="w-1/2"/>
                    <h2><b>{bundle.qty}</b>{formatCategoryQty(bundle.category,bundle.qty).split(' ').slice(1).join(' ')}</h2>
                  </div>
                  <div className="parcel-info space-y-1 text-sm">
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
                  disabled={claimMutation.isPending || !canActAsVolunteer || unavailable?.bundleId===bundle.bundleId}
                  onClick={() => {
                    previousIndex.current = bundlesQuery.data?.indexOf(bundle) ?? 0;
                    claimMutation.mutate(bundle);
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-pine hover:bg-pine-dark active:scale-[0.98] disabled:bg-midnight/20 disabled:text-midnight-muted text-ivory font-bold text-sm shadow-sm transition-all"
                >
                  {unavailable?.bundleId === bundle.bundleId ? conflictBanner || 'Unavailable' : isThisClaiming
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
