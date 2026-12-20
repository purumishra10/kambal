import { CATEGORY_LABELS, formatCategoryQty } from '@blanket-run/shared';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { CommandData } from '../../hooks/useCommandCenter';
import type { DiscrepancyKind } from '../../lib/commandCenter';
import { formatRelativeAge, FreshnessBadge } from '../ui';
import { AlertBeaconSvg, CategoryIllustration } from '../illustrations/WinterIcons';

const DISCREPANCY_LABELS: Record<DiscrepancyKind, string> = {
  RECEIPT_MISMATCH: 'Receipt vs Packed',
  STOCK_LEDGER_DRIFT: 'Ledger vs Count',
  URGENT_NEED_SURPLUS_STOCK: 'Need vs Stock',
  UNCOUNTED_DELIVERY: 'Post-Count Delivery',
  UNVERIFIED_HANDOFF_AGING: 'Aging Unconfirmed',
};

function CriticalRequests({ data }: { data: CommandData }) {
  const { unassigned, places, ledger } = data;
  return <section id="cc-critical" className="cc-paper p-5">
    <h2>Unassigned critical requests</h2>
    <p className="text-xs my-2">High urgency with open demand, no reserved items and no assigned volunteer.</p>
    {!unassigned ? <p>Waiting for requests and dispatch records.</p> :
      !unassigned.length ? <p>No unassigned critical requests.</p> :
      <ol className="cc-alert-list">
        {unassigned.map(r => {
          const row = ledger.find(l => l.category === r.category);
          const match = row?.sources?.[0];
          return <li key={r.requestId}>
            <div className="flex gap-3 items-center justify-between flex-wrap">
              <div className="flex gap-3 items-center">
                <CategoryIllustration category={r.category} className="w-11 h-11 shrink-0"/>
                <div>
                  <Link to={'/shelters/' + r.shelterId} className="font-display font-bold text-base hover:underline">
                    {places.get(r.shelterId)?.name ?? r.shelterId} →
                  </Link>
                  <p className="text-xs"><strong className="text-cranberry-dark">{formatCategoryQty(r.category,r.qtyOpen)}</strong> · {formatRelativeAge(r.createdAt)}</p>
                </div>
              </div>
              <FreshnessBadge kind="NEED" timestamp={r.updatedAt || r.createdAt} />
            </div>
            <div className="flex items-center justify-between gap-x-3 flex-wrap text-xs">
              {match ? <Link className="cc-link" to={'/collection-points/' + match.collectionPointId}>
                {match.locationName} · {match.qty} available</Link> :
                <span>{row?.available === undefined ? 'Stock unavailable' : 'No matching stock'}</span>}
              <Link className="cc-link" to={'/pickups?category=' + r.category}>See pickups →</Link>
            </div>
          </li>;
        })}
      </ol>}
  </section>;
}

function StockRisk({ data }: { data: CommandData }) {
  const { canManageShelter } = useAuth();
  const shelters = [...data.places.values()].filter(p => p.type === 'SHELTER');
  const { forecasts } = data;
  const current = new Set(forecasts?.filter(r => !r.stale).map(r => r.place.locationId));
  return <section id="cc-risk" className="cc-paper p-5">
    <h2>Shelters at risk</h2>
    <p className="text-xs my-2">Estimated time to run out at the past week’s daily distribution rate, assuming no new deliveries. Counts expire after 24 hours.</p>
    {!forecasts ? <p>Shelter reports unavailable.</p> : <>
      <div className="cc-risk-summary">
        <b>{current.size ? data.atRisk + ' at risk within 48h' : 'Awaiting fresh counts'}</b>
        <span>{current.size} of {shelters.length} shelters reporting</span>
      </div>
      <ol className="cc-alert-list">
        {forecasts.map(({ place, category, report, hours, atRisk, stale }) =>
          <li key={place.locationId + category}>
            <div className="flex items-center flex-wrap justify-between gap-2">
              <Link className="font-display font-bold text-base hover:underline" to={'/shelters/' + place.locationId}>
                {place.name} →
              </Link>
              <div className="flex flex-wrap items-center gap-1.5">
                <FreshnessBadge kind="STOCK" timestamp={report.reportedAt} />
                <strong className={atRisk || stale ? 'text-cranberry-dark' : 'text-midnight'}>
                  {stale ? 'HOLD — Recount needed' : report.onHand === 0 ? 'Out of stock' : !Number.isFinite(hours) ?
                    'No recorded use' : hours === 0 ? 'May be depleted' : hours < 1 ? 'Under 1 hour' :
                    hours <= 48 ? 'About ' + Math.ceil(hours) + ' hours' : 'Over 2 days'}
                </strong>
              </div>
            </div>
            <p className="text-xs mt-1">{CATEGORY_LABELS[category]} · {report.onHand} on hand {formatRelativeAge(report.reportedAt)} · {report.issuedLast7Days} issued in 7 days</p>
          </li>)}
      </ol>
      <p className="text-xs mt-3">Only reported items are assessed. Update counts after deliveries.</p>
      {!shelters.some(p => canManageShelter(p.locationId)) &&
        <p className="text-xs mt-2">Shelter coordinators and system admins can record a count from the shelter page.</p>}
      <div className="flex flex-wrap gap-x-3">
        {shelters.filter(p => canManageShelter(p.locationId)).map(p =>
          <Link className="cc-link" key={p.locationId} to={'/shelters/' + p.locationId + '?stock=1'}>Report at {p.name} →</Link>)}
      </div>
    </>}
  </section>;
}

