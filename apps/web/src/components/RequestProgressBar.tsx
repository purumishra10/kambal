import type { ShelterRequest } from '@blanket-run/shared';

export function RequestProgressBar({ req }: { req: ShelterRequest }) {
  const denom = Math.max(1, req.qtyRequested, req.qtyDelivered + req.qtyReserved);
  const deliveredPct = Math.min(100, (req.qtyDelivered / denom) * 100);
  const reservedPct = Math.min(100 - deliveredPct, (req.qtyReserved / denom) * 100);
  const openCount = Math.max(0, req.qtyOpen);

  return (
    <div className="space-y-1.5">
      <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden flex">
        {deliveredPct > 0 && (
          <div
            style={{ width: `${deliveredPct}%` }}
            className="bg-emerald-600 transition-all"
            title={`Delivered: ${req.qtyDelivered}`}
          />
        )}
        {reservedPct > 0 && (
          <div
            style={{ width: `${reservedPct}%` }}
            className="bg-amber-400 transition-all"
            title={`Reserved en route: ${req.qtyReserved}`}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            Delivered: <strong className="text-slate-900">{req.qtyDelivered}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Reserved: <strong className="text-slate-900">{req.qtyReserved}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-slate-300" />
            Open: <strong className="text-slate-900">{openCount}</strong>
          </span>
        </div>
        <span className="font-semibold text-slate-700">Target: {req.qtyRequested}</span>
      </div>
    </div>
  );
}
