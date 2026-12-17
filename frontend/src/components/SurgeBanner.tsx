import { CATEGORY_LABELS, type SurgeInfo } from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { UrgencyChip } from './ui';

export function SurgeBanner({ surgeList }: { surgeList: SurgeInfo[] }) {
  const coldShelters = surgeList.filter((s) => s.level === 'COLD_NIGHT');
  const watchShelters = surgeList.filter((s) => s.level === 'WATCH');

  if (coldShelters.length === 0 && watchShelters.length === 0) {
    return null;
  }

  if (coldShelters.length > 0) {
    const primary = coldShelters[0]!;
    const moreCount = coldShelters.length - 1;

    return (
      <div className="bg-sky-950 text-sky-50 border-t border-sky-800 px-3 sm:px-6 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-amber-400 text-slate-950 px-2 py-0.5 text-[11px] font-extrabold uppercase">
              ❄ Surge Mode
            </span>
            <span className="font-semibold">
              Cold night tonight near {primary.name} ({Math.round(primary.forecastMinC)}C)
              {moreCount > 0 ? ` + ${moreCount} more` : ''} — shelter needs escalated to HIGH
            </span>
          </div>
          <Link
            to={`/shelters/${primary.locationId}`}
            className="underline font-semibold text-amber-300 hover:text-amber-200"
          >
            View urgent needs →
          </Link>
        </div>
      </div>
    );
  }

  const primaryWatch = watchShelters[0]!;
  return (
    <div className="bg-amber-100 text-amber-950 border-t border-amber-200 px-3 sm:px-6 py-1.5">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium">
          Cold-Night Watch near {primaryWatch.name} ({Math.round(primaryWatch.forecastMinC)}C) —
          open needs boosted by one urgency tier.
        </span>
        <Link to="/shelters" className="underline font-semibold">
          Shelters →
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
  const shelterNameById = new Map(coldShelters.map((s) => [s.locationId, s]));
  const urgentNeeds = (openRequestsQuery.data ?? []).filter(
    (r) => coldIds.has(r.shelterId) && r.qtyOpen > 0,
  );

  const lead = coldShelters[0]!;

  return (
    <section className="rounded-2xl bg-gradient-to-r from-sky-950 to-slate-900 text-white p-4 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wider text-amber-300 font-bold">
            ❄ Cold-Night Surge Priority
          </p>
          <h2 className="text-base sm:text-lg font-bold">
            Cold night tonight near {lead.name} ({Math.round(lead.forecastMinC)}C)
          </h2>
        </div>
        <Link
          to={`/shelters/${lead.locationId}`}
          className="min-h-[38px] inline-flex items-center rounded-xl bg-white/10 hover:bg-white/20 px-3 text-xs font-semibold"
        >
          View Shelter →
        </Link>
      </div>

      {urgentNeeds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {urgentNeeds.slice(0, 4).map((req) => {
            const sh = shelterNameById.get(req.shelterId);
            return (
              <div
                key={req.requestId}
                className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs flex items-center gap-2"
              >
                <span className="font-semibold">
                  {sh?.name}: {req.qtyOpen} {CATEGORY_LABELS[req.category].toLowerCase()} needed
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
      showToast(
        info.source === 'override'
          ? `Surge override active: ${info.name} at ${info.forecastMinC}°C (${info.level})`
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
      className="min-h-[38px] rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 px-3 text-xs font-bold disabled:opacity-50"
    >
      {isOverriddenCold
        ? `Clear 4°C Surge (${target.name})`
        : `❄ Force 4°C Surge (${target.name})`}
    </button>
  );
}
