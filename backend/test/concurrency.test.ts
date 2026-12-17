import type {
  Bundle,
  BundleMatch,
  InventorySummaryItem,
  Notification,
  ShelterRequest,
  SweepResponse,
} from '@blanket-run/shared';
import { describe, expect, it } from 'vitest';
import { getDocClient, tableName } from '../src/lib/db.js';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { apiCall, setupCleanFixtureWorld } from './helpers/fixtures.js';

describe('Section 6 & 1A.5 concurrency and stock accuracy against DynamoDB Local', () => {
  it('(1) 20 parallel claims on one bundle give exactly 1 success and 19 ALREADY_CLAIMED', async () => {
    const world = await setupCleanFixtureWorld(20);
    const bundle = await world.createBundle({ qty: 12, category: 'BLANKET' });

    const results = await Promise.all(
      world.volunteers.map((v) =>
        apiCall({
          method: 'POST',
          path: `/bundles/${bundle.bundleId}/claim`,
          userId: v.userId,
        }),
      ),
    );

    const winners = results.filter((r) => r.status === 200);
    const losers = results.filter((r) => r.status === 409);

    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(19);

    const winningBundle = winners[0]!.data as Bundle;
    expect(winningBundle.status).toBe('CLAIMED');
    expect(winningBundle.claimedByName).toBeTruthy();

    for (const loser of losers) {
      expect(loser.data.error.code).toBe('ALREADY_CLAIMED');
      expect(loser.data.error.message).toContain(winningBundle.claimedByName);
      expect(loser.data.error.details.claimedByName).toBe(winningBundle.claimedByName);
    }

    await world.assertInvariantsClean();
  });

  it('(2) two assigns racing for the last unit of a need give one success and one NEED_ALREADY_COVERED', async () => {
    const world = await setupCleanFixtureWorld(3);
    const [vol1, vol2] = world.volunteers;
    const req = await world.createRequest({ qtyRequested: 5, category: 'BLANKET' });

    const b1 = await world.createBundle({ qty: 5, category: 'BLANKET' });
    const b2 = await world.createBundle({ qty: 5, category: 'BLANKET' });

    await apiCall({ method: 'POST', path: `/bundles/${b1.bundleId}/claim`, userId: vol1!.userId });
    await apiCall({ method: 'POST', path: `/bundles/${b2.bundleId}/claim`, userId: vol2!.userId });

    const [res1, res2] = await Promise.all([
      apiCall({
        method: 'POST',
        path: `/bundles/${b1.bundleId}/assign`,
        userId: vol1!.userId,
        body: { requestId: req.requestId },
      }),
      apiCall({
        method: 'POST',
        path: `/bundles/${b2.bundleId}/assign`,
        userId: vol2!.userId,
        body: { requestId: req.requestId },
      }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const conflict = res1.status === 409 ? res1 : res2;
    expect(conflict.data.error.code).toBe('NEED_ALREADY_COVERED');

    const reqList = await apiCall<ShelterRequest[]>({
      method: 'GET',
      path: '/requests',
      userId: vol1!.userId,
      query: { shelterId: world.shelterA.locationId },
    });
    const updatedReq = reqList.data.find((r) => r.requestId === req.requestId)!;
    expect(updatedReq.qtyReserved).toBe(5);
    expect(updatedReq.qtyOpen).toBe(0);

    await world.assertInvariantsClean();
  });

  it('(3) lowering a request mid-route reroutes newest bundles, preserves older/delivered bundles, and notifies volunteers', async () => {
    const world = await setupCleanFixtureWorld(4);
    const [volDelivered, volOldest, volMiddle, volNewest] = world.volunteers;

    // Need for 40 blankets
    const req = await world.createRequest({ qtyRequested: 40, category: 'BLANKET' });

    // Bundle 0 (10 blankets) is delivered first -> qtyDelivered = 10
    const bDelivered = await world.createBundle({ qty: 10 });
    await apiCall({
      method: 'POST',
      path: `/bundles/${bDelivered.bundleId}/claim`,
      userId: volDelivered!.userId,
    });
    await apiCall({
      method: 'POST',
      path: `/bundles/${bDelivered.bundleId}/assign`,
      userId: volDelivered!.userId,
      body: { requestId: req.requestId },
    });
    await apiCall({
      method: 'POST',
      path: `/bundles/${bDelivered.bundleId}/pickup`,
      userId: volDelivered!.userId,
    });
    const delRes = await apiCall({
      method: 'POST',
      path: `/bundles/${bDelivered.bundleId}/deliver`,
      userId: volDelivered!.userId,
    });
    expect(delRes.status).toBe(200);

    // Three active bundles of 10 each assigned sequentially (oldest, middle, newest) -> qtyReserved = 30, qtyOpen = 0
    const bOldest = await world.createBundle({ qty: 10 });
    const bMiddle = await world.createBundle({ qty: 10 });
    const bNewest = await world.createBundle({ qty: 10 });

    for (const [b, v, doPickup] of [
      [bOldest, volOldest!, true],
      [bMiddle, volMiddle!, true],
      [bNewest, volNewest!, false],
    ] as const) {
      await apiCall({ method: 'POST', path: `/bundles/${b.bundleId}/claim`, userId: v.userId });
      await new Promise((r) => setTimeout(r, 15));
      await apiCall({
        method: 'POST',
        path: `/bundles/${b.bundleId}/assign`,
        userId: v.userId,
        body: { requestId: req.requestId },
      });
      if (doPickup) {
        await apiCall({ method: 'POST', path: `/bundles/${b.bundleId}/pickup`, userId: v.userId });
      }
    }

    // Coordinator lowers qtyRequested from 40 to 25 -> deficit = 15 -> must reroute bNewest (10) and bMiddle (10), keeping bOldest (10) and bDelivered (10)!
    const patchRes = await apiCall<ShelterRequest>({
      method: 'PATCH',
      path: `/requests/${req.requestId}`,
      userId: world.coordA.userId,
      body: { qtyRequested: 25 },
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.data.qtyRequested).toBe(25);
    expect(patchRes.data.qtyDelivered).toBe(10);
    expect(patchRes.data.qtyReserved).toBe(10);
    expect(patchRes.data.qtyOpen).toBe(5);

    const [afterDelivered, afterOldest, afterMiddle, afterNewest] = await Promise.all(
      [bDelivered, bOldest, bMiddle, bNewest].map((b) =>
        apiCall<Bundle>({
          method: 'GET',
          path: `/bundles/${b.bundleId}`,
          userId: world.admin.userId,
        }),
      ),
    );

    expect(afterDelivered.data.status).toBe('DELIVERED');
    expect(afterDelivered.data.requestId).toBe(req.requestId);

    expect(afterOldest.data.rerouteNeeded).toBe(false);
    expect(afterOldest.data.requestId).toBe(req.requestId);

    expect(afterMiddle.data.rerouteNeeded).toBe(true);
    expect(afterMiddle.data.rerouteReason).toBe('Shelter need reduced');
    expect(afterMiddle.data.requestId).toBeUndefined();
    expect(afterMiddle.data.status).toBe('IN_TRANSIT');

    expect(afterNewest.data.rerouteNeeded).toBe(true);
    expect(afterNewest.data.requestId).toBeUndefined();
    expect(afterNewest.data.status).toBe('CLAIMED');

    // Affected volunteers received BUNDLE_REROUTE_NEEDED notifications
    const middleNotifs = await apiCall<Notification[]>({
      method: 'GET',
      path: '/notifications',
      userId: volMiddle!.userId,
    });
    expect(middleNotifs.data.some((n) => n.type === 'BUNDLE_REROUTE_NEEDED')).toBe(true);

    const newestNotifs = await apiCall<Notification[]>({
      method: 'GET',
      path: '/notifications',
      userId: volNewest!.userId,
    });
    expect(newestNotifs.data.some((n) => n.type === 'BUNDLE_REROUTE_NEEDED')).toBe(true);

    await world.assertInvariantsClean();
  });

  it('(4) release and sweep restore stock, clear sparse index keys, and IN_TRANSIT never expires', async () => {
    const world = await setupCleanFixtureWorld(3);
    const [vol1, vol2, vol3] = world.volunteers;
    const req = await world.createRequest({ qtyRequested: 30, category: 'BLANKET' });

    const bRelease = await world.createBundle({ qty: 8 });
    const bExpire = await world.createBundle({ qty: 7 });
    const bInTransit = await world.createBundle({ qty: 6 });

    // Claim & assign all three -> qtyReserved = 21, qtyOpen = 9
    for (const [b, v] of [
      [bRelease, vol1!],
      [bExpire, vol2!],
      [bInTransit, vol3!],
    ] as const) {
      await apiCall({ method: 'POST', path: `/bundles/${b.bundleId}/claim`, userId: v.userId });
      await apiCall({
        method: 'POST',
        path: `/bundles/${b.bundleId}/assign`,
        userId: v.userId,
        body: { requestId: req.requestId },
      });
    }

    // Mark bInTransit picked up
    await apiCall({
      method: 'POST',
      path: `/bundles/${bInTransit.bundleId}/pickup`,
      userId: vol3!.userId,
    });

    // Volunteer 1 manually releases bRelease -> qtyReserved drops 21 -> 13, qtyOpen rises 9 -> 17
    const relRes = await apiCall<Bundle>({
      method: 'POST',
      path: `/bundles/${bRelease.bundleId}/release`,
      userId: vol1!.userId,
    });
    expect(relRes.status).toBe(200);
    expect(relRes.data.status).toBe('AVAILABLE');
    expect(relRes.data.claimedBy).toBeUndefined();
    expect(relRes.data.requestId).toBeUndefined();

    // Backdate claimExpiresAt on BOTH bExpire (CLAIMED) and bInTransit (IN_TRANSIT)
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    for (const bid of [bExpire.bundleId, bInTransit.bundleId]) {
      await getDocClient().send(
        new UpdateCommand({
          TableName: tableName('Bundles'),
          Key: { bundleId: bid },
          UpdateExpression: 'SET claimExpiresAt = :past',
          ExpressionAttributeValues: { ':past': pastIso },
        }),
      );
    }

    // Run sweep via POST /admin/sweep -> only bExpire should be swept; bInTransit must NOT expire
    const sweepRes = await apiCall<SweepResponse>({
      method: 'POST',
      path: '/admin/sweep',
      userId: world.admin.userId,
    });
    expect(sweepRes.status).toBe(200);
    expect(sweepRes.data.sweptCount).toBe(1);
    expect(sweepRes.data.releasedBundleIds).toEqual([bExpire.bundleId]);

    const expiredBundle = await apiCall<Bundle>({
      method: 'GET',
      path: `/bundles/${bExpire.bundleId}`,
      userId: world.admin.userId,
    });
    expect(expiredBundle.data.status).toBe('AVAILABLE');
    expect(expiredBundle.data.claimedBy).toBeUndefined();
    expect(expiredBundle.data.requestId).toBeUndefined();

    const inTransitBundle = await apiCall<Bundle>({
      method: 'GET',
      path: `/bundles/${bInTransit.bundleId}`,
      userId: world.admin.userId,
    });
    expect(inTransitBundle.data.status).toBe('IN_TRANSIT');
    expect(inTransitBundle.data.requestId).toBe(req.requestId);

    const vol2Notifs = await apiCall<Notification[]>({
      method: 'GET',
      path: '/notifications',
      userId: vol2!.userId,
    });
    expect(vol2Notifs.data.some((n) => n.type === 'CLAIM_EXPIRED')).toBe(true);

    // Check sparse index byClaimant is empty for vol1 and vol2
    const vol1Mine = await apiCall<Bundle[]>({
      method: 'GET',
      path: '/bundles',
      userId: vol1!.userId,
      query: { mine: 'true' },
    });
    expect(vol1Mine.data).toHaveLength(0);

    const vol2Mine = await apiCall<Bundle[]>({
      method: 'GET',
      path: '/bundles',
      userId: vol2!.userId,
      query: { mine: 'true' },
    });
    expect(vol2Mine.data).toHaveLength(0);

    await world.assertInvariantsClean();
  });

  it('(5) deliver after reroute returns NEEDS_DESTINATION, then re-assigning to a new shelter and delivering succeeds', async () => {
    const world = await setupCleanFixtureWorld(2);
    const [vol] = world.volunteers;

    const reqA = await world.createRequest({
      shelterId: world.shelterA.locationId,
      qtyRequested: 10,
      category: 'JACKET',
    });
    const reqB = await world.createRequest({
      shelterId: world.shelterB.locationId,
      qtyRequested: 10,
      category: 'JACKET',
      urgency: 'MEDIUM',
    });

    const bundle = await world.createBundle({ qty: 10, category: 'JACKET' });

    // Pickup without destination fails with 409 NEEDS_DESTINATION
    await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/claim`,
      userId: vol!.userId,
    });
    const prematurePickup = await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/pickup`,
      userId: vol!.userId,
    });
    expect(prematurePickup.status).toBe(409);
    expect(prematurePickup.data.error.code).toBe('NEEDS_DESTINATION');

    // Assign to Shelter A and pick up
    await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/assign`,
      userId: vol!.userId,
      body: { requestId: reqA.requestId },
    });
    await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/pickup`,
      userId: vol!.userId,
    });

    // Shelter A coordinator cancels the need mid-route
    const cancelRes = await apiCall({
      method: 'PATCH',
      path: `/requests/${reqA.requestId}`,
      userId: world.coordA.userId,
      body: { status: 'CANCELLED' },
    });
    expect(cancelRes.status).toBe(200);

    // Deliver attempt after reroute returns 409 NEEDS_DESTINATION
    const deliverFail = await apiCall({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/deliver`,
      userId: vol!.userId,
    });
    expect(deliverFail.status).toBe(409);
    expect(deliverFail.data.error.code).toBe('NEEDS_DESTINATION');

    // Ranked matches now suggest Shelter B
    const matchesRes = await apiCall<BundleMatch[]>({
      method: 'GET',
      path: `/bundles/${bundle.bundleId}/matches`,
      userId: vol!.userId,
    });
    expect(matchesRes.status).toBe(200);
    expect(matchesRes.data).toHaveLength(1);
    expect(matchesRes.data[0]!.requestId).toBe(reqB.requestId);

    // Re-assign IN_TRANSIT bundle to Shelter B and deliver -> fulfills reqB!
    const reassignRes = await apiCall<Bundle>({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/assign`,
      userId: vol!.userId,
      body: { requestId: reqB.requestId },
    });
    expect(reassignRes.status).toBe(200);
    expect(reassignRes.data.rerouteNeeded).toBe(false);

    const deliverOk = await apiCall<Bundle>({
      method: 'POST',
      path: `/bundles/${bundle.bundleId}/deliver`,
      userId: vol!.userId,
    });
    expect(deliverOk.status).toBe(200);
    expect(deliverOk.data.status).toBe('DELIVERED');

    const shelterBReqs = await apiCall<ShelterRequest[]>({
      method: 'GET',
      path: '/requests',
      userId: vol!.userId,
      query: { shelterId: world.shelterB.locationId },
    });
    expect(shelterBReqs.data[0]!.status).toBe('FULFILLED');
    expect(shelterBReqs.data[0]!.qtyDelivered).toBe(10);
    expect(shelterBReqs.data[0]!.qtyReserved).toBe(0);
    expect(shelterBReqs.data[0]!.qtyOpen).toBe(0);

    await world.assertInvariantsClean();
  });

  it('(6) enforces role and location scopes, inventory summary, and invariants', async () => {
    const world = await setupCleanFixtureWorld(2);
    const [vol] = world.volunteers;

    // Volunteer cannot create bundle
    const volCreateBundle = await apiCall({
      method: 'POST',
      path: '/bundles',
      userId: vol!.userId,
      body: { collectionPointId: world.cp1.locationId, category: 'BLANKET', qty: 5 },
    });
    expect(volCreateBundle.status).toBe(403);
    expect(volCreateBundle.data.error.code).toBe('FORBIDDEN');

    // Collection admin for cp2 cannot create bundle at cp1
    const wrongCpCreate = await apiCall({
      method: 'POST',
      path: '/bundles',
      userId: world.otherCpAdmin.userId,
      body: { collectionPointId: world.cp1.locationId, category: 'BLANKET', qty: 5 },
    });
    expect(wrongCpCreate.status).toBe(403);

    // Authorized collection admin creates bundle at cp1
    const okCreate = await apiCall<Bundle>({
      method: 'POST',
      path: '/bundles',
      userId: world.cpAdmin.userId,
      body: { collectionPointId: world.cp1.locationId, category: 'BLANKET', qty: 14 },
    });
    expect(okCreate.status).toBe(200);

    // Coordinator B cannot create or patch request for Shelter A
    const wrongCoordReq = await apiCall({
      method: 'POST',
      path: '/requests',
      userId: world.coordB.userId,
      body: {
        shelterId: world.shelterA.locationId,
        category: 'BLANKET',
        qtyRequested: 20,
        urgency: 'HIGH',
      },
    });
    expect(wrongCoordReq.status).toBe(403);

    // Inventory summary reflects the 14 blankets at cp1
    const invSummary = await apiCall<InventorySummaryItem[]>({
      method: 'GET',
      path: '/inventory-summary',
      userId: vol!.userId,
    });
    expect(invSummary.status).toBe(200);
    const cp1Summary = invSummary.data.find((i) => i.collectionPointId === world.cp1.locationId)!;
    expect(cp1Summary.totalAvailableBundles).toBe(1);
    expect(cp1Summary.totalAvailableQty).toBe(14);
    expect(cp1Summary.byCategory.BLANKET).toEqual({ bundleCount: 1, qty: 14 });

    await world.assertInvariantsClean();
  });
});
