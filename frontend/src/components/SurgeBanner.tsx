import { CATEGORY_LABELS, type SurgeInfo } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SnowfallOverlay } from './illustrations/MotionPrimitives';
import { SnowflakeIcon } from './illustrations/WinterIcons';
import { UrgencyChip } from './ui';

export function SurgeBanner({ surgeList }: { surgeList: SurgeInfo[] }) {
  const coldShelters = surgeList.filter((s) => s.level === 'COLD_NIGHT');
  const watchShelters = surgeList.filter((s) => s.level === 'WATCH');

  if (coldShelters.length === 0 && watchShelters.length === 0) {
    return null;
  }

  if (coldShelters.length > 0) {
    const primary = coldShelters[0]!;
    const temp = Math.round(primary.overrideMinC ?? primary.forecastMinC);
    const moreCount = coldShelters.length - 1;

    return (
      <div className="relative overflow-hidden bg-midnight-deep text-ivory border-t border-frost/20 px-3 sm:px-6 py-2.5">
        <SnowfallOverlay dense />
        <div className="relative max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-gold text-midnight px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide">
              <SnowflakeIcon className="w-3.5 h-3.5" />
              Cold-Night Surge
            </span>
            <span className="font-medium text-frost-light">
              Forecast <strong className="text-amber-gold">{temp}°C</strong> near{' '}
              <strong className="text-ivory">{primary.name}</strong>
              {moreCount > 0 ? ` and ${moreCount} more ${moreCount === 1 ? 'shelter' : 'shelters'}` : ''} —
              open needs escalated to HIGH urgency.
            </span>
          </div>
          <Link
            to={`/shelters/${primary.locationId}`}
            className="min-h-[36px] inline-flex items-center rounded-xl bg-amber-gold hover:bg-amber-gold/90 text-midnight font-bold text-xs px-3.5 transition-colors shadow-sm"
          >
            View urgent needs →
          </Link>
        </div>
      </div>
    );
  }

  const primaryWatch = watchShelters[0]!;
  const watchTemp = Math.round(primaryWatch.overrideMinC ?? primaryWatch.forecastMinC);
  return (
    <div className="bg-frost text-midnight border-t border-frost-deep px-3 sm:px-6 py-2">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <SnowflakeIcon className="w-3.5 h-3.5 text-midnight-soft" />
          Cold-Night Watch near <strong>{primaryWatch.name}</strong> ({watchTemp}°C) — shelter needs
          boosted by one urgency tier.
        </span>
        <Link to="/shelters" className="font-bold text-midnight underline hover:text-pine">
          View shelters →
        </Link>
      </div>
    </div>
  );
}

export function PickupSurgeNeedsStrip({ surgeList }: { surgeList: SurgeInfo[] }) {
  const { devUserId } = useAuth();
  const coldShelters = surgeList.filter((s) => s.level === 'COLD_NIGHT');

  const openRequestsQuery = useQuery({
    queryKey: ['requests', 'OPEN', devUserId],
    queryFn: () => api.getRequests({ status: 'OPEN' }),
    enabled: coldShelters.length > 0,
  });

  if (coldShelters.length === 0) return null;

  const coldIds = new Set(coldShelters.map((s) => s.locationId));
  const shelterById = new Map(coldShelters.map((s) => [s.locationId, s]));
  const urgentNeeds = (openRequestsQuery.data ?? []).filter(
    (r) => coldIds.has(r.shelterId) && r.qtyOpen > 0,
  );

  const lead = coldShelters[0]!;
  const leadTemp = Math.round(lead.overrideMinC ?? lead.forecastMinC);

  return (
    <section className="relative overflow-hidden rounded-3xl bg-midnight text-ivory border border-frost/20 p-5 space-y-3.5 shadow-storybook">
      <SnowfallOverlay />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-amber-gold font-bold">
            <SnowflakeIcon className="w-3.5 h-3.5" />
            Cold-Night Surge Priority · {leadTemp}°C Tonight
          </p>
          <h2 className="font-display text-lg sm:text-xl font-bold text-ivory mt-0.5">
            Urgent winter warmth needed near {lead.name}
          </h2>
        </div>
        <Link
          to={`/shelters/${lead.locationId}`}
          className="min-h-[44px] inline-flex items-center rounded-xl bg-amber-gold hover:bg-amber-gold/90 text-midnight px-4 text-xs sm:text-sm font-bold transition-colors"
        >
          Inspect Urgent Shelter →
        </Link>
      </div>

      {urgentNeeds.length > 0 && (
        <div className="relative flex flex-wrap gap-2">
          {urgentNeeds.slice(0, 4).map((req) => {
            const sh = shelterById.get(req.shelterId);
            return (
              <div
                key={req.requestId}
                className="rounded-xl bg-midnight-soft/90 border border-frost/20 px-3 py-2 text-xs flex items-center gap-2"
              >
                <span className="font-semibold text-ivory">
                  {sh?.name}: {req.qtyOpen} {CATEGORY_LABELS[req.category].toLowerCase()} open
                </span>
                <UrgencyChip
                  urgency={req.effectiveUrgency ?? 'HIGH'}
                  escalatedFrom={req.urgency}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function AdminSurgeQuickToggle({ surgeList }: { surgeList: SurgeInfo[] }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const overrideMutation = useMutation({
    mutationFn: (vars: { locationId: string; minC: number | null }) => api.overrideSurge(vars),
    onSuccess: (info) => {
      const displayTemp = Math.round(info.overrideMinC ?? info.forecastMinC);
      showToast(
        info.source === 'override'
          ? `Cold-Night Surge active: ${info.name} at ${displayTemp}°C (${info.level})`
          : `Cleared surge override for ${info.name}`,
        'info',
      );
      void queryClient.invalidateQueries({ queryKey: ['surge'] });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
      void queryClient.invalidateQueries({ queryKey: ['bundle-matches'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
    },
    onError: (err) => showToast(getErrorMessage(err), 'error'),
  });

  if (!user || user.role !== 'ADMIN' || surgeList.length === 0) {
    return null;
  }

  const target = surgeList.find((s) => s.locationId === 'sh-asha') ?? surgeList[0]!;
  const isOverriddenCold = target.level === 'COLD_NIGHT' && target.source === 'override';

  return (
    <button
      type="button"
      disabled={overrideMutation.isPending}
      onClick={() =>
        overrideMutation.mutate({
          locationId: target.locationId,
          minC: isOverriddenCold ? null : 4,
        })
      }
      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-amber-gold hover:bg-amber-gold/90 text-midnight px-3.5 text-xs font-bold disabled:opacity-50 transition-colors"
    >
      <SnowflakeIcon className="w-3.5 h-3.5" />
      <span>
        {isOverriddenCold
          ? `Clear 4°C Surge (${target.name})`
          : `Trigger 4°C Surge (${target.name})`}
      </span>
    </button>
  );
}
