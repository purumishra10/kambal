import { TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  CATEGORIES,
  cityOf, type City,
  evaluateMatchFreshness,
  URGENCY_WEIGHTS,
  formatCategoryQty,
  type Bundle,
  type BundleMatch,
  type Category,
  type CategoryStock,
  type InventorySummaryItem,
  type ShelterRequest,
  type SurgeLevel,
  type SweepResponse,
  type Urgency,
  type WeatherRecord,
} from '@blanket-run/shared';
import { getConfig } from './config.js';
import { getDocClient, tableName } from './db.js';
import { conflictError, forbiddenError, notFoundError } from './errors.js';
import { haversineKm } from './geo.js';
import { getNotifier } from './notifier.js';
import {
  getBundleById,
  getLocationById,
  listLocations,
  listWeather,
  queryBundlesByStatus,
  queryRequestsByStatus,
  writeActivity,
} from './repos.js';

export function computeSurgeLevel(record: WeatherRecord | undefined): {
  level: SurgeLevel;
  effectiveMinC: number | null;
} {
  if (!record) {
    return { level: 'NONE', effectiveMinC: null };
  }
  const threshold = getConfig().coldThresholdC;
  const effectiveMinC =
    record.overrideMinC !== undefined ? record.overrideMinC : record.forecastMinC;

  if (effectiveMinC <= threshold) {
    return { level: 'COLD_NIGHT', effectiveMinC };
  }
  if (effectiveMinC <= threshold + 3) {
    return { level: 'WATCH', effectiveMinC };
  }
  return { level: 'NONE', effectiveMinC };
}

export function computeEffectiveUrgency(base: Urgency, surgeLevel: SurgeLevel): Urgency {
  if (surgeLevel === 'COLD_NIGHT') {
    return 'HIGH';
  }
  if (surgeLevel === 'WATCH') {
    if (base === 'LOW') return 'MEDIUM';
    return 'HIGH';
  }
  return base;
}

export async function enrichRequestsWithSurge(
  requests: ShelterRequest[],
): Promise<ShelterRequest[]> {
  const weatherList = await listWeather();
  const weatherByLocation = new Map(weatherList.map((w) => [w.locationId, w]));

  return requests.map((req) => {
    const { level } = computeSurgeLevel(weatherByLocation.get(req.shelterId));
    const effectiveUrgency = computeEffectiveUrgency(req.urgency, level);
    return {
      ...req,
      effectiveUrgency,
      surgeLevel: level,
    };
  });
}

export async function computeInventorySummary(city?: City): Promise<InventorySummaryItem[]> {
  const [collectionPoints, availableBundles] = await Promise.all([
    listLocations('COLLECTION_POINT', city),
    queryBundlesByStatus('AVAILABLE'),
  ]);

  const summaryByCp = new Map<string, InventorySummaryItem>();

  for (const cp of collectionPoints) {
    const emptyCategories = Object.fromEntries(
      CATEGORIES.map((c) => [c, { bundleCount: 0, qty: 0 }]),
    ) as Record<Category, CategoryStock>;

    summaryByCp.set(cp.locationId, {
      collectionPointId: cp.locationId,
      locationName: cp.name,
      area: cp.area,
      totalAvailableBundles: 0,
      totalAvailableQty: 0,
      byCategory: emptyCategories,
    });
  }

  for (const bundle of availableBundles) {
    const item = summaryByCp.get(bundle.collectionPointId);
    if (!item) continue;
    item.totalAvailableBundles += 1;
    item.totalAvailableQty += bundle.qty;
    const catEntry = item.byCategory[bundle.category] ?? { bundleCount: 0, qty: 0 };
    catEntry.bundleCount += 1;
    catEntry.qty += bundle.qty;
    item.byCategory[bundle.category] = catEntry;
  }

  return Array.from(summaryByCp.values());
}

