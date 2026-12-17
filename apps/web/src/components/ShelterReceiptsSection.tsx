import { formatCategoryQty, type Bundle } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CategoryBadge, formatRelativeAge } from './ui';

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
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  return (
    <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <CategoryBadge category={bundle.category} />
          <span className="text-xs font-semibold text-amber-900">Awaiting Confirmation</span>
        </div>
        <p className="text-sm font-bold text-slate-900 capitalize">
          {formatCategoryQty(bundle.category, bundle.qty)}
        </p>
        <p className="text-xs text-slate-600">
          Delivered by <strong>{bundle.claimedByName || 'Volunteer'}</strong>{' '}
          {bundle.deliveredAt ? formatRelativeAge(bundle.deliveredAt) : ''}
        </p>
      </div>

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
              className="w-20 min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={confirmMutation.isPending}
            className="min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold px-4"
          >
            {confirmMutation.isPending ? 'Confirming…' : 'Confirm Receipt'}
          </button>
        </form>
      ) : (
        <span className="text-xs text-slate-500">Pending coordinator sign-off</span>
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

  if (awaiting.length === 0 && confirmed.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      {awaiting.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="text-base font-bold text-slate-900">
            Awaiting Confirmation ({awaiting.length})
          </h2>
          <div className="grid gap-2.5">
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
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-700">
            Verified Receipts ({confirmed.length})
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {confirmed.slice(0, 6).map((b) => {
              const hasDiff = b.receivedQty !== b.qty;
              return (
                <div
                  key={b.bundleId}
                  className="rounded-xl bg-white border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900 capitalize">
                      {formatCategoryQty(b.category, b.receivedQty ?? b.qty)}
                    </p>
                    <p className="text-slate-500">
                      From {b.claimedByName || 'Volunteer'}
                      {hasDiff ? ` (logged ${b.qty})` : ''}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold border ${
                      hasDiff
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {hasDiff ? 'Adjusted' : '✓ Verified'}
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