function DiscrepanciesQueue({ data }: { data: CommandData }) {
  const { discrepancies } = data;
  const highCount = discrepancies?.filter((d) => d.severity === 'HIGH').length ?? 0;

  return (
    <section id="cc-discrepancies" className="cc-paper p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertBeaconSvg className="w-5 h-5 text-cranberry shrink-0" />
          <h2>Discrepancies &amp; Cross-Check Alerts</h2>
        </div>
        {discrepancies && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
              discrepancies.length === 0
                ? 'bg-pine-soft text-pine-dark border border-pine/25'
                : highCount > 0
                  ? 'bg-cranberry text-ivory'
                  : 'bg-amber-gold-soft text-midnight border border-amber-gold/60'
            }`}
          >
            {discrepancies.length === 0
              ? 'All sources aligned'
              : `${discrepancies.length} ${discrepancies.length === 1 ? 'mismatch' : 'mismatches'}${
                  highCount > 0 ? ` · ${highCount} high` : ''
                }`}
          </span>
        )}
      </div>
      <p className="text-xs my-2">
        Rule-based cross-checks flagging disagreements between packed deliveries, shelter receipts, open needs, and physical stock reports.
      </p>

      {!discrepancies ? (
        <p className="text-xs">Cross-checking delivery ledger, receipts, and shelter counts…</p>
      ) : discrepancies.length === 0 ? (
        <p className="text-xs font-semibold text-pine-dark">
          No disagreements detected across receipts, stock counts, and open shelter needs.
        </p>
      ) : (
        <ol className="cc-alert-list">
          {discrepancies.map((item) => (
            <li key={item.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <CategoryIllustration category={item.category} className="w-10 h-10 shrink-0" />
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                          item.severity === 'HIGH'
                            ? 'bg-cranberry-soft text-cranberry-dark border border-cranberry/35'
                            : 'bg-amber-gold-soft text-midnight border border-amber-gold/55'
                        }`}
                      >
                        {item.severity} · {DISCREPANCY_LABELS[item.kind]}
                      </span>
                      <span className="text-[11px] text-midnight-muted">
                        {formatRelativeAge(item.detectedAt)}
                      </span>
                    </div>
                    <p className="font-display font-bold text-base mt-0.5">
                      {item.shelterName} · {item.title}
                    </p>
                    <p className="text-xs text-midnight-muted mt-0.5 leading-snug">{item.detail}</p>
                  </div>
                </div>
                <Link className="cc-link shrink-0 text-xs font-bold" to={item.actionHref}>
                  {item.actionLabel}
                </Link>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function OperationalAlerts({ data }: { data: CommandData }) {
  return <div className="space-y-5">
    <div className="grid gap-5 lg:grid-cols-2">
      <CriticalRequests data={data} />
      <StockRisk data={data} />
    </div>
    <DiscrepanciesQueue data={data} />
  </div>;
}
