import { formatCategoryQty, type Bundle } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiClientError, getErrorMessage } from '../api';
import { AssignSheet } from '../components/AssignSheet';
import { DeliveryCelebration } from '../components/illustrations/MotionPrimitives';
import {
  AlertBeaconSvg,
  CategoryIllustration,
  CheckRibbonSvg,
  ClockSvg,
  DeliveryVanIllustration,
  DonationBoxIllustration,
  MapPinSvg,
  ShelterHouseIllustration,
} from '../components/illustrations/WinterIcons';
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

const JOURNEY_STEPS = [
  { key: 'claimed', label: 'Claimed' },
  { key: 'destination', label: 'Destination' },
  { key: 'picked_up', label: 'Picked up' },
  { key: 'delivered', label: 'Delivered' },
] as const;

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

function StepIcon({ index, active }: { index: number; active: boolean }) {
  const dim = active ? 'opacity-100 scale-100' : 'opacity-45 grayscale';
  switch (index) {
    case 0:
      return <DonationBoxIllustration className={`w-7 h-7 transition-all ${dim}`} />;
    case 1:
      return <ShelterHouseIllustration className={`w-7 h-7 transition-all ${dim}`} />;
    case 2:
      return <DeliveryVanIllustration className={`w-7 h-7 transition-all ${dim}`} />;
    default:
      return (
        <CheckRibbonSvg
          className={`w-6 h-6 transition-all ${active ? 'text-pine' : 'text-midnight-muted/50'}`}
        />
      );
  }
}

