import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatCategoryQty,
  type Category,
} from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, getErrorMessage } from '../api';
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

export function CollectionPointDetailPage({
  renderPhotoIntake,
}: {
  renderPhotoIntake?: (collectionPointId: string) => React.ReactNode;
}) {
  const { id = '' } = useParams<{ id: string }>();
  const { devUserId, canManageCollectionPoint } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [category, setCategory] = useState<Category>('BLANKET');
  const [qty, setQty] = useState<number>(12);
  const [note, setNote] = useState<string>('');

  const cpQuery = useQuery({
    queryKey: ['location', id, devUserId],
    queryFn: () => api.getLocation(id),
    enabled: Boolean(id),
  });

  const summaryQuery = useQuery({
    queryKey: ['inventory-summary', devUserId],
    queryFn: () => api.getInventorySummary(),
  });

  const bundlesQuery = useQuery({
    queryKey: ['bundles', 'cp', id, devUserId],
    queryFn: () => api.getBundles({ collectionPointId: id }),
    enabled: Boolean(id),
  });

  const canManage = canManageCollectionPoint(id);
  const cpSummary = (summaryQuery.data ?? []).find((s) => s.collectionPointId === id);

  const createBundleMutation = useMutation({
    mutationFn: () =>
      api.createBundle({
        collectionPointId: id,
        category,
        qty,
        note: note.trim() || undefined,
      }),
    onSuccess: (created) => {
      showToast(`Logged ${formatCategoryQty(created.category, created.qty)}!`, 'success');
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['bundles'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  const cancelBundleMutation = useMutation({
    mutationFn: (bundleId: string) => api.cancelBundle(bundleId),
    onSuccess: () => {
      showToast('Bundle cancelled.', 'info');
      void queryClient.invalidateQueries({ queryKey: ['bundles'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createBundleMutation.mutate();
  };

  if (cpQuery.isLoading) {
    return <SkeletonList count={3} />;
  }

  if (cpQuery.error || !cpQuery.data) {
    return (
      <ErrorAlert
        error={cpQuery.error ?? new Error('Collection point not found')}
        onRetry={() => void cpQuery.refetch()}
      />
    );
  }

  const cp = cpQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/collection-points"
          className="inline-flex items-center text-xs font-semibold text-sky-700 hover:underline mb-2"
        >
          ← All Collection Points
        </Link>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{cp.name}</h1>
              <p className="text-sm text-slate-600">{cp.area}</p>
            </div>
            <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
              Open {cp.openHours}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Coordinator: {cp.contactName} · {cp.contactPhone}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
            {CATEGORIES.map((cat) => {
              const stock = cpSummary?.byCategory[cat];
              return (
                <div
                  key={cat}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-center"
                >
                  <span className="block text-[11px] font-medium text-slate-500">
                    {CATEGORY_LABELS[cat]}
                  </span>
                  <span className="text-lg font-bold text-slate-900">{stock?.qty ?? 0}</span>
                  <span className="block text-[10px] text-slate-400">
                    {stock?.bundleCount ?? 0} bundles
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {canManage ? (
        <section className="rounded-2xl bg-white border border-sky-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Log Donation Bundle</h2>
              <p className="text-xs text-slate-500">
                Pack sorted items into a single bundle for a volunteer to claim and deliver.
              </p>
            </div>
            {renderPhotoIntake && renderPhotoIntake(id)}
          </div>

          <form onSubmit={handleSubmit} className="grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label
                htmlFor="bundle-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Category
              </label>
              <select
                id="bundle-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bundle-qty"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Quantity (1–200)
              </label>
              <input
                id="bundle-qty"
                type="number"
                min={1}
                max={200}
                required
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="bundle-note"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Note (optional)
              </label>
              <input
                id="bundle-note"
                type="text"
                maxLength={200}
                placeholder="e.g. Heavy wool, dry-cleaned"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={createBundleMutation.isPending}
              className="min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-white text-sm font-bold px-4"
            >
              {createBundleMutation.isPending ? 'Saving…' : '+ Add Bundle'}
            </button>
          </form>
        </section>
      ) : (
        <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-3 text-xs text-slate-600">
          Collection point admins assigned to <strong>{cp.name}</strong> can log or cancel bundles
          here.
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Bundles at {cp.name} ({(bundlesQuery.data ?? []).length})
        </h2>

        {bundlesQuery.error && (
          <ErrorAlert error={bundlesQuery.error} onRetry={() => void bundlesQuery.refetch()} />
        )}

        {bundlesQuery.isLoading ? (
          <SkeletonList count={3} />
        ) : (bundlesQuery.data ?? []).length === 0 ? (
          <EmptyState
            title="No bundles logged at this hub yet"
            description="Logged donation bundles will appear here with real-time pickup status."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(bundlesQuery.data ?? []).map((b) => (
              <div
                key={b.bundleId}
                className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge category={b.category} />
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-base font-bold text-slate-900 capitalize">
                    {formatCategoryQty(b.category, b.qty)}
                  </p>
                  {b.note && <p className="text-xs text-slate-600">“{b.note}”</p>}
                  <p className="text-xs text-slate-400">
                    Logged {formatRelativeAge(b.createdAt)}
                    {b.claimedByName ? ` · Claimed by ${b.claimedByName}` : ''}
                  </p>
                </div>

                {canManage && b.status === 'AVAILABLE' && (
                  <button
                    type="button"
                    disabled={cancelBundleMutation.isPending}
                    onClick={() => cancelBundleMutation.mutate(b.bundleId)}
                    className="self-start min-h-[44px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 text-xs font-semibold text-rose-800 disabled:opacity-50"
                  >
                    Cancel bundle
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
