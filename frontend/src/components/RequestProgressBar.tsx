import type { ShelterRequest } from '@blanket-run/shared';

export function RequestProgressBar({ req }: { req: ShelterRequest }) {
  const totalCovered = req.qtyDelivered + req.qtyReserved;
  const isOversupplied = totalCovered > req.qtyRequested && req.qtyRequested > 0;
  const oversupplyQty = isOversupplied ? totalCovered - req.qtyRequested : 0;

  const denom = Math.max(1, req.qtyRequested, totalCovered);
  const deliveredPct = Math.min(100, (req.qtyDelivered / denom) * 100);
  const reservedPct = Math.min(100 - deliveredPct, (req.qtyReserved / denom) * 100);
  const openCount = Math.max(0, req.qtyOpen);
  const targetMarkerPct =
    isOversupplied && denom > 0 ? Math.min(100, (req.qtyRequested / denom) * 100) : null;

  return (
    <div className="space-y-2">
      <div
        className="relative h-3.5 w-full rounded-full bg-frost overflow-hidden flex border border-midnight/10"
        role="progressbar"
        aria-label={`Shelter need progress: ${req.qtyDelivered} delivered, ${req.qtyReserved} reserved, ${openCount} open out of ${req.qtyRequested} requested`}
        aria-valuenow={req.qtyDelivered}
        aria-valuemin={0}
        aria-valuemax={Math.max(req.qtyRequested, totalCovered)}
      >
        {deliveredPct > 0 && (
          <div
            style={{ width: `${deliveredPct}%` }}
            className="bg-pine h-full transition-all duration-700 ease-out"
            title={`Delivered: ${req.qtyDelivered}`}
          />
        )}
        {reservedPct > 0 && (
          <div
            style={{ width: `${reservedPct}%` }}
            className="bg-amber-gold h-full transition-all duration-700 ease-out"
            title={`Reserved en route: ${req.qtyReserved}`}
          />
        )}
        {targetMarkerPct !== null && (
          <div
            style={{ left: `${targetMarkerPct}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-midnight/80"
            title={`Requested target: ${req.qtyRequested}`}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-midnight-muted">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-pine" />
            Delivered: <strong className="text-midnight">{req.qtyDelivered}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-gold" />
            Reserved: <strong className="text-midnight">{req.qtyReserved}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-frost-deep border border-midnight/15" />
            Open: <strong className="text-midnight">{openCount}</strong>
          </span>
          {isOversupplied && (
            <span className="inline-flex items-center rounded-full bg-pine-soft border border-pine/30 px-2 py-0.5 text-[11px] font-semibold text-pine-dark">
              +{oversupplyQty} extra covered
            </span>
          )}
        </div>
        <span className="font-semibold text-midnight">Target: {req.qtyRequested}</span>
      </div>
    </div>
  );
}
