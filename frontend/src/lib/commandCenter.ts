import {
  CATEGORIES, CATEGORY_LABELS, URGENCY_WEIGHTS, evaluateMatchFreshness, formatCategoryQty,
  type Bundle, type Category, type InventorySummaryItem, type Location, type MatchFreshnessEvaluation, type Role,
  type ShelterRequest, type SurgeInfo,
} from '@blanket-run/shared';

export function canViewCommandCenter(role?: Role) {
  return role === 'ADMIN' || role === 'SHELTER_COORD' || role === 'COLLECTION_ADMIN';
}

export type Filters = { category: Category | 'ALL'; urgent: boolean; cold: boolean };
export const allNeeds: Filters = { category: 'ALL', urgent: false, cold: false };
export const urgency = (r: ShelterRequest) => r.effectiveUrgency ?? r.urgency;
export const temperature = (s: SurgeInfo) => Math.round(s.overrideMinC ?? s.forecastMinC);
const weatherRank = { COLD_NIGHT: 3, WATCH: 2, NONE: 1 };

export function rankNeeds(
  requests: ShelterRequest[], weather: Map<string, SurgeInfo>, filters = allNeeds,
) {
  const byShelter = new Map<string, ShelterRequest[]>();
  for (const r of requests) {
    if (r.status !== 'OPEN' || r.qtyOpen <= 0 ||
        (filters.category !== 'ALL' && r.category !== filters.category) ||
        (filters.urgent && urgency(r) !== 'HIGH') ||
        (filters.cold && weather.get(r.shelterId)?.level !== 'COLD_NIGHT')) continue;
    const list = byShelter.get(r.shelterId) ?? [];
    list.push(r);
    byShelter.set(r.shelterId, list);
  }
  return Array.from(byShelter, ([id, rows]) => {
    rows.sort((a,b) => URGENCY_WEIGHTS[urgency(b)] - URGENCY_WEIGHTS[urgency(a)] ||
      b.qtyOpen - a.qtyOpen || a.createdAt.localeCompare(b.createdAt) ||
      a.requestId.localeCompare(b.requestId));
    const surge = weather.get(id);
    const goods = new Map<Category, number>();
    let oldest = rows[0].createdAt;
    for (const r of rows) {
      goods.set(r.category, (goods.get(r.category) ?? 0) + r.qtyOpen);
      if (r.createdAt < oldest) oldest = r.createdAt;
    }
    return {
      id, rows, goods, oldest, surge, priority: urgency(rows[0]),
      weatherRank: surge ? weatherRank[surge.level] : 0,
      total: rows.reduce((n,r) => n + r.qtyOpen, 0),
    };
  }).sort((a,b) => URGENCY_WEIGHTS[b.priority] - URGENCY_WEIGHTS[a.priority] ||
    b.weatherRank - a.weatherRank || b.total - a.total ||
    a.oldest.localeCompare(b.oldest) || a.id.localeCompare(b.id));
}

export type Need = ReturnType<typeof rankNeeds>[number];

export function forecastFrames(weather: Map<string, SurgeInfo>) {
  const dates = new Set<string>();
  for (const s of weather.values()) s.dailyLows?.forEach(day => dates.add(day.date));
  return [...dates].sort().map(date => {
    const readings = new Map<string, number>();
    const sources = new Set<string>();
    const details = new Map<string, NonNullable<SurgeInfo['dailyLows']>[number]>();
    for (const s of weather.values()) {
      const day = s.dailyLows?.find(d => d.date === date);
      if (!day) continue;
      readings.set(s.locationId, day.minC);
      sources.add(day.source === 'fixture' ? 'Demo weather' : day.source === 'open-meteo' ? 'Open-Meteo' : day.source);
      details.set(s.locationId,day);
    }
    return { date, readings, details, sources: [...sources].join(' · '),
      low: Math.min(...readings.values()), high: Math.max(...readings.values()) };
  });
}
export type ForecastFrame = ReturnType<typeof forecastFrames>[number];

