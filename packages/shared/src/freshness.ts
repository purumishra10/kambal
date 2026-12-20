export type FreshnessKind = 'STOCK' | 'NEED' | 'FORECAST';
export type FreshnessStatus = 'FRESH' | 'AGING' | 'STALE' | 'MISSING';

export const FRESHNESS_THRESHOLDS_HOURS: Record<
  FreshnessKind,
  { agingHours: number; staleHours: number; label: string }
> = {
  STOCK: { agingHours: 12, staleHours: 24, label: 'Stock' },
  NEED: { agingHours: 12, staleHours: 36, label: 'Need' },
  FORECAST: { agingHours: 6, staleHours: 18, label: 'Forecast' },
};

export interface FreshnessAssessment {
  kind: FreshnessKind;
  status: FreshnessStatus;
  ageHours: number | null;
  shortAge: string;
  hold: boolean;
  timestamp?: string;
}

export function formatHoursAge(ageHours: number | null): string {
  if (ageHours === null || !Number.isFinite(ageHours)) return 'unreported';
  const mins = Math.max(0, Math.floor(ageHours * 60));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

export function assessFreshness(
  kind: FreshnessKind,
  isoTimestamp?: string | null,
  nowMs: number = Date.now(),
): FreshnessAssessment {
  if (!isoTimestamp) {
    return {
      kind,
      status: 'MISSING',
      ageHours: null,
      shortAge: 'unreported',
      hold: false,
    };
  }

  const parsed = Date.parse(isoTimestamp);
  const rawHours = (nowMs - parsed) / 3_600_000;
  if (!Number.isFinite(parsed) || rawHours < -1) {
    return {
      kind,
      status: 'STALE',
      ageHours: null,
      shortAge: 'invalid clock',
      hold: true,
      timestamp: isoTimestamp,
    };
  }

  const ageHours = Math.max(0, rawHours);
  const { agingHours, staleHours } = FRESHNESS_THRESHOLDS_HOURS[kind];
  const shortAge = formatHoursAge(ageHours);

  if (ageHours >= staleHours) {
    return {
      kind,
      status: 'STALE',
      ageHours,
      shortAge,
      hold: true,
      timestamp: isoTimestamp,
    };
  }

  if (ageHours >= agingHours) {
    return {
      kind,
      status: 'AGING',
      ageHours,
      shortAge,
      hold: false,
      timestamp: isoTimestamp,
    };
  }

  return {
    kind,
    status: 'FRESH',
    ageHours,
    shortAge,
    hold: false,
    timestamp: isoTimestamp,
  };
}

export interface MatchFreshnessInput {
  requestUpdatedAt?: string | null;
  weatherFetchedAt?: string | null;
  stockReportedAt?: string | null;
  surgeEscalated?: boolean;
}

export interface MatchFreshnessEvaluation {
  holdStale: boolean;
  holdReasons: string[];
  need: FreshnessAssessment;
  forecast: FreshnessAssessment;
  stock: FreshnessAssessment;
}

export function evaluateMatchFreshness(
  input: MatchFreshnessInput,
  nowMs: number = Date.now(),
): MatchFreshnessEvaluation {
  const need = assessFreshness('NEED', input.requestUpdatedAt, nowMs);
  const forecast = assessFreshness('FORECAST', input.weatherFetchedAt, nowMs);
  const stock = assessFreshness('STOCK', input.stockReportedAt, nowMs);

  const holdReasons: string[] = [];

  if (need.status === 'STALE') {
    holdReasons.push(
      `Need unverified (${need.shortAge === 'invalid clock' ? 'clock skew' : `${need.shortAge} old`}, 36h limit)`,
    );
  }
  if (stock.status === 'STALE') {
    holdReasons.push(
      `Shelter stock count expired (${stock.shortAge === 'invalid clock' ? 'clock skew' : `${stock.shortAge} old`}, 24h limit)`,
    );
  }
  if (forecast.status === 'STALE') {
    holdReasons.push(
      `Weather forecast stale (${forecast.shortAge === 'invalid clock' ? 'clock skew' : `${forecast.shortAge} old`}, 18h limit)`,
    );
  } else if (forecast.status === 'MISSING' && input.surgeEscalated) {
    holdReasons.push('Surge escalation missing verified weather timestamp');
  }

  return {
    holdStale: holdReasons.length > 0,
    holdReasons,
    need,
    forecast,
    stock,
  };
}
