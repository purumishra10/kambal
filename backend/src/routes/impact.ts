import {
  CATEGORIES,
  cityOf, CityQuerySchema,
  type Category,
  type ImpactDeliveryItem,
  type ImpactSummary,
} from '@blanket-run/shared';
import { getUser } from '../lib/auth.js';
import { listLocations, queryBundlesByStatus } from '../lib/repos.js';
import type { Router } from '../lib/router.js';

export function registerImpactRoutes(router: Router): void {
  router.get('/impact', async ({ event, query }) => {
    await getUser(event);

    const { city } = CityQuerySchema.parse(query);
    const [deliveries, shelters] = await Promise.all([
      queryBundlesByStatus('DELIVERED'),
      listLocations('SHELTER', city),
    ]);

    const deliveredBundles = city ? deliveries.filter(bundle => cityOf(bundle) === city) : deliveries;
    const shelterNameById = new Map(shelters.map((s) => [s.locationId, s.name]));

    const itemsDeliveredByCategory: Record<Category, number> = {
      BLANKET: 0,
      JACKET: 0,
      SWEATER: 0,
      SOCKS: 0,
      WOOLLEN_CAP: 0,
    };

    const servedShelterIds = new Set<string>();
    const activeVolunteerIds = new Set<string>();
    let totalItemsDelivered = 0;
    let confirmedCount = 0;

    for (const bundle of deliveredBundles) {
      const effectiveQty = bundle.receivedQty ?? bundle.qty;
      totalItemsDelivered += effectiveQty;
      if (CATEGORIES.includes(bundle.category)) {
        itemsDeliveredByCategory[bundle.category] += effectiveQty;
      }
      if (bundle.targetShelterId) {
        servedShelterIds.add(bundle.targetShelterId);
      }
      if (bundle.claimedBy) {
        activeVolunteerIds.add(bundle.claimedBy);
      }
      if (bundle.receivedQty !== undefined) {
        confirmedCount += 1;
      }
    }

    const sortedDelivered = [...deliveredBundles].sort((a, b) =>
      (b.deliveredAt ?? b.updatedAt).localeCompare(a.deliveredAt ?? a.updatedAt),
    );

    const recentDeliveries: ImpactDeliveryItem[] = sortedDelivered.slice(0, 50).map((b) => ({
      bundleId: b.bundleId,
      category: b.category,
      qty: b.qty,
      ...(b.receivedQty !== undefined ? { receivedQty: b.receivedQty } : {}),
      ...(b.targetShelterId ? { shelterId: b.targetShelterId } : {}),
      ...(b.targetShelterId && shelterNameById.has(b.targetShelterId)
        ? { shelterName: shelterNameById.get(b.targetShelterId)! }
        : {}),
      ...(b.claimedByName ? { volunteerName: b.claimedByName } : {}),
      deliveredAt: b.deliveredAt ?? b.updatedAt,
    }));

    const summary: ImpactSummary = {
      itemsDeliveredByCategory,
      totalItemsDelivered,
      bundlesDelivered: deliveredBundles.length,
      sheltersServed: servedShelterIds.size,
      activeVolunteers: activeVolunteerIds.size,
      confirmedRatio:
        deliveredBundles.length > 0 ? confirmedCount / deliveredBundles.length : 0,
      recentDeliveries,
    };

    return summary;
  });
}