export function dispatchSummary(claimed: Bundle[], moving: Bundle[]) {
  // A bundle can change status between the two independent reads.
  const active = new Map<string, Bundle>();
  for (const b of [...claimed, ...moving]) {
    const previous = active.get(b.bundleId);
    if (!previous || previous.updatedAt <= b.updatedAt) active.set(b.bundleId, b);
  }
  const bundles = [...active.values()];
  return {
    assigned: new Set(bundles.flatMap(b => b.claimedBy && b.requestId && !b.rerouteNeeded ? [b.requestId] : [])),
    volunteers: new Set(bundles.map(b => b.claimedBy).filter(Boolean)).size,
    reroutes: bundles.filter(b => b.rerouteNeeded),
    waiting: bundles.filter(b => b.status === 'CLAIMED' && !b.requestId && !b.rerouteNeeded),
    moving: bundles.filter(b => b.status === 'IN_TRANSIT'),
  };
}

export function supplyLedger(
  requests?: ShelterRequest[], inventory?: InventorySummaryItem[], moving?: Bundle[],
) {
  return CATEGORIES.map(category => {
    const rows = requests?.filter(r => r.status === 'OPEN' && r.category === category);
    const open = rows?.reduce((n,r) => n + Math.max(0, r.qtyOpen), 0);
    const reserved = rows?.reduce((n,r) => n + r.qtyReserved, 0);
    const sources = inventory?.map(cp => ({
      collectionPointId: cp.collectionPointId, locationName: cp.locationName,
      qty: cp.byCategory[category]?.qty ?? 0,
    })).filter(cp => cp.qty > 0)
      .sort((a,b) => b.qty - a.qty || a.locationName.localeCompare(b.locationName));
    const available = sources?.reduce((n,cp) => n + cp.qty, 0);
    const transit = moving?.reduce((n,b) => n + (b.category === category ? b.qty : 0), 0);
    const gap = open !== undefined && available !== undefined ? Math.max(0, open - available) : undefined;
    return { category, open, reserved, available, transit, gap, sources };
  });
}

export type Ledger = ReturnType<typeof supplyLedger>;

export function criticalQueue(needs: Need[], assigned: ReadonlySet<string>) {
  return needs.flatMap(n => n.rows.filter(r =>
    urgency(r) === 'HIGH' && r.qtyReserved === 0 && !assigned.has(r.requestId)));
}

export function depletion(places: Location[], now: number) {
  const rows = places.filter(p => p.type === 'SHELTER').flatMap(place =>
    CATEGORIES.flatMap(category => {
      const report = place.stockReports?.[category];
      if (!report) return [];
      const age = (now - Date.parse(report.reportedAt)) / 3_600_000;
      const stale = !Number.isFinite(age) || age >= 24 || age < -1;
      const { onHand, issuedLast7Days: issued } = report;
      // The seven-day rate is measured at count time. Never subtract reservations.
      const hours = onHand === 0 ? 0 : issued ? Math.max(0, onHand * 168 / issued - Math.max(0, age)) : Infinity;
      const atRisk = !stale && hours <= 48;
      return [{ place, category, report, hours, stale, atRisk }];
    }));
  return rows.sort((a,b) => Number(b.atRisk) - Number(a.atRisk) ||
    Number(a.stale) - Number(b.stale) || a.hours - b.hours || a.place.name.localeCompare(b.place.name));
}

export function briefing(needs: Need[] | undefined, ledger: Ledger, names: Map<string, Location>, city = 'Delhi') {
  if (!needs) return 'Waiting for shelter reports.';
  if (!needs.length) return 'No outstanding needs reported across ' + city + '.';
  const first = needs[0];
  const category = first.rows[0].category;
  const lead = names.get(first.id)?.name ?? first.surge?.name ?? first.id;
  const largest = ledger.reduce((a,b) => (a.gap ?? 0) >= (b.gap ?? 0) ? a : b);
  const line = lead + ' still needs ' + formatCategoryQty(category, first.goods.get(category)!) + '.';
  return largest.gap ? line + ' ' + city + ' is short ' + formatCategoryQty(largest.category, largest.gap) + '.' : line;
}

