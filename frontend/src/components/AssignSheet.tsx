import { useSheetFocus } from './useSheetFocus';
import { formatCategoryQty, type Bundle, type BundleMatch } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiClientError, getErrorMessage } from '../api';
import { useToast } from '../context/ToastContext';
import {
  CategoryIllustration,
  MapPinSvg,
  ShelterHouseIllustration,
} from './illustrations/WinterIcons';
import {
  EmptyState,
  ErrorAlert,
  FreshnessBadge,
  HoldStalePill,
  SkeletonList,
  SurgeBadge,
  UrgencyChip,
} from './ui';

export function AssignSheet({
  bundle,
  onClose,
}: {
  bundle: Bundle;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [acknowledgedHoldIds, setAcknowledgedHoldIds] = useState<Set<string>>(new Set());

  const sheet = useSheetFocus();
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const matchesQuery = useQuery({
    queryKey: ['bundle-matches', bundle.bundleId],
    queryFn: () => api.getBundleMatches(bundle.bundleId),
    staleTime: 0,
  });

  const assignMutation = useMutation({
    mutationFn: (match: BundleMatch) => api.assignBundle(bundle.bundleId, match.requestId),
    onSuccess: (_updated, match) => {
      showToast(`Destination set to ${match.shelterName}. Ready to roll!`, 'success');
      void queryClient.invalidateQueries({ queryKey: ['bundles'] });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiClientError && err.code === 'NEED_ALREADY_COVERED') {
        showToast(err.message, 'warning');
        void matchesQuery.refetch();
        return;
      }
      showToast(getErrorMessage(err), 'error');
    },
  });

  return (
    <div
      ref={sheet} tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-50 bg-midnight/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-up w-full sm:max-w-xl max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-ivory-paper border border-midnight/15 shadow-storybook-hover p-5 sm:p-6 space-y-4">
        <div className="w-12 h-1.5 rounded-full bg-midnight/15 mx-auto sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-12 w-12 shrink-0 rounded-2xl bg-frost-light border border-frost-deep flex items-center justify-center">
              <CategoryIllustration category={bundle.category} className="w-9 h-9" />
            </div>
            <div>
              <h2 id="assign-sheet-title" className="font-display text-xl font-bold text-midnight">
                {bundle.rerouteNeeded ? 'Choose a New Shelter' : 'Choose Shelter Destination'}
              </h2>
              <p className="text-xs sm:text-sm text-midnight-muted mt-0.5">
                Ranked shelters needing{' '}
                <strong className="text-midnight">
                  {formatCategoryQty(bundle.category, bundle.qty)}
                </strong>{' '}
                by urgency, remaining need, and distance.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-midnight/15 bg-ivory text-midnight hover:bg-frost-light flex items-center justify-center shrink-0 transition-colors"
            aria-label="Close destination selector"
          >
            ✕
          </button>
        </div>

        {bundle.rerouteNeeded && (
          <div className="rounded-2xl bg-cranberry-soft border border-cranberry/35 px-3.5 py-2.5 text-xs text-cranberry-dark font-medium">
            Previous shelter destination was released ({bundle.rerouteReason || 'shelter need reduced'}).
            Showing freshly ranked open shelters below.
          </div>
        )}

        {matchesQuery.error && (
          <ErrorAlert error={matchesQuery.error} onRetry={() => void matchesQuery.refetch()} />
        )}

        {matchesQuery.isLoading ? (
          <SkeletonList count={3} />
        ) : (matchesQuery.data ?? []).length === 0 ? (
          <EmptyState
            illustration={<ShelterHouseIllustration className="w-14 h-14" />}
            title="No open shelter needs for this category right now"
            description="All matching shelter requests are currently covered. You can hold your claim briefly or release the bundle back to the board."
          />
        ) : (
          <div className="space-y-3">
            {(matchesQuery.data ?? []).map((match, idx) => {
              const isHeld = Boolean(match.holdStale);
              const holdAck = acknowledgedHoldIds.has(match.requestId);
              const firstVerifiedIdx = (matchesQuery.data ?? []).findIndex((m) => !m.holdStale);
              const isBestVerified = !isHeld && idx === firstVerifiedIdx;

              return (
                <div
                  key={match.requestId}
                  className={`rounded-2xl border p-4 flex flex-col gap-3 transition-all ${
                    isHeld
                      ? 'bg-cranberry-soft/35 border-cranberry/40'
                      : isBestVerified
                        ? 'bg-ivory border-amber-gold/70 shadow-sm'
                        : 'bg-ivory/60 border-midnight/12 hover:border-pine/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <ShelterHouseIllustration className="w-10 h-10 shrink-0" />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isHeld ? (
                            <HoldStalePill reasons={match.holdReasons} />
                          ) : (
                            isBestVerified && (
                              <span className="rounded-full bg-amber-gold text-midnight px-2.5 py-0.5 text-[11px] font-extrabold">
                                Best Match
                              </span>
                            )
                          )}
                          <h3 className="font-display text-base font-bold text-midnight">
                            {match.shelterName}
                          </h3>
                        </div>
                        {match.shelterArea && (
                          <p className="text-xs text-midnight-muted mt-0.5 flex items-center gap-1">
                            <MapPinSvg className="w-3.5 h-3.5 shrink-0" />
                            <span>{match.shelterArea}</span>
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <SurgeBadge level={match.surgeLevel} />
                      <UrgencyChip
                        urgency={match.effectiveUrgency}
                        escalatedFrom={match.urgency}
                      />
                    </div>
                  </div>

                  {/* Data Freshness Badges */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <FreshnessBadge kind="NEED" timestamp={match.requestUpdatedAt} />
                    <FreshnessBadge kind="FORECAST" timestamp={match.weatherFetchedAt} />
                    <FreshnessBadge kind="STOCK" timestamp={match.stockReportedAt} />
                  </div>

                  {isHeld && (
                    <div
                      role="note"
                      className="rounded-xl bg-cranberry-soft border border-cranberry/35 px-3 py-2 text-xs text-cranberry-dark space-y-1"
                    >
                      <p className="font-bold">
                        Automatic recommendation held — verify shelter status before dispatch:
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {(match.holdReasons ?? ['Underlying shelter report is stale.']).map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs text-midnight">
                    <span className="rounded-xl bg-ivory-paper border border-midnight/12 px-2.5 py-1.5 font-medium">
                      Remaining need: <strong>{match.qtyOpen}</strong>
                    </span>
                    <span className="rounded-xl bg-ivory-paper border border-midnight/12 px-2.5 py-1.5 font-medium">
                      Distance: <strong>{match.distanceKm.toFixed(1)} km</strong>
                    </span>
                    <span className="text-midnight-muted ml-auto text-[11px] font-semibold">
                      Match score {match.score.toFixed(0)}
                    </span>
                  </div>

                  {isHeld && !holdAck ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setAcknowledgedHoldIds((prev) => new Set([...prev, match.requestId]))
                        }
                        className="flex-1 min-h-[44px] rounded-xl border border-cranberry/45 bg-ivory-paper hover:bg-ivory text-cranberry-dark text-xs sm:text-sm font-bold px-3 transition-colors"
                      >
                        Acknowledge Stale Data to Assign…
                      </button>
                      <Link
                        to={`/shelters/${match.shelterId}`}
                        onClick={onClose}
                        className="min-h-[44px] inline-flex items-center rounded-xl border border-midnight/20 bg-ivory px-3 text-xs font-bold text-midnight hover:bg-frost-light"
                      >
                        Inspect Shelter →
                      </Link>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={assignMutation.isPending}
                      onClick={() => assignMutation.mutate(match)}
                      className={`w-full min-h-[44px] rounded-xl active:scale-[0.99] disabled:bg-midnight/25 text-ivory text-sm font-bold transition-all shadow-sm ${
                        isHeld
                          ? 'bg-cranberry hover:bg-cranberry-dark'
                          : 'bg-pine hover:bg-pine-dark'
                      }`}
                    >
                      {assignMutation.isPending
                        ? 'Assigning destination…'
                        : isHeld
                          ? `Override Hold & Deliver to ${match.shelterName}`
                          : `Deliver to ${match.shelterName}`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
