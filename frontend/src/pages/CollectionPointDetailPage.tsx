import { Handoff } from '../components/Handoff';
import { cityOf } from '@blanket-run/shared';
import { OtherCity } from '../context/CityContext';
import { useCity } from '../context/CityContext';
import { Building } from '../components/illustrations/Building';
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

  const { city } = useCity();
  const cpQuery = useQuery({
    queryKey: ['location', id, devUserId],
    queryFn: () => api.getLocation(id),
    enabled: Boolean(id),
  });

  const summaryQuery = useQuery({
    queryKey: ['inventory-summary', devUserId, city],
    queryFn: () => api.getInventorySummary(city),
  });

  const bundlesQuery = useQuery({
    queryKey: ['bundles', 'cp', id, devUserId, city],
    queryFn: () => api.getBundles({ collectionPointId: id }, city),
    enabled: Boolean(id),
    refetchInterval: 8_000,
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
      showToast('Bundle cancelled and removed from the pickup board.', 'info');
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
  if (cityOf(cp) !== city) return <OtherCity city={cityOf(cp)} />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/collection-points"
          className="inline-flex items-center min-h-[36px] text-xs font-bold text-pine hover:underline mb-2"
        >
          ← All Collection Points
        </Link>

        <div className="rounded-3xl bg-ivory-paper border border-midnight/12 shadow-storybook p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <Building id={id}/>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-midnight">
                  {cp.name}
                </h1>
                <p className="text-sm text-midnight-muted flex items-center gap-1 mt-0.5">
                  <MapPinSvg className="w-4 h-4 text-pine shrink-0" />
                  <span>{cp.area}</span>
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-frost-light border border-frost-deep px-3 py-2 text-xs font-semibold text-midnight">
              <ClockSvg className="w-3.5 h-3.5 text-pine" />
              Open {cp.openHours}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs">
            <p className="text-midnight-muted">
              Hub Coordinator: <strong className="text-midnight">{cp.contactName}</strong> ·{' '}
              {cp.contactPhone}
            </p>
            <Link className="inline-flex items-center min-h-[44px] font-bold text-pine hover:underline"
              to={`/pickups?hub=${encodeURIComponent(cp.locationId)}`}>
              View pickups at this hub →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
            {CATEGORIES.map((cat) => {
              const stock = cpSummary?.byCategory[cat];
              return (
                <div
                  key={cat}
                  className="rounded-2xl bg-ivory border border-midnight/10 p-3 flex flex-col items-center text-center gap-1"
                >
                  <CategoryIllustration category={cat} className="w-8 h-8" />
                  <span className="font-display text-xl font-bold text-midnight">
                    {stock?.qty ?? 0}
                  </span>
                  <span className="text-[11px] font-semibold text-midnight-muted">
                    {CATEGORY_LABELS[cat]}
                  </span>
                  <span className="text-[10px] text-midnight-muted/80">
                    {stock?.bundleCount ?? 0} {stock?.bundleCount === 1 ? 'bundle' : 'bundles'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {canManage ? (
        <section className="rounded-3xl bg-ivory-paper border-2 border-pine/30 shadow-storybook p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-midnight">Log Donation Bundle</h2>
              <p className="text-xs sm:text-sm text-midnight-muted mt-0.5">
                Pack sorted winter items into a bundle for a volunteer to claim and deliver.
              </p>
            </div>
            {renderPhotoIntake && renderPhotoIntake(id)}
          </div>

          <form onSubmit={handleSubmit} className="grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label
                htmlFor="bundle-category"
                className="block text-xs font-bold text-midnight mb-1"
              >
                Category
              </label>
              <select
                id="bundle-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory px-3 text-sm font-medium text-midnight"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bundle-qty" className="block text-xs font-bold text-midnight mb-1">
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
                className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory px-3 text-sm font-medium text-midnight"
              />
            </div>

            <div>
              <label htmlFor="bundle-note" className="block text-xs font-bold text-midnight mb-1">
                Note (optional)
              </label>
              <input
                id="bundle-note"
                type="text"
                maxLength={200}
                placeholder="e.g. Heavy wool, freshly cleaned"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory px-3 text-sm text-midnight"
              />
            </div>

            <button
              type="submit"
              disabled={createBundleMutation.isPending}
              className="min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark disabled:bg-midnight/25 text-ivory text-sm font-bold px-4 shadow-sm transition-colors"
            >
              {createBundleMutation.isPending ? 'Saving…' : '+ Add Bundle'}
            </button>
          </form>
        </section>
      ) : (
        <div className="rounded-2xl bg-frost-light border border-frost-deep px-4 py-3 text-xs sm:text-sm text-midnight-muted">
          Collection admins assigned to <strong className="text-midnight">{cp.name}</strong> can add
          or cancel donation bundles here.
        </div>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-midnight">
          Bundles at {cp.name} ({(bundlesQuery.data ?? []).length})
        </h2>

        {bundlesQuery.error && (
          <ErrorAlert error={bundlesQuery.error} onRetry={() => void bundlesQuery.refetch()} />
        )}

        {bundlesQuery.isLoading ? (
          <SkeletonList count={3} />
        ) : (bundlesQuery.data ?? []).length === 0 ? (
          <EmptyState
            illustration={<DonationBoxIllustration className="w-14 h-14" />}
            title="No bundles logged at this hub yet"
            description="Logged donation bundles will appear here with live pickup status."
          />
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2">
            {(bundlesQuery.data ?? []).map((b) => (
              <div
                key={b.bundleId}
                className="rounded-2xl bg-ivory-paper border border-midnight/12 shadow-storybook p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="h-12 w-12 shrink-0 rounded-xl bg-frost-light border border-frost-deep flex items-center justify-center">
                    <CategoryIllustration category={b.category} className="w-9 h-9" />
                  </div>
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <CategoryBadge category={b.category} />
                      <StatusBadge status={b.status} />
                    </div>
                    <p className="font-display text-lg font-bold text-midnight capitalize">
                      {formatCategoryQty(b.category, b.qty)}
                    </p>
                    {b.note && <p className="text-xs text-midnight-muted italic">“{b.note}”</p>}
                    <p className="text-xs text-midnight-muted/80">
                      Logged {formatRelativeAge(b.createdAt)}
                      {b.claimedByName ? ` · Claimed by ${b.claimedByName}` : ''}
                    </p>
                  </div>
                </div>

                {canManage && b.status==='CLAIMED' && b.requestId && <Handoff stage="pickup" bundle={b}/>}
                {canManage && b.status === 'AVAILABLE' && (
                  <button
                    type="button"
                    disabled={cancelBundleMutation.isPending}
                    onClick={() => cancelBundleMutation.mutate(b.bundleId)}
                    className="self-start min-h-[44px] rounded-xl border border-cranberry/35 bg-cranberry-soft hover:bg-cranberry/15 px-4 text-xs font-bold text-cranberry-dark disabled:opacity-50 transition-colors"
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