function DeliveryJourneyStepper({ bundle }: { bundle: Bundle }) {
  const currentIdx = getCompletedStepIndex(bundle);

  return (
    <div className="rounded-2xl bg-ivory border border-midnight/10 p-3.5 sm:p-4">
      <ol className="grid grid-cols-4 gap-2" aria-label="Delivery journey progress">
        {JOURNEY_STEPS.map((step, idx) => {
          const isDone = idx <= currentIdx;
          const isReroutedStep = bundle.rerouteNeeded && idx === 1;
          const isNextAction = !bundle.rerouteNeeded && idx === currentIdx + 1;

          return (
            <li key={step.key} className="flex flex-col items-center text-center gap-1.5">
              <div
                className={`relative h-11 w-11 rounded-2xl border-2 flex items-center justify-center transition-all duration-300 ${
                  isReroutedStep
                    ? 'bg-cranberry-soft border-cranberry animate-reroute-pulse'
                    : isDone
                      ? 'bg-pine-soft border-pine shadow-sm'
                      : isNextAction
                        ? 'bg-amber-gold-soft border-amber-gold'
                        : 'bg-ivory-paper border-midnight/12'
                }`}
              >
                <StepIcon index={idx} active={isDone || isNextAction || isReroutedStep} />
              </div>

              <div className="w-full h-1.5 rounded-full bg-frost overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isReroutedStep
                      ? 'w-full bg-cranberry'
                      : isDone
                        ? 'w-full bg-pine'
                        : isNextAction
                          ? 'w-1/2 bg-amber-gold'
                          : 'w-0'
                  }`}
                />
              </div>

              <span
                className={`text-[11px] font-bold leading-tight ${
                  isReroutedStep
                    ? 'text-cranberry-dark'
                    : isDone
                      ? 'text-midnight'
                      : isNextAction
                        ? 'text-amber-gold-dark'
                        : 'text-midnight-muted/70'
                }`}
              >
                {isReroutedStep ? 'Reroute!' : step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function MyDeliveriesPage() {
  const { devUserId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [assigningBundle, setAssigningBundle] = useState<Bundle | null>(null);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);
  const [, setClockTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 15_000);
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
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const pickupMutation = useMutation({
    mutationFn: (bundleId: string) => api.pickupBundle(bundleId),
    onSuccess: (updated) => {
      showToast(
        `Picked up ${formatCategoryQty(updated.category, updated.qty)} — now in transit!`,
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
      const shelter = updated.targetShelterId
        ? locationMap.get(updated.targetShelterId)?.name ?? updated.targetShelterId
        : 'the shelter';
      const msg = `You delivered ${formatCategoryQty(updated.category, updated.qty)} to ${shelter}. Thank you for bringing warmth tonight!`;
      setCelebrationMsg(msg);
      showToast(`Delivered ${formatCategoryQty(updated.category, updated.qty)}!`, 'success');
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
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-midnight">
            My Deliveries
          </h1>
          <p className="text-sm text-midnight-muted mt-1">
            Follow each bundle from collection hub to shelter door, with real-time rerouting if
            needs change.
          </p>
        </div>
        <Link
          to="/pickups"
          className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-pine hover:bg-pine-dark px-4 text-sm font-bold text-ivory shadow-sm transition-colors"
        >
          + Find Another Pickup
        </Link>
      </div>

      {/* Subtle celebration triggered ONLY after confirmed backend 200 delivery */}
      {celebrationMsg && (
        <DeliveryCelebration
          summary={celebrationMsg}
          onDismiss={() => setCelebrationMsg(null)}
        />
      )}

      {bundlesQuery.error && (
        <ErrorAlert error={bundlesQuery.error} onRetry={() => void bundlesQuery.refetch()} />
      )}

      {bundlesQuery.isLoading ? (
        <SkeletonList count={2} />
      ) : activeBundles.length === 0 ? (
        <EmptyState
          illustration={<DeliveryVanIllustration className="w-16 h-16" />}
          title="No active deliveries on your sleigh yet"
          description="Browse the Pickup Board to claim a bundle of blankets or winter clothing and start a delivery run."
          action={
            <Link
              to="/pickups"
              className="min-h-[44px] inline-flex items-center rounded-xl bg-pine hover:bg-pine-dark px-5 text-sm font-bold text-ivory transition-colors"
            >
              Browse Pickup Board →
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {activeBundles.map((bundle) => {
            const cp = locationMap.get(bundle.collectionPointId);
            const hasValidDestination = Boolean(bundle.requestId) && !bundle.rerouteNeeded;
            const shelter =
              hasValidDestination && bundle.targetShelterId
                ? locationMap.get(bundle.targetShelterId)
                : undefined;
            const expiryText =
              bundle.status === 'CLAIMED' ? formatTimeRemaining(bundle.claimExpiresAt) : null;

            return (
              <article
                key={bundle.bundleId}
                className={`rounded-3xl bg-ivory-paper border-2 shadow-storybook p-5 sm:p-6 space-y-5 transition-all ${
                  bundle.rerouteNeeded
                    ? 'border-cranberry animate-reroute-pulse'
                    : 'border-midnight/12'
                }`}
              >
                {/* Prominent Reroute Alert when backend sets rerouteNeeded=true */}
                {bundle.rerouteNeeded && (
                  <div
                    role="alert"
                    className="animate-status-pop rounded-2xl bg-cranberry text-ivory p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
                  >
                    <div className="flex items-start gap-3">
                      <span className="h-10 w-10 shrink-0 rounded-xl bg-ivory/15 border border-ivory/25 flex items-center justify-center text-amber-gold">
                        <AlertBeaconSvg className="w-6 h-6" />
                      </span>
                      <div>
                        <p className="text-[11px] uppercase tracking-wider font-extrabold text-amber-gold">
                          Mid-Route Reroute Required
                        </p>
                        <p className="font-display text-base sm:text-lg font-bold text-ivory mt-0.5">
                          {bundle.rerouteReason || 'Shelter need reduced'}
                        </p>
                        <p className="text-xs text-ivory/90 mt-1 leading-relaxed">
                          The outdated shelter destination has been cleared so you don’t waste a
                          trip. Choose a newly ranked shelter that still needs these items.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAssigningBundle(bundle)}
                      className="min-h-[48px] shrink-0 rounded-xl bg-amber-gold hover:bg-amber-gold/90 active:scale-[0.98] px-5 text-sm font-extrabold text-midnight shadow-lantern-glow transition-all"
                    >
                      Choose New Shelter →
                    </button>
                  </div>
                )}

                {/* Bundle header & countdown */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="h-14 w-14 shrink-0 rounded-2xl bg-frost-light border border-frost-deep flex items-center justify-center">
                      <CategoryIllustration category={bundle.category} className="w-11 h-11" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CategoryBadge category={bundle.category} />
                        <StatusBadge status={bundle.status} />
                      </div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-midnight capitalize mt-1">
                        {formatCategoryQty(bundle.category, bundle.qty)}
                      </h2>
                    </div>
                  </div>

                  {expiryText && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-midnight bg-amber-gold-soft border border-amber-gold/60 rounded-full px-3 py-1.5">
                      <ClockSvg className="w-3.5 h-3.5 text-amber-gold-dark" />
                      <span>Claim holds: {expiryText}</span>
                    </span>
                  )}
                </div>

                {/* Animated 4-Stage Winter Delivery Stepper */}
                <DeliveryJourneyStepper bundle={bundle} />

                {/* Pickup -> Destination Route Cards */}
                <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="rounded-2xl bg-ivory border border-midnight/10 p-3.5 flex items-start gap-2.5">
                    <DonationBoxIllustration className="w-9 h-9 shrink-0" />
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-midnight-muted block">
                        Pickup Hub
                      </span>
                      <span className="font-bold text-midnight">
                        {cp ? cp.name : bundle.collectionPointId}
                      </span>
                      {cp && (
                        <span className="block text-xs text-midnight-muted mt-0.5">
                          {cp.area} · {cp.openHours}
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className={`rounded-2xl border p-3.5 flex items-start gap-2.5 ${
                      bundle.rerouteNeeded
                        ? 'bg-cranberry-soft/60 border-cranberry/40'
                        : hasValidDestination
                          ? 'bg-pine-soft/45 border-pine/30'
                          : 'bg-amber-gold-soft/50 border-amber-gold/50'
                    }`}
                  >
                    <ShelterHouseIllustration className="w-9 h-9 shrink-0" />
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-midnight-muted block">
                        Destination Shelter
                      </span>
                      {hasValidDestination ? (
                        <>
                          <span className="font-bold text-midnight">
                            {shelter ? shelter.name : bundle.targetShelterId}
                          </span>
                          {shelter && (
                            <span className="flex items-center gap-1 text-xs text-midnight-muted mt-0.5">
                              <MapPinSvg className="w-3.5 h-3.5 shrink-0" />
                              {shelter.area}
                            </span>
                          )}
                        </>
                      ) : bundle.rerouteNeeded ? (
                        <span className="font-bold text-cranberry-dark">
                          Outdated shelter cleared — pick a new destination
                        </span>
                      ) : (
                        <span className="font-bold text-midnight">
                          Not selected yet — choose a ranked shelter
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Primary & Secondary Action Bar */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {!hasValidDestination && (
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => setAssigningBundle(bundle)}
                      className={`flex-1 min-h-[48px] rounded-xl text-sm font-bold px-5 shadow-sm transition-all active:scale-[0.98] disabled:bg-midnight/20 ${
                        bundle.rerouteNeeded
                          ? 'bg-cranberry hover:bg-cranberry-dark text-ivory'
                          : 'bg-midnight hover:bg-midnight-soft text-ivory'
                      }`}
                    >
                      {bundle.rerouteNeeded ? 'Choose New Shelter →' : 'Choose Shelter Destination →'}
                    </button>
                  )}

                  {bundle.status === 'CLAIMED' && hasValidDestination && (
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => pickupMutation.mutate(bundle.bundleId)}
                      className="flex-1 min-h-[48px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 active:scale-[0.98] disabled:bg-midnight/20 text-midnight text-sm font-extrabold px-5 shadow-sm transition-all"
                    >
                      {pickupMutation.isPending ? 'Updating status…' : 'Mark as Picked Up'}
                    </button>
                  )}

                  {bundle.status === 'IN_TRANSIT' && hasValidDestination && (
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => deliverMutation.mutate(bundle.bundleId)}
                      className="flex-1 min-h-[48px] rounded-xl bg-pine hover:bg-pine-dark active:scale-[0.98] disabled:bg-midnight/20 text-ivory text-sm font-bold px-5 shadow-sm transition-all"
                    >
                      {deliverMutation.isPending ? 'Confirming delivery…' : 'Mark as Delivered'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={anyPending}
                    onClick={() => releaseMutation.mutate(bundle.bundleId)}
                    className="min-h-[48px] rounded-xl border border-midnight/20 bg-ivory hover:bg-frost-light disabled:opacity-50 text-midnight text-sm font-semibold px-4 transition-colors"
                  >
                    Release Bundle
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Completed Deliveries History */}
      {completedBundles.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="font-display text-xl font-bold text-midnight">
            Completed Deliveries ({completedBundles.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {completedBundles.map((b) => {
              const shelter = b.targetShelterId ? locationMap.get(b.targetShelterId) : undefined;
              return (
                <div
                  key={b.bundleId}
                  className="rounded-2xl bg-ivory-paper border border-pine/25 p-4 flex items-center justify-between gap-3 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 shrink-0 rounded-xl bg-pine-soft flex items-center justify-center">
                      <CategoryIllustration category={b.category} className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="font-display text-base font-bold text-midnight capitalize">
                        {formatCategoryQty(b.category, b.qty)}
                      </p>
                      <p className="text-xs text-midnight-muted">
                        To {shelter ? shelter.name : b.targetShelterId} ·{' '}
                        {b.deliveredAt ? formatRelativeAge(b.deliveredAt) : 'Delivered'}
                      </p>
                    </div>
                  </div>
                  {b.receivedQty !== undefined ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-pine text-ivory px-3 py-1 text-xs font-bold shrink-0">
                      <CheckRibbonSvg className="w-3.5 h-3.5" />
                      Confirmed ({b.receivedQty})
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
