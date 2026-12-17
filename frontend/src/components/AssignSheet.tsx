import { formatCategoryQty, type Bundle, type BundleMatch } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiClientError, getErrorMessage } from '../api';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorAlert, SkeletonList, SurgeBadge, UrgencyChip } from './ui';

export function AssignSheet({
  bundle,
  onClose,
}: {
  bundle: Bundle;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const matchesQuery = useQuery({
    queryKey: ['bundle-matches', bundle.bundleId],
    queryFn: () => api.getBundleMatches(bundle.bundleId),
  });

  const assignMutation = useMutation({
    mutationFn: (match: BundleMatch) => api.assignBundle(bundle.bundleId, match.requestId),
    onSuccess: (_updated, match) => {
      showToast(`Destination set to ${match.shelterName}!`, 'success');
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
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-sheet-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="assign-sheet-title" className="text-lg font-bold text-slate-900">
              Choose Shelter Destination
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Top ranked shelters needing{' '}
              <strong className="text-slate-900">
                {formatCategoryQty(bundle.category, bundle.qty)}
              </strong>{' '}
              by urgency, open need, and distance.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center"
            aria-label="Close destination selector"
          >
            ✕
          </button>
        </div>

        {matchesQuery.error && (
          <ErrorAlert error={matchesQuery.error} onRetry={() => void matchesQuery.refetch()} />
        )}

        {matchesQuery.isLoading ? (
          <SkeletonList count={3} />
        ) : (matchesQuery.data ?? []).length === 0 ? (
          <EmptyState
            title="No open shelter needs for this category right now"
            description="All matching requests are currently covered. You can hold your claim briefly or release the bundle back to the board."
          />
        ) : (
          <div className="space-y-2.5">
            {(matchesQuery.data ?? []).map((match, idx) => (
              <div
                key={match.requestId}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col gap-3 hover:border-sky-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {idx === 0 && (
                        <span className="rounded-md bg-sky-700 text-white px-2 py-0.5 text-[11px] font-bold">
                          Best Match
                        </span>
                      )}
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        {match.shelterName}
                      </h3>
                    </div>
                    {match.shelterArea && (
                      <p className="text-xs text-slate-500 mt-0.5">{match.shelterArea}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <SurgeBadge level={match.surgeLevel} />
                    <UrgencyChip
                      urgency={match.effectiveUrgency}
                      escalatedFrom={match.urgency}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
                  <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-medium">
                    Open need: <strong>{match.qtyOpen}</strong>
                  </span>
                  <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-medium">
                    Distance: <strong>{match.distanceKm.toFixed(1)} km</strong>
                  </span>
                  <span className="text-slate-400 ml-auto">Score {match.score.toFixed(0)}</span>
                </div>

                <button
                  type="button"
                  disabled={assignMutation.isPending}
                  onClick={() => assignMutation.mutate(match)}
                  className="w-full min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
                >
                  {assignMutation.isPending ? 'Assigning…' : `Deliver to ${match.shelterName}`}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