export async function computeMatchesForBundle(bundleId: string): Promise<BundleMatch[]> {
  const bundle = await getBundleById(bundleId, true);
  if (!bundle) {
    throw notFoundError(`Bundle ${bundleId} not found`);
  }

  const [cp, shelters, openRequests, weatherRecords] = await Promise.all([
    getLocationById(bundle.collectionPointId),
    listLocations('SHELTER'),
    queryRequestsByStatus('OPEN'),
    listWeather(),
  ]);

  if (!cp) {
    throw notFoundError(`Collection point ${bundle.collectionPointId} not found`);
  }

  const shelterMap = new Map(shelters.map((s) => [s.locationId, s]));
  const weatherMap = new Map(weatherRecords.map((w) => [w.locationId, w]));

  const candidates = openRequests.filter(
    (req) => req.category === bundle.category && req.qtyOpen > 0,
  );

  const ranked: BundleMatch[] = [];
  const nowMs = Date.now();
  for (const req of candidates) {
    const shelter = shelterMap.get(req.shelterId);
    if (!shelter || cityOf(shelter) !== cityOf(cp)) continue;

    const weather = weatherMap.get(shelter.locationId);
    const { level: surgeLevel } = computeSurgeLevel(weather);
    const effectiveUrgency = computeEffectiveUrgency(req.urgency, surgeLevel);
    const urgencyWeight = URGENCY_WEIGHTS[effectiveUrgency];
    const rawDistanceKm = haversineKm(cp.lat, cp.lng, shelter.lat, shelter.lng);
    const rawScore = 30 * urgencyWeight + 0.5 * Math.min(req.qtyOpen, 40) - 3 * rawDistanceKm;

    const requestUpdatedAt = req.updatedAt || req.createdAt;
    const weatherFetchedAt = weather?.fetchedAt;
    const stockReportedAt = shelter.stockReports?.[req.category]?.reportedAt;
    const freshness = evaluateMatchFreshness(
      {
        requestUpdatedAt,
        weatherFetchedAt,
        stockReportedAt,
        surgeEscalated: effectiveUrgency !== req.urgency,
      },
      nowMs,
    );

    ranked.push({
      requestId: req.requestId,
      shelterId: shelter.locationId,
      shelterName: shelter.name,
      shelterArea: shelter.area,
      category: req.category,
      qtyOpen: req.qtyOpen,
      urgency: req.urgency,
      effectiveUrgency,
      surgeLevel,
      distanceKm: Math.round(rawDistanceKm * 100) / 100,
      score: Math.round(rawScore * 100) / 100,
      requestUpdatedAt,
      ...(weatherFetchedAt ? { weatherFetchedAt } : {}),
      ...(stockReportedAt ? { stockReportedAt } : {}),
      holdStale: freshness.holdStale,
      holdReasons: freshness.holdReasons,
    });
  }

  // Fail-closed hold-on-stale: verified fresh shelters rank ahead of held stale shelters.
  ranked.sort(
    (a, b) =>
      Number(Boolean(a.holdStale)) - Number(Boolean(b.holdStale)) ||
      b.score - a.score ||
      a.distanceKm - b.distanceKm,
  );
  return ranked.slice(0, 5);
}

