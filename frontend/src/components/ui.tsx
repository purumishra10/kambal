import {
  assessFreshness,
  CATEGORY_LABELS,
  FRESHNESS_THRESHOLDS_HOURS,
  type BundleStatus,
  type Category,
  type FreshnessKind,
  type Role,
  type SurgeLevel,
  type Urgency,
} from '@blanket-run/shared';
import React from 'react';
import { getErrorMessage } from '../api';
import {
  AlertBeaconSvg,
  PineTreeIllustration,
  SnowflakeIcon,
} from './illustrations/WinterIcons';

export function UrgencyChip({
  urgency,
  escalatedFrom,
}: {
  urgency: Urgency;
  escalatedFrom?: Urgency;
}) {
  const styles: Record<Urgency, string> = {
    HIGH: 'bg-cranberry-soft text-cranberry-dark border-cranberry/30',
    MEDIUM: 'bg-amber-gold-soft text-midnight border-amber-gold/50',
    LOW: 'bg-frost-light text-midnight-muted border-frost-deep',
  };

  const dotColors: Record<Urgency, string> = {
    HIGH: 'bg-cranberry',
    MEDIUM: 'bg-amber-gold-dark',
    LOW: 'bg-midnight-muted',
  };

  const wasEscalated = escalatedFrom && escalatedFrom !== urgency;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[urgency]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotColors[urgency]}`} aria-hidden="true" />
      <span>{urgency}</span>
      {wasEscalated && (
        <span className="text-[10px] font-medium opacity-80">(from {escalatedFrom})</span>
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
      <span className="inline-flex items-center gap-1 rounded-full bg-midnight text-frost border border-frost/30 px-2.5 py-0.5 text-xs font-semibold shadow-sm">
        <SnowflakeIcon className="w-3.5 h-3.5 text-amber-gold" />
        <span>Cold Night{minC !== undefined ? ` · ${Math.round(minC)}°C` : ''}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-frost text-midnight border border-frost-deep px-2.5 py-0.5 text-xs font-semibold">
      <SnowflakeIcon className="w-3.5 h-3.5 text-midnight-soft" />
      <span>Cold Watch{minC !== undefined ? ` · ${Math.round(minC)}°C` : ''}</span>
    </span>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span className="inline-flex items-center rounded-lg bg-frost-light text-midnight border border-frost-deep px-2.5 py-1 text-xs font-semibold">
      {CATEGORY_LABELS[category]}
    </span>
  );
}

export function StatusBadge({ status }: { status: BundleStatus }) {
  const styles: Record<BundleStatus, string> = {
    AVAILABLE: 'bg-pine-soft text-pine-dark border-pine/25',
    CLAIMED: 'bg-frost-light text-midnight border-frost-deep',
    IN_TRANSIT: 'bg-amber-gold-soft text-midnight border-amber-gold/55',
    DELIVERED: 'bg-pine text-ivory border-pine-dark',
    CANCELLED: 'bg-cranberry-soft text-cranberry-dark border-cranberry/30',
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
      className={`animate-status-pop inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function RoleBadge({
  role,
  inverted = false,
}: {
  role: Role;
  inverted?: boolean;
}) {
  const labels: Record<Role, string> = {
    VOLUNTEER: 'Volunteer',
    COLLECTION_ADMIN: 'Collection Admin',
    SHELTER_COORD: 'Shelter Coordinator',
    ADMIN: 'System Admin',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
        inverted
          ? 'bg-amber-gold/20 text-amber-gold border-amber-gold/40'
          : 'bg-frost text-midnight border-frost-deep'
      }`}
    >
      {labels[role]}
    </span>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-3.5" role="status" aria-label="Loading">
      <SnowflakeIcon className="loading-flake w-8 h-8 text-pine mx-auto"/>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-2xl bg-ivory-paper border border-midnight/10 p-5 space-y-3"
        >
          <div className="flex justify-between">
            <div className="h-4 w-28 rounded-full bg-frost" />
            <div className="h-4 w-16 rounded-full bg-frost" />
          </div>
          <div className="h-5 w-3/4 rounded-lg bg-ivory-warm" />
          <div className="h-11 w-full rounded-xl bg-frost-light" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  illustration,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  illustration?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl bg-ivory-paper border border-dashed border-midnight/20 p-8 text-center shadow-storybook">
      <div className="flex justify-center mb-3">
        {illustration ?? <PineTreeIllustration className="w-12 h-14 opacity-85" />}
      </div>
      <p className="font-display text-lg font-bold text-midnight">{title}</p>
      <p className="mt-1.5 text-sm text-midnight-muted max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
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
      className="rounded-2xl bg-cranberry-soft border border-cranberry/35 px-4 py-3.5 text-sm text-cranberry-dark flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5">
        <AlertBeaconSvg className="w-5 h-5 shrink-0 text-cranberry" />
        <span className="font-medium">{getErrorMessage(error)}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[44px] px-4 rounded-xl bg-ivory-paper border border-cranberry/35 text-cranberry-dark font-semibold text-xs hover:bg-white transition-colors"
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
    return `${hrs}h ${mins}m left`;
  }
  return `${mins}m left`;
}

export function FreshnessBadge({
  kind,
  timestamp,
  label,
  showMissing = false,
  nowMs,
}: {
  kind: FreshnessKind;
  timestamp?: string | null;
  label?: string;
  showMissing?: boolean;
  nowMs?: number;
}) {
  const result = assessFreshness(kind, timestamp, nowMs);
  const prefix = label ?? FRESHNESS_THRESHOLDS_HOURS[kind].label;

  if (result.status === 'MISSING') {
    if (!showMissing) return null;
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-frost-deep bg-frost-light px-2.5 py-0.5 text-[11px] font-semibold text-midnight-muted">
        <span>{prefix} · unreported</span>
      </span>
    );
  }

  if (result.status === 'STALE') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-cranberry/45 bg-cranberry-soft px-2.5 py-0.5 text-[11px] font-extrabold text-cranberry-dark"
        title={`${prefix} data exceeds ${FRESHNESS_THRESHOLDS_HOURS[kind].staleHours}h freshness limit`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-cranberry" aria-hidden="true" />
        <span>
          HOLD — stale {prefix.toLowerCase()} ({result.shortAge})
        </span>
      </span>
    );
  }

  if (result.status === 'AGING') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-gold/60 bg-amber-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-midnight"
        title={`${prefix} updated ${result.shortAge} ago`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-amber-gold-dark" aria-hidden="true" />
        <span>
          {prefix} · aging ({result.shortAge})
        </span>
      </span>
    );
  }

  const ageText = result.shortAge === 'just now' ? 'just now' : `${result.shortAge} ago`;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-pine/25 bg-pine-soft/75 px-2.5 py-0.5 text-[11px] font-semibold text-pine-dark"
      title={`${prefix} verified ${ageText}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-pine" aria-hidden="true" />
      <span>
        {prefix} · {ageText}
      </span>
    </span>
  );
}

export function HoldStalePill({
  reasons,
  compact = false,
}: {
  reasons?: string[];
  compact?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-cranberry/50 bg-cranberry text-ivory font-extrabold tracking-wide ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      }`}
      title={reasons?.length ? reasons.join(' · ') : 'Recommendation held due to stale underlying data'}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-amber-gold" aria-hidden="true" />
      <span>HOLD — stale data</span>
    </span>
  );
}