export function mapStock(inventory: InventorySummaryItem[], category: Filters['category']) {
  const result = new Map<string, InventorySummaryItem>();
  for (const cp of inventory) {
    if (category === 'ALL') {
      if (cp.totalAvailableQty > 0) result.set(cp.collectionPointId, cp);
    } else {
      const stock = cp.byCategory[category];
      if (stock && stock.qty > 0) result.set(cp.collectionPointId, {
        ...cp, totalAvailableQty: stock.qty, totalAvailableBundles: stock.bundleCount,
        byCategory: { [category]: stock },
      });
    }
  }
  return result;
}

export function assessNeedFreshness(
  need: Need,
  place: Location | undefined,
  nowMs = Date.now(),
): MatchFreshnessEvaluation {
  const lead = need.rows[0];
  return evaluateMatchFreshness(
    {
      requestUpdatedAt: lead ? lead.updatedAt || lead.createdAt : need.oldest,
      weatherFetchedAt: need.surge?.fetchedAt,
      stockReportedAt: lead ? place?.stockReports?.[lead.category]?.reportedAt : undefined,
      surgeEscalated: lead ? urgency(lead) !== lead.urgency : false,
    },
    nowMs,
  );
}

export type DiscrepancyKind =
  | 'RECEIPT_MISMATCH'
  | 'STOCK_LEDGER_DRIFT'
  | 'URGENT_NEED_SURPLUS_STOCK'
  | 'UNCOUNTED_DELIVERY'
  | 'UNVERIFIED_HANDOFF_AGING';

export interface DiscrepancyAlert {
  id: string;
  kind: DiscrepancyKind;
  severity: 'HIGH' | 'MEDIUM';
  shelterId: string;
  shelterName: string;
  category: Category;
  title: string;
  detail: string;
  detectedAt: string;
  actionHref: string;
  actionLabel: string;
}

const SEVEN_DAYS_MS = 7 * 24 * 3_600_000;
const TWO_HOURS_MS = 2 * 3_600_000;

