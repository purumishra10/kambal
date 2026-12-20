import { Handoff, Receipt } from '../components/Handoff';
import { cityOf } from '@blanket-run/shared';
import { BlanketVan, Chalet } from '../components/illustrations/WinterNeighborhoodScene';
import { Pine, Snowfall } from '../components/illustrations/Winter';
import { formatCategoryQty, type Bundle } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiClientError, getErrorMessage } from '../api';
import { AssignSheet } from '../components/AssignSheet';
import { VoiceDispatchPanel } from '../components/VoiceDispatchPanel';
import { useVoiceDispatch } from '../hooks/useVoiceDispatch';
import { DeliveryCelebration } from '../components/illustrations/MotionPrimitives';
import {
  AlertBeaconSvg,
  CategoryIllustration,
  CheckRibbonSvg,
  ClockSvg,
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

function DeliveryJourney({bundle, diverted}: {bundle:Bundle; diverted:boolean}) {
  const arrived = bundle.status === 'DELIVERED';
  const reroute = bundle.rerouteNeeded;
  const step = arrived ? 3 : bundle.status === 'IN_TRANSIT' ? 2 : bundle.requestId && !reroute ? 1 : 0;
  const first = 'M120 166 C210 166 235 115 360 138 S490 195 600 163';
  const end = diverted ? ' C715 80 751 127 840 151' : ' C682 139 747 196 840 151';
  const route = reroute ? (step===2 ? first+' l58 -10' : 'M120 166Q204 166 250 132') : first+end;
  const stopX = step===2 ? 658 : 250;
  return <div className={`journey ${arrived?'arrived':''} ${reroute?'interrupted':''}`}>
    <svg viewBox="0 0 960 212" aria-hidden="true">
      <g className="moonlight" display="none" fill="#ffe199">
        <path d="M617 10a15 15 0 1 0 15 22 17 17 0 0 1-15-22Z"/>
        <path d="M327 17l1.3 4.7L333 23l-4.7 1.3L327 29l-1.3-4.7L321 23l4.7-1.3Z"/>
        <path d="M733 28l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
      </g>
      <path fill="var(--ridge,#7695b5)" d="M0 73l95-51 185 83 136-65 111 65 127-69 151 44 96-45 59 30v110H0Z"/>
      <path fill="var(--hills,#adcae2)" d="M0 86Q180 51 434 98T960 68V200H0Z"/>
      <path fill="var(--snow,#edf5fa)" d="M0 107Q220 86 436 108T960 99V212H0Z"/>
      <Pine x={21} y={126} scale={1.1}/><Pine x={193} y={120} scale={.72}/>
      <Pine x={472} y={114} scale={.58}/><Pine x={763} y={106} scale={.81}/>
      <Pine x={933} y={134} scale={1.12} lit={arrived}/>
      <Chalet x={106} y={123} scale={.59}/>
      <g className="destination"><Chalet x={851} y={115} scale={.56} variant={diverted?2:1}/></g>
      <g fill="none" strokeLinecap="round">
        <path d={route} stroke="var(--road,#c6dce8)" strokeWidth="29"/>
        <path key={bundle.requestId??'missing'} className="trail" d={route} stroke={reroute?'#b92d43':'var(--trail,#336567)'} strokeWidth="5" strokeDasharray="8 14"/>
      </g>
      {reroute && <g transform={`translate(${stopX} ${step===2?153:132})`}>
        <circle r="21" fill="#b92d43"/><path stroke="white" strokeWidth="5" d="M-8-8l16 16M8-8l-16 16"/>
      </g>}
      <g className="journey-van" style={{offsetPath:`path("${first+end}")`,offsetDistance:['0%','33%','66%','100%'][step]}}>
        <g transform="scale(.86)"><BlanketVan/></g>
      </g>
    </svg>
    <Snowfall count={25}/>
    <ol aria-label="Delivery journey" className="grid grid-cols-4">
      {['Collection point',reroute?'New shelter needed':'Destination selected','In transit','Shelter'].map((label,i)=>
        <li key={label} aria-current={step===i?'step':undefined} className={reroute&&i===1?'text-cranberry':i<=step?'text-pine':'text-midnight-muted'}>
          {i<step && !(reroute&&i===1) ? '✓ ':''}{label}
        </li>)}
    </ol>
  </div>;
}

export function MyDeliveriesPage() {
  const { devUserId } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [assigningBundle, setAssigningBundle] = useState<Bundle | null>(null);
  const [celebration, setCelebration] = useState<{message:string; bundle:Bundle; userId:string} | null>(null);
  // Keep the chosen branch consistent when the active card becomes a receipt.
  const [detours, setDetours] = useState<Set<string>>(new Set());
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

  useEffect(() => {
    const reroutes = bundlesQuery.data?.filter(b=>b.rerouteNeeded) ?? [];
    if (reroutes.length) {
      setDetours(prev=>new Set([...prev,...reroutes.map(b=>b.bundleId)]));
    }
  }, [bundlesQuery.data]);

  const locationsQuery = useQuery({
    queryKey: ['locations', 'network', devUserId],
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
    void queryClient.invalidateQueries({ queryKey: ['impact'] });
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
      setCelebration({message:msg,bundle:updated,userId:devUserId});
      window.scrollTo({top:0});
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

  const [voiceBundleId, setVoiceBundleId] = useState<string>('');
  const primaryBundle =
    activeBundles.find((b) => b.bundleId === voiceBundleId) ??
    activeBundles.find((b) => b.rerouteNeeded) ??
    activeBundles.find((b) => b.status === 'IN_TRANSIT') ??
    activeBundles[0];

  const primaryMatchesQuery = useQuery({
    queryKey: ['bundle-matches', primaryBundle?.bundleId],
    queryFn: () => api.getBundleMatches(primaryBundle!.bundleId),
    enabled: Boolean(primaryBundle && (primaryBundle.rerouteNeeded || !primaryBundle.requestId)),
    refetchInterval: 10_000,
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications', devUserId],
    queryFn: () => api.getNotifications(),
    refetchInterval: 10_000,
  });

  const primaryCp = primaryBundle ? locationMap.get(primaryBundle.collectionPointId) : undefined;
  const primaryValidDest = Boolean(primaryBundle?.requestId) && !primaryBundle?.rerouteNeeded;
  const primaryShelter =
    primaryValidDest && primaryBundle?.targetShelterId
      ? locationMap.get(primaryBundle.targetShelterId)
      : undefined;
  const primaryTopMatch = primaryMatchesQuery.data?.[0] as
    | (NonNullable<typeof primaryMatchesQuery.data>[number] & {
        holdStale?: boolean;
        holdReasons?: string[];
      })
    | undefined;

  const voice = useVoiceDispatch({
    isOwnerOrVolunteer: true,
    context: {
      bundle: primaryBundle,
      hub: primaryCp,
      target: primaryShelter,
      topMatch: primaryTopMatch
        ? { ...primaryTopMatch, staleReason: primaryTopMatch.holdReasons?.join('; ') }
        : undefined,
      unreadNotifications: notificationsQuery.data,
    },
    handlers: {
      onPickup:
        primaryBundle && primaryBundle.status === 'CLAIMED' && primaryValidDest
          ? async () => {
              const updated = await pickupMutation.mutateAsync(primaryBundle.bundleId);
              return `Marked ${formatCategoryQty(updated.category, updated.qty)} picked up. Next stop is ${primaryShelter?.name ?? 'destination shelter'}.`;
            }
          : undefined,
      onDeliver:
        primaryBundle && primaryBundle.status === 'IN_TRANSIT' && primaryValidDest
          ? async () => {
              const updated = await deliverMutation.mutateAsync(primaryBundle.bundleId);
              return `Delivery recorded for ${formatCategoryQty(updated.category, updated.qty)} at ${primaryShelter?.name ?? 'shelter'}.`;
            }
          : undefined,
      onRerouteOrAssign:
        primaryBundle && !primaryValidDest
          ? async () => {
              const matches =
                primaryMatchesQuery.data ?? (await api.getBundleMatches(primaryBundle.bundleId));
              const best = matches[0] as (typeof matches[number] & { holdStale?: boolean }) | undefined;
              if (!best) {
                setAssigningBundle(primaryBundle);
                return 'No open matches available right now. Opened destination selector.';
              }
              if (best.holdStale) {
                setAssigningBundle(primaryBundle);
                return `Hold on stale data for ${best.shelterName}. Opened destination sheet for review.`;
              }
              await api.assignBundle(primaryBundle.bundleId, best.requestId);
              invalidateAll();
              showToast(`Destination set to ${best.shelterName}.`, 'success');
              return `Destination assigned to ${best.shelterName}, ${best.distanceKm.toFixed(1)} kilometers away.`;
            }
          : undefined,
    },
  });

  const quickVoiceActions = [
    { label: 'Next stop', phrase: 'next stop' },
    { label: 'Status', phrase: 'status' },
    ...(primaryBundle && !primaryValidDest
      ? [
          {
            label: primaryBundle.rerouteNeeded ? 'Reroute' : 'Choose shelter',
            phrase: primaryBundle.rerouteNeeded ? 'reroute' : 'choose shelter',
            highlight: true,
            disabled: anyPending,
          },
        ]
      : []),
    ...(primaryBundle && primaryBundle.status === 'CLAIMED' && primaryValidDest
      ? [{ label: 'Mark picked up', phrase: 'mark picked up', highlight: true, disabled: anyPending }]
      : []),
    ...(primaryBundle && primaryBundle.status === 'IN_TRANSIT' && primaryValidDest
      ? [{ label: 'Mark delivered', phrase: 'mark delivered', highlight: true, disabled: anyPending }]
      : []),
    { label: 'Read alerts', phrase: 'read alerts' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-midnight">
            My Deliveries
          </h1>
          <p className="text-sm text-midnight-muted mt-1">
            Your trips across all cities. Choose a new shelter here if a need changes.
          </p>
        </div>
        <Link
          to="/pickups"
          className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-pine hover:bg-pine-dark px-4 text-sm font-bold text-ivory shadow-sm transition-colors"
        >
          + Find Another Pickup
        </Link>
      </div>

      <div className="space-y-2">
        {activeBundles.length > 1 && (
          <div className="flex items-center justify-end gap-2 text-xs">
            <label htmlFor="voice-focus-trip" className="font-bold text-midnight-muted">
              Voice Copilot focused trip:
            </label>
            <select
              id="voice-focus-trip"
              value={primaryBundle?.bundleId ?? ''}
              onChange={(e) => setVoiceBundleId(e.target.value)}
              className="min-h-[34px] rounded-xl border border-midnight/20 bg-ivory-paper px-2.5 text-xs font-bold text-midnight"
            >
              {activeBundles.map((b) => (
                <option key={b.bundleId} value={b.bundleId}>
                  {cityOf(b)} · {formatCategoryQty(b.category, b.qty)} · {b.status}
                </option>
              ))}
            </select>
          </div>
        )}
        <VoiceDispatchPanel voice={voice} quickActions={quickVoiceActions} />
      </div>

      {/* Subtle celebration triggered ONLY after confirmed backend 200 delivery */}
      {celebration && celebration.userId === devUserId && (
        <div className="relative">
        <DeliveryJourney key={celebration.bundle.bundleId} bundle={celebration.bundle} diverted={detours.has(celebration.bundle.bundleId)}/>
        <DeliveryCelebration
          summary={celebration.message}
          onDismiss={() => setCelebration(null)}
        />
        </div>
      )}

      {bundlesQuery.error && (
        <ErrorAlert error={bundlesQuery.error} onRetry={() => void bundlesQuery.refetch()} />
      )}

      {bundlesQuery.isLoading ? (
        <SkeletonList count={2} />
      ) : activeBundles.length === 0 ? (
        <EmptyState
          illustration={<svg viewBox="-95 -94 190 110" width="188" aria-hidden="true"><BlanketVan/></svg>}
          title="No active deliveries yet"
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
                className={`run-card rounded-3xl bg-ivory-paper border-2 shadow-storybook p-5 sm:p-6 space-y-5 transition-all ${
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
                        <span className="text-xs font-bold">{cityOf(bundle)}</span>
                      </div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-midnight capitalize mt-1">
                        {formatCategoryQty(bundle.category, bundle.qty)}
                      </h2>
                    </div>
                  </div>

                  <Link className="cc-live-link" to={'/live?bundle=' + bundle.bundleId}>Live Delivery →</Link>
                  {expiryText && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-midnight bg-amber-gold-soft border border-amber-gold/60 rounded-full px-3 py-1.5">
                      <ClockSvg className="w-3.5 h-3.5 text-amber-gold-dark" />
                      <span>Claim holds: {expiryText}</span>
                    </span>
                  )}
                </div>

                {/* Animated 4-Stage Winter Delivery Stepper */}
                <DeliveryJourney bundle={bundle} diverted={detours.has(bundle.bundleId)} />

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

                  {bundle.status==='CLAIMED' && hasValidDestination && <Handoff scan stage="pickup" bundle={bundle}/>}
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
                  className="rounded-2xl bg-ivory-paper border border-pine/25 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm"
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
                        {cityOf(b)} · To {shelter ? shelter.name : b.targetShelterId} ·{' '}
                        {b.deliveredAt ? formatRelativeAge(b.deliveredAt) : 'Delivered'}
                      </p>
                    </div>
                  </div>
                  <Receipt bundle={b} from={locationMap.get(b.collectionPointId)?.name??b.collectionPointId} to={shelter?.name??b.targetShelterId??''}/>
                  {b.receivedQty !== undefined ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-pine text-ivory px-3 py-1 text-xs font-bold shrink-0">
                      <CheckRibbonSvg className="w-3.5 h-3.5" />
                      Confirmed ({b.receivedQty})
                    </span>
                  ) : (
                    <Handoff stage="receipt" bundle={b}/>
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
