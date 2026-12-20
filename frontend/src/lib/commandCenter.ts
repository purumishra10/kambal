import {
  CATEGORIES, URGENCY_WEIGHTS, evaluateMatchFreshness, formatCategoryQty,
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
