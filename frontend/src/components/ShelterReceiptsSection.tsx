import { Handoff } from './Handoff';
import { formatCategoryQty, type Bundle } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CategoryIllustration, CheckRibbonSvg } from './illustrations/WinterIcons';
import { CategoryBadge, ErrorAlert, formatRelativeAge } from './ui';

function ConfirmDeliveryRow({
  bundle,
  canManage,
}: {
  bundle: Bundle;
  canManage: boolean;
}) {
  const [receivedQty, setReceivedQty] = useState<number>(bundle.qty);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const confirmMutation = useMutation({
    mutationFn: () => api.confirmBundleReceipt(bundle.bundleId, { receivedQty }),
    onSuccess: (updated) => {
      const diff = (updated.receivedQty ?? updated.qty) - updated.qty;
      showToast(
        diff === 0
          ? `Confirmed receipt of ${formatCategoryQty(updated.category, updated.qty)}!`
          : `Confirmed ${updated.receivedQty} received (adjusted stock by ${diff > 0 ? `+${diff}` : diff}).`,
        diff === 0 ? 'success' : 'warning',
      );
      void queryClient.invalidateQueries({ queryKey: ['bundles'] });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      void queryClient.invalidateQueries({ queryKey: ['impact'] });
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  return (
    <div className="rounded-2xl bg-amber-gold-soft/75 border border-amber-gold/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 shrink-0 rounded-xl bg-ivory-paper border border-amber-gold/40 flex items-center justify-center">
          <CategoryIllustration category={bundle.category} className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={bundle.category} />
            <span className="text-xs font-bold text-midnight">Awaiting Confirmation</span>
          </div>
          <p className="font-display text-base font-bold text-midnight capitalize">
            {formatCategoryQty(bundle.category, bundle.qty)}
          </p>
          <p className="text-xs text-midnight-muted">
            Delivered by <strong className="text-midnight">{bundle.claimedByName || 'Volunteer'}</strong>{' '}
            {bundle.deliveredAt ? formatRelativeAge(bundle.deliveredAt) : ''}
          </p>
        </div>
      </div>

      {canManage&&<Handoff scan stage="receipt" bundle={bundle}/>}
      {canManage ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            confirmMutation.mutate();
          }}
          className="flex items-center gap-2"
        >
          <div>
            <label htmlFor={`recv-${bundle.bundleId}`} className="sr-only">
              Received quantity
            </label>
            <input
              id={`recv-${bundle.bundleId}`}
              type="number"
              min={0}
              max={200}
              required
              value={receivedQty}
              onChange={(e) => setReceivedQty(Number(e.target.value))}
              className="w-20 min-h-[44px] rounded-xl border border-midnight/20 bg-ivory-paper px-2.5 text-sm font-bold text-midnight"
            />
          </div>
          <button
            type="submit"
            disabled={confirmMutation.isPending}
            className="min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark disabled:bg-midnight/25 text-ivory text-xs sm:text-sm font-bold px-4 shadow-sm transition-colors"
          >
            {confirmMutation.isPending ? 'Confirming…' : 'Confirm Receipt'}
          </button>
        </form>
      ) : (
        <span className="text-xs font-medium text-midnight-muted">Pending coordinator sign-off</span>
      )}
    </div>
  );
}

export function ShelterReceiptsSection({
  shelterId,
  canManage,
}: {
  shelterId: string;
  canManage: boolean;
}) {
  const { devUserId } = useAuth();

  const deliveredQuery = useQuery({
    queryKey: ['bundles', 'DELIVERED', shelterId, devUserId],
    queryFn: () =>
      api.getBundles({
        status: 'DELIVERED',
        targetShelterId: shelterId,
      }),
    refetchInterval: 8_000,
  });

  const delivered = deliveredQuery.data ?? [];
  const awaiting = delivered.filter((b) => b.receivedQty === undefined);
  const confirmed = delivered.filter((b) => b.receivedQty !== undefined);

  if (deliveredQuery.isError) {
    return <ErrorAlert error={deliveredQuery.error} onRetry={() => void deliveredQuery.refetch()} />;
  }
  if (awaiting.length === 0 && confirmed.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4">
      {awaiting.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="font-display text-lg font-bold text-midnight">
            Awaiting Receipt Confirmation ({awaiting.length})
          </h2>
          <div className="grid gap-3">
            {awaiting.map((bundle) => (
              <ConfirmDeliveryRow
                key={bundle.bundleId}
                bundle={bundle}
                canManage={canManage}
              />
            ))}
          </div>
        </div>
      )}

      {confirmed.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="font-display text-base font-bold text-midnight">
            Verified Receipts ({confirmed.length})
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {confirmed.map((b) => {
              const hasDiff = b.receivedQty !== b.qty;
              return (
                <div
                  key={b.bundleId}
                  className="rounded-2xl bg-ivory-paper border border-midnight/12 p-3.5 flex items-center justify-between gap-2 text-xs shadow-sm"
                >
                  <div>
                    <p className="font-bold text-midnight capitalize">
                      {formatCategoryQty(b.category, b.receivedQty ?? b.qty)}
                    </p>
                    <p className="text-midnight-muted">
                      From {b.claimedByName || 'Volunteer'}
                      {hasDiff ? ` (logged ${b.qty})` : ''}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold border ${
                      hasDiff
                        ? 'bg-amber-gold-soft border-amber-gold/50 text-midnight'
                        : 'bg-pine-soft border-pine/25 text-pine-dark'
                    }`}
                  >
                    {!hasDiff && <CheckRibbonSvg className="w-3.5 h-3.5" />}
                    {hasDiff ? 'Adjusted' : 'Verified'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