export function detectDiscrepancies({
  locations = [],
  openRequests = [],
  deliveredBundles = [],
  nowMs = Date.now(),
}: {
  locations?: Location[];
  openRequests?: ShelterRequest[];
  deliveredBundles?: Bundle[];
  nowMs?: number;
}): DiscrepancyAlert[] {
  const alerts: DiscrepancyAlert[] = [];
  const shelters = new Map(
    locations.filter((l) => l.type === 'SHELTER').map((s) => [s.locationId, s]),
  );

  // 1. Receipt vs. Packed Quantity Discrepancies & Unverified Aging Handoffs
  for (const b of deliveredBundles) {
    if (b.status !== 'DELIVERED') continue;
    const shelterId = b.targetShelterId ?? '';
    const shelter = shelters.get(shelterId);
    const shelterName = shelter?.name ?? (shelterId || 'Unassigned shelter');

    if (b.receivedQty !== undefined && b.receivedQty !== b.qty) {
      const delta = b.receivedQty - b.qty;
      const absDelta = Math.abs(delta);
      const ratio = b.qty > 0 ? absDelta / b.qty : 1;
      const severity: 'HIGH' | 'MEDIUM' =
        b.receivedQty === 0 || absDelta >= 3 || ratio >= 0.2 ? 'HIGH' : 'MEDIUM';

      alerts.push({
        id: `receipt:${b.bundleId}`,
        kind: 'RECEIPT_MISMATCH',
        severity,
        shelterId,
        shelterName,
        category: b.category,
        title:
          delta < 0
            ? `Receipt shortfall (${b.receivedQty} of ${b.qty} ${CATEGORY_LABELS[b.category].toLowerCase()})`
            : `Receipt surplus (${b.receivedQty} vs ${b.qty} packed ${CATEGORY_LABELS[b.category].toLowerCase()})`,
        detail: `Packed ${formatCategoryQty(b.category, b.qty)}${
          b.claimedByName ? ` delivered by ${b.claimedByName}` : ''
        }, shelter confirmed ${b.receivedQty} (${delta > 0 ? `+${delta}` : delta}).`,
        detectedAt: b.updatedAt || b.deliveredAt || b.createdAt,
        actionHref: shelterId ? `/shelters/${shelterId}` : '/impact',
        actionLabel: 'Inspect receipt →',
      });
    } else if (b.receivedQty === undefined && b.deliveredAt) {
      const ageMs = nowMs - Date.parse(b.deliveredAt);
      if (Number.isFinite(ageMs) && ageMs >= TWO_HOURS_MS) {
        alerts.push({
          id: `unverified:${b.bundleId}`,
          kind: 'UNVERIFIED_HANDOFF_AGING',
          severity: ageMs >= 12 * 3_600_000 ? 'HIGH' : 'MEDIUM',
          shelterId,
          shelterName,
          category: b.category,
          title: `Unconfirmed handoff (${formatCategoryQty(b.category, b.qty)})`,
          detail: `Volunteer marked delivered over ${Math.floor(ageMs / 3_600_000)}h ago, but shelter coordinator has not confirmed receipt.`,
          detectedAt: b.deliveredAt,
          actionHref: shelterId ? `/shelters/${shelterId}` : '/impact',
          actionLabel: 'Confirm receipt →',
        });
      }
    }
  }

  // Index delivered bundles by shelter + category
  const deliveredByShelterCat = new Map<string, Bundle[]>();
  for (const b of deliveredBundles) {
    if (b.status !== 'DELIVERED' || !b.targetShelterId) continue;
    const key = `${b.targetShelterId}|${b.category}`;
    const list = deliveredByShelterCat.get(key) ?? [];
    list.push(b);
    deliveredByShelterCat.set(key, list);
  }

  // Index open requests by shelter + category
  const openByShelterCat = new Map<string, ShelterRequest[]>();
  for (const r of openRequests) {
    if (r.status !== 'OPEN' || r.qtyOpen <= 0) continue;
    const key = `${r.shelterId}|${r.category}`;
    const list = openByShelterCat.get(key) ?? [];
    list.push(r);
    openByShelterCat.set(key, list);
  }

  // 2. Stock Ledger Drift & Need-vs-Stock Disagreement
  for (const shelter of shelters.values()) {
    for (const category of CATEGORIES) {
      const report = shelter.stockReports?.[category];
      if (!report) continue;

      const reportMs = Date.parse(report.reportedAt);
      if (!Number.isFinite(reportMs)) continue;
      const reportAgeHours = (nowMs - reportMs) / 3_600_000;
      const reportStale = reportAgeHours >= 24 || reportAgeHours < -1;

      const key = `${shelter.locationId}|${category}`;
      const catDeliveries = deliveredByShelterCat.get(key) ?? [];

      // 2a. Delivered items in the 7d window ending at report.reportedAt vs (onHand + issuedLast7Days)
      let deliveredIn7dBeforeReport = 0;
      let deliveredAfterReport = 0;
      for (const b of catDeliveries) {
        const delivMs = Date.parse(b.deliveredAt || b.updatedAt);
        if (!Number.isFinite(delivMs)) continue;
        const effectiveQty = b.receivedQty ?? b.qty;
        if (delivMs <= reportMs && reportMs - delivMs <= SEVEN_DAYS_MS) {
          deliveredIn7dBeforeReport += effectiveQty;
        } else if (delivMs > reportMs) {
          deliveredAfterReport += effectiveQty;
        }
      }

      const accountedFor = report.onHand + report.issuedLast7Days;
      if (deliveredIn7dBeforeReport > 0 && accountedFor < deliveredIn7dBeforeReport) {
        const missing = deliveredIn7dBeforeReport - accountedFor;
        alerts.push({
          id: `drift:${shelter.locationId}:${category}`,
          kind: 'STOCK_LEDGER_DRIFT',
          severity: missing >= 5 ? 'HIGH' : 'MEDIUM',
          shelterId: shelter.locationId,
          shelterName: shelter.name,
          category,
          title: `Stock ledger mismatch (${missing} ${CATEGORY_LABELS[category].toLowerCase()} unaccounted)`,
          detail: `${deliveredIn7dBeforeReport} delivered in 7d prior to stock count, but report accounts for only ${accountedFor} (${report.onHand} on hand + ${report.issuedLast7Days} issued).`,
          detectedAt: report.reportedAt,
          actionHref: `/shelters/${shelter.locationId}?stock=1`,
          actionLabel: 'Recount stock →',
        });
      } else if (deliveredAfterReport > 0 && !reportStale) {
        alerts.push({
          id: `post-delivery:${shelter.locationId}:${category}`,
          kind: 'UNCOUNTED_DELIVERY',
          severity: 'MEDIUM',
          shelterId: shelter.locationId,
          shelterName: shelter.name,
          category,
          title: `Stock count predates ${formatCategoryQty(category, deliveredAfterReport)} delivery`,
          detail: `${formatCategoryQty(category, deliveredAfterReport)} arrived after the last physical count (${report.onHand} on hand). Update shelter count.`,
          detectedAt: report.reportedAt,
          actionHref: `/shelters/${shelter.locationId}?stock=1`,
          actionLabel: 'Update count →',
        });
      }

      // 2b. Urgent Open Need vs. Surplus Physical Stock on Hand
      const matchingNeeds = openByShelterCat.get(key) ?? [];
      if (!reportStale && matchingNeeds.length > 0) {
        const totalOpen = matchingNeeds.reduce((sum, r) => sum + Math.max(0, r.qtyOpen), 0);
        const hasHighUrgency = matchingNeeds.some((r) => urgency(r) === 'HIGH');
        const coverHours =
          report.onHand === 0
            ? 0
            : report.issuedLast7Days > 0
              ? (report.onHand * 168) / report.issuedLast7Days - Math.max(0, reportAgeHours)
              : Infinity;

        if (
          totalOpen > 0 &&
          report.onHand >= totalOpen &&
          coverHours > 72 &&
          (hasHighUrgency || report.onHand >= Math.max(15, totalOpen * 1.5))
        ) {
          alerts.push({
            id: `surplus-conflict:${shelter.locationId}:${category}`,
            kind: 'URGENT_NEED_SURPLUS_STOCK',
            severity: hasHighUrgency ? 'HIGH' : 'MEDIUM',
            shelterId: shelter.locationId,
            shelterName: shelter.name,
            category,
            title: `${hasHighUrgency ? 'Urgent need' : 'Open need'} conflicts with ${report.onHand} on-hand stock`,
            detail: `Shelter requests ${formatCategoryQty(category, totalOpen)} (${
              hasHighUrgency ? 'HIGH urgency' : 'OPEN'
            }) while reporting ${report.onHand} on hand (${
              Number.isFinite(coverHours) ? `~${Math.round(coverHours / 24)}d cover` : '0 weekly use'
            }).`,
            detectedAt: report.reportedAt,
            actionHref: `/shelters/${shelter.locationId}`,
            actionLabel: 'Reconcile need →',
          });
        }
      }
    }
  }

  const severityWeight = { HIGH: 2, MEDIUM: 1 };
  return alerts.sort(
    (a, b) =>
      severityWeight[b.severity] - severityWeight[a.severity] ||
      b.detectedAt.localeCompare(a.detectedAt) ||
      a.id.localeCompare(b.id),
  );
}
