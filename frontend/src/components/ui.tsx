import {
  CATEGORY_LABELS,
  type BundleStatus,
  type Category,
  type Role,
  type SurgeLevel,
  type Urgency,
} from '@blanket-run/shared';
import React from 'react';
import { getErrorMessage } from '../api';

export function UrgencyChip({
  urgency,
  escalatedFrom,
}: {
  urgency: Urgency;
  escalatedFrom?: Urgency;
}) {
  const styles: Record<Urgency, string> = {
    HIGH: 'bg-rose-100 text-rose-800 border-rose-200',
    MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
    LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const wasEscalated = escalatedFrom && escalatedFrom !== urgency;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[urgency]}`}
    >
      {urgency}
      {wasEscalated && (
        <span className="text-[10px] font-normal opacity-80">(from {escalatedFrom})</span>
      )}
    </span>
  );
}

export function SurgeBadge({
  level,
  minC,
}: {
  level?: SurgeLevel;
  minC?: number;
}) {
  if (!level || level === 'NONE') return null;

  if (level === 'COLD_NIGHT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-900 text-sky-50 border border-sky-700 px-2.5 py-0.5 text-xs font-semibold">
        ❄ Cold Night{minC !== undefined ? ` (${Math.round(minC)}°C)` : ''}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 text-xs font-semibold">
      Cold Watch{minC !== undefined ? ` (${Math.round(minC)}°C)` : ''}
    </span>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span className="inline-flex items-center rounded-lg bg-sky-50 text-sky-900 border border-sky-200 px-2.5 py-1 text-xs font-semibold">
      {CATEGORY_LABELS[category]}
    </span>
  );
}

export function StatusBadge({ status }: { status: BundleStatus }) {
  const styles: Record<BundleStatus, string> = {
    AVAILABLE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    CLAIMED: 'bg-sky-50 text-sky-800 border-sky-200',
    IN_TRANSIT: 'bg-amber-50 text-amber-900 border-amber-200',
    DELIVERED: 'bg-slate-100 text-slate-700 border-slate-300',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const labels: Record<BundleStatus, string> = {
    AVAILABLE: 'Available',
    CLAIMED: 'Claimed',
    IN_TRANSIT: 'In Transit',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  const labels: Record<Role, string> = {
    VOLUNTEER: 'Volunteer',
    COLLECTION_ADMIN: 'Collection Admin',
    SHELTER_COORD: 'Shelter Coordinator',
    ADMIN: 'Admin',
  };
  return (
    <span className="inline-flex items-center rounded-md bg-sky-100 text-sky-900 px-2 py-0.5 text-xs font-medium">
      {labels[role]}
    </span>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
        >
          <div className="flex justify-between">
            <div className="h-4 w-28 rounded bg-slate-200" />
            <div className="h-4 w-16 rounded bg-slate-200" />
          </div>
          <div className="h-5 w-3/4 rounded bg-slate-200" />
          <div className="h-10 w-full rounded-xl bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center">
      <p className="text-base font-semibold text-slate-800">{title}</p>
      <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorAlert({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-900 flex items-center justify-between gap-3"
    >
      <span>{getErrorMessage(error)}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[44px] px-3 rounded-lg bg-white border border-rose-300 text-rose-800 font-medium text-xs hover:bg-rose-100"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function formatRelativeAge(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function formatTimeRemaining(expiresIso?: string): string | null {
  if (!expiresIso) return null;
  const diffMs = new Date(expiresIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Claim expired';
  const totalMins = Math.ceil(diffMs / 60_000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) {
    return `Claim expires in ${hrs}h ${mins}m`;
  }
  return `Claim expires in ${mins}m`;
}