export async function releaseBundleOperation(
  bundleId: string,
  opts: {
    callerUserId: string;
    isSweep?: boolean;
  },
): Promise<{ released: Bundle; previousClaimant?: string }> {
  const doc = getDocClient();

  for (let attempt = 0; attempt < 2; attempt++) {
    const bundle = await getBundleById(bundleId, true);
    if (!bundle) {
      throw notFoundError(`Bundle ${bundleId} not found`);
    }

    if (!opts.isSweep) {
      if (bundle.claimedBy && bundle.claimedBy !== opts.callerUserId) {
        throw forbiddenError('You can only release a bundle you claimed');
      }
      if (bundle.status !== 'CLAIMED' && bundle.status !== 'IN_TRANSIT') {
        throw conflictError('INVALID_STATE', `Bundle in status ${bundle.status} cannot be released`);
      }
    } else {
      if (bundle.status !== 'CLAIMED' || !bundle.claimedBy) {
        throw conflictError('INVALID_STATE', 'Bundle is no longer in expired CLAIMED state');
      }
    }

    const expectedClaimant = opts.isSweep ? bundle.claimedBy! : opts.callerUserId;
    const now = new Date().toISOString();

    const statusCondition = opts.isSweep
      ? '#status = :claimed'
      : '(#status = :claimed OR #status = :inTransit)';
    const statusValues: Record<string, unknown> = opts.isSweep
      ? { ':claimed': 'CLAIMED' }
      : { ':claimed': 'CLAIMED', ':inTransit': 'IN_TRANSIT' };

    const bundleUpdateExpr =
      'SET #status = :available, rerouteNeeded = :false, updatedAt = :now REMOVE claimedBy, claimedByName, claimedAt, claimExpiresAt, pickedUpAt, pickupVerifiedAt, handoffDigest, handoffExpiry, handoffStage, handoffVersion, requestId, targetShelterId, assignedAt, rerouteReason';

    try {
      if (bundle.requestId) {
        await doc.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Update: {
                  TableName: tableName('Bundles'),
                  Key: { bundleId },
                  UpdateExpression: bundleUpdateExpr,
                  ConditionExpression: `attribute_exists(bundleId) AND claimedBy = :claimant AND ${statusCondition} AND requestId = :rid`,
                  ExpressionAttributeNames: { '#status': 'status' },
                  ExpressionAttributeValues: {
                    ':available': 'AVAILABLE',
                    ':false': false,
                    ':now': now,
                    ':claimant': expectedClaimant,
                    ':rid': bundle.requestId,
                    ...statusValues,
                  },
                },
              },
              {
                Update: {
                  TableName: tableName('Requests'),
                  Key: { requestId: bundle.requestId },
                  UpdateExpression: 'SET updatedAt = :now ADD qtyReserved :negQty, qtyOpen :qty',
                  ConditionExpression: 'attribute_exists(requestId)',
                  ExpressionAttributeValues: {
                    ':now': now,
                    ':negQty': -bundle.qty,
                    ':qty': bundle.qty,
                  },
                },
              },
            ],
          }),
        );
      } else {
        await doc.send(
          new UpdateCommand({
            TableName: tableName('Bundles'),
            Key: { bundleId },
            UpdateExpression: bundleUpdateExpr,
            ConditionExpression: `attribute_exists(bundleId) AND claimedBy = :claimant AND ${statusCondition} AND attribute_not_exists(requestId)`,
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: {
              ':available': 'AVAILABLE',
              ':false': false,
              ':now': now,
              ':claimant': expectedClaimant,
              ...statusValues,
            },
          }),
        );
      }

      const updated = await getBundleById(bundleId, true);
      return { released: updated!, previousClaimant: bundle.claimedBy };
    } catch (err: any) {
      if (
        attempt === 0 &&
        (err?.name === 'TransactionCanceledException' ||
          err?.name === 'ConditionalCheckFailedException')
      ) {
        // Retry once in case requestId was concurrently removed by a coordinator reroute
        continue;
      }
      throw conflictError('INVALID_STATE', 'Bundle state changed concurrently during release');
    }
  }

  throw conflictError('INVALID_STATE', 'Unable to release bundle');
}

export async function sweepExpiredClaims(actor?: {
  userId: string;
  name: string;
}): Promise<SweepResponse> {
  const nowIso = new Date().toISOString();
  const claimedBundles = await queryBundlesByStatus('CLAIMED');
  const expired = claimedBundles.filter(
    (b) => Boolean(b.claimExpiresAt && b.claimExpiresAt < nowIso),
  );

  const releasedBundleIds: string[] = [];
  const notifier = getNotifier();

  for (const bundle of expired) {
    try {
      const { previousClaimant } = await releaseBundleOperation(bundle.bundleId, {
        callerUserId: bundle.claimedBy || 'sweeper',
        isSweep: true,
      });
      releasedBundleIds.push(bundle.bundleId);

      if (previousClaimant) {
        await notifier.notify({
          userId: previousClaimant,
          type: 'CLAIM_EXPIRED',
          message: `Your claim on ${formatCategoryQty(bundle.category, bundle.qty)} expired and returned to the pickup board.`,
          bundleId: bundle.bundleId,
        });
      }

      await writeActivity({
        city: bundle.city,
        type: 'CLAIM_EXPIRED',
        actorId: actor?.userId || 'system-sweeper',
        actorName: actor?.name || 'Sweeper',
        summary: `Expired claim released for ${formatCategoryQty(bundle.category, bundle.qty)}`,
        entityId: bundle.bundleId,
      });
    } catch {
      // Bundle was already picked up, delivered, or released concurrently
    }
  }

  return {
    sweptCount: releasedBundleIds.length,
    releasedBundleIds,
  };
}
