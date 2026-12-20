import { z } from 'zod';
import { issuePass, passCheck } from '../lib/handoff.js';
import { cityOf } from '@blanket-run/shared';
import { TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  AssignBundleBodySchema,
  BundlesQuerySchema,
  ConfirmReceiptBodySchema,
  CreateBundleBodySchema,
  formatCategoryQty,
  type Bundle,
} from '@blanket-run/shared';
import { ulid } from 'ulid';
import { getUser, requireLocationAccess, requireRoles } from '../lib/auth.js';
import { getConfig } from '../lib/config.js';
import { getDocClient, tableName } from '../lib/db.js';
import { conflictError, forbiddenError, notFoundError, validationError } from '../lib/errors.js';
import { getNotifier } from '../lib/notifier.js';
import { computeMatchesForBundle, releaseBundleOperation } from '../lib/operations.js';
import {
  getBundleById,
  getLocationById,
  getRequestById,
  putBundle,
  queryBundlesByClaimant,
  queryBundlesByCollectionPoint,
  queryBundlesByStatus,
  scanAllBundles,
  writeActivity,
} from '../lib/repos.js';
import type { Router } from '../lib/router.js';

export function registerBundleRoutes(router: Router): void {
  router.get('/bundles', async ({ event, query }) => {
    const user = await getUser(event);
    const parsed = BundlesQuerySchema.parse(query);

    let items: Bundle[];
    if (parsed.mine === 'true') {
      items = await queryBundlesByClaimant(user.userId);
    } else if (parsed.collectionPointId) {
      items = await queryBundlesByCollectionPoint(parsed.collectionPointId);
    } else if (parsed.status) {
      items = await queryBundlesByStatus(parsed.status);
    } else {
      items = await scanAllBundles();
    }

    if (parsed.status && (parsed.mine === 'true' || parsed.collectionPointId)) {
      items = items.filter((b) => b.status === parsed.status);
    }
    if (parsed.collectionPointId && parsed.mine === 'true') {
      items = items.filter((b) => b.collectionPointId === parsed.collectionPointId);
    }
    if (parsed.targetShelterId) {
      items = items.filter((b) => b.targetShelterId === parsed.targetShelterId);
    }

    return parsed.city ? items.filter(item => cityOf(item) === parsed.city) : items;
  });

  router.get('/bundles/:id', async ({ event, params }) => {
    await getUser(event);
    const bundle = await getBundleById(params.id!, true);
    if (!bundle) {
      throw notFoundError(`Bundle ${params.id} not found`);
    }
    return bundle;
  });

  router.post('/bundles', async (ctx) => {
    const user = await getUser(ctx.event);
    const body = CreateBundleBodySchema.parse(ctx.parseJsonBody());
    requireLocationAccess(user, 'COLLECTION_ADMIN', body.collectionPointId);

    const cp = await getLocationById(body.collectionPointId);
    if (!cp) {
      throw notFoundError(`Collection point ${body.collectionPointId} not found`);
    }
    if (cp.type !== 'COLLECTION_POINT') {
      throw validationError(`Location ${body.collectionPointId} is not a COLLECTION_POINT`);
    }

    const now = new Date().toISOString();
    const bundle: Bundle = {
      city: cityOf(cp),
      bundleId: ulid(),
      collectionPointId: body.collectionPointId,
      category: body.category,
      qty: body.qty,
      ...(body.note ? { note: body.note } : {}),
      status: 'AVAILABLE',
      rerouteNeeded: false,
      createdBy: user.userId,
      createdAt: now,
      updatedAt: now,
    };

    await putBundle(bundle);
    await writeActivity({
      city: bundle.city,
      type: 'BUNDLE_CREATED',
      actorId: user.userId,
      actorName: user.name,
      summary: `${user.name} logged ${formatCategoryQty(bundle.category, bundle.qty)} at ${cp.name}`,
      entityId: bundle.bundleId,
    });

    return bundle;
  });

  router.post('/bundles/:id/cancel', async ({ event, params }) => {
    const user = await getUser(event);
    const bundleId = params.id!;
    const existing = await getBundleById(bundleId, true);
    if (!existing) {
      throw notFoundError(`Bundle ${bundleId} not found`);
    }

    requireLocationAccess(user, 'COLLECTION_ADMIN', existing.collectionPointId);

    const now = new Date().toISOString();
    try {
      const res = await getDocClient().send(
        new UpdateCommand({
          TableName: tableName('Bundles'),
          Key: { bundleId },
          UpdateExpression: 'SET #status = :cancelled, updatedAt = :now',
          ConditionExpression: 'attribute_exists(bundleId) AND #status = :available',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':cancelled': 'CANCELLED',
            ':available': 'AVAILABLE',
            ':now': now,
          },
          ReturnValues: 'ALL_NEW',
        }),
      );

      await writeActivity({
        city: existing.city,
        type: 'BUNDLE_CANCELLED',
        actorId: user.userId,
        actorName: user.name,
        summary: `${user.name} cancelled ${formatCategoryQty(existing.category, existing.qty)}`,
        entityId: bundleId,
      });

      return res.Attributes as Bundle;
    } catch (err: any) {
      if (err?.name === 'ConditionalCheckFailedException') {
        throw conflictError('INVALID_STATE', 'Only AVAILABLE bundles can be cancelled');
      }
      throw err;
    }
  });

  router.post('/bundles/:id/claim', async ({ event, params }) => {
    const user = await getUser(event);
    requireRoles(user, ['VOLUNTEER']);
    const bundleId = params.id!;

    // Soft-limit a volunteer to 5 active claims (CLAIMED or IN_TRANSIT)
    const myClaimed = await queryBundlesByClaimant(user.userId);
    const activeCount = myClaimed.filter(
      (b) => b.status === 'CLAIMED' || b.status === 'IN_TRANSIT',
    ).length;
    if (activeCount >= 5) {
      throw conflictError('INVALID_STATE', 'You already have 5 active claimed bundles');
    }

    const nowDate = new Date();
    const nowIso = nowDate.toISOString();
    const ttlMinutes = getConfig().claimTtlMinutes;
    const expiresIso = new Date(nowDate.getTime() + ttlMinutes * 60_000).toISOString();

    try {
      const res = await getDocClient().send(
        new UpdateCommand({
          TableName: tableName('Bundles'),
          Key: { bundleId },
          UpdateExpression:
            'SET #status = :claimed, claimedBy = :uid, claimedByName = :uname, claimedAt = :now, claimExpiresAt = :exp, rerouteNeeded = :false, updatedAt = :now REMOVE rerouteReason',
          ConditionExpression: 'attribute_exists(bundleId) AND #status = :available',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':claimed': 'CLAIMED',
            ':available': 'AVAILABLE',
            ':uid': user.userId,
            ':uname': user.name,
            ':now': nowIso,
            ':exp': expiresIso,
            ':false': false,
          },
          ReturnValues: 'ALL_NEW',
        }),
      );

      const claimed = res.Attributes as Bundle;
      const cp = await getLocationById(claimed.collectionPointId);
      await writeActivity({
        city: claimed.city,
        type: 'BUNDLE_CLAIMED',
        actorId: user.userId,
        actorName: user.name,
        summary: `${user.name} claimed ${formatCategoryQty(claimed.category, claimed.qty)}${cp ? ` at ${cp.name}` : ''}`,
        entityId: bundleId,
      });

      return claimed;
    } catch (err: any) {
      if (err?.name === 'ConditionalCheckFailedException') {
        const current = await getBundleById(bundleId, true);
        if (!current) {
          throw notFoundError(`Bundle ${bundleId} not found`);
        }
        if (current.status === 'CANCELLED') {
          throw conflictError('INVALID_STATE', 'This bundle has been cancelled');
        }
        const winnerName = current.claimedByName || 'another volunteer';
        throw conflictError('ALREADY_CLAIMED', `Just claimed by ${winnerName}`, {
          claimedBy: current.claimedBy,
          claimedByName: winnerName,
          status: current.status,
        });
      }
      throw err;
    }
  });

  router.post('/bundles/:id/release', async ({ event, params }) => {
    const user = await getUser(event);
    requireRoles(user, ['VOLUNTEER']);
    const bundleId = params.id!;

    const { released } = await releaseBundleOperation(bundleId, {
      callerUserId: user.userId,
    });

    await writeActivity({
      city: released.city,
      type: 'BUNDLE_RELEASED',
      actorId: user.userId,
      actorName: user.name,
      summary: `${user.name} released ${formatCategoryQty(released.category, released.qty)}`,
      entityId: bundleId,
    });

    return released;
  });

  router.post('/bundles/:id/assign', async (ctx) => {
    const user = await getUser(ctx.event);
    requireRoles(user, ['VOLUNTEER']);
    const bundleId = ctx.params.id!;
    const body = AssignBundleBodySchema.parse(ctx.parseJsonBody());

    const [bundle, req] = await Promise.all([
      getBundleById(bundleId, true),
      getRequestById(body.requestId, true),
    ]);

    if (!bundle) {
      throw notFoundError(`Bundle ${bundleId} not found`);
    }
    if (!req) {
      throw notFoundError(`Request ${body.requestId} not found`);
    }
    if (bundle.claimedBy && bundle.claimedBy !== user.userId) {
      throw forbiddenError('You can only assign a bundle you claimed');
    }
    if (bundle.claimedBy !== user.userId) {
      throw conflictError('INVALID_STATE', 'Bundle must be claimed by you before assigning');
    }
    // Never trust the client's selected city for a reservation.
    const [origin, shelter] = await Promise.all([
      getLocationById(bundle.collectionPointId), getLocationById(req.shelterId),
    ]);
    if (origin?.type !== 'COLLECTION_POINT' || shelter?.type !== 'SHELTER' ||
        cityOf(origin) !== cityOf(shelter) || cityOf(bundle) !== cityOf(origin) || cityOf(req) !== cityOf(shelter)) {
      throw conflictError('INVALID_STATE', 'Bundle and shelter must belong to the same city');
    }
    if (req.category !== bundle.category) {
      throw conflictError(
        'INVALID_STATE',
        `Request category (${req.category}) does not match bundle category (${bundle.category})`,
      );
    }

    const now = new Date().toISOString();
    try {
      await getDocClient().send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: tableName('Bundles'),
                Key: { bundleId },
                UpdateExpression:
                  'SET requestId = :rid, targetShelterId = :sid, assignedAt = :now, rerouteNeeded = :false, updatedAt = :now REMOVE rerouteReason',
                ConditionExpression:
                  'attribute_exists(bundleId) AND claimedBy = :caller AND (#status = :claimed OR #status = :inTransit) AND attribute_not_exists(requestId) AND collectionPointId = :origin',
                ExpressionAttributeNames: { '#status': 'status' },
                ExpressionAttributeValues: {
                  ':origin': origin.locationId,
                  ':rid': req.requestId,
                  ':sid': req.shelterId,
                  ':now': now,
                  ':false': false,
                  ':caller': user.userId,
                  ':claimed': 'CLAIMED',
                  ':inTransit': 'IN_TRANSIT',
                },
              },
            },
            {
              Update: {
                TableName: tableName('Requests'),
                Key: { requestId: req.requestId },
                UpdateExpression: 'SET updatedAt = :now ADD qtyReserved :qty, qtyOpen :negQty',
                ConditionExpression:
                  'attribute_exists(requestId) AND #status = :open AND category = :cat AND qtyOpen > :zero AND shelterId = :sid',
                ExpressionAttributeNames: { '#status': 'status' },
                ExpressionAttributeValues: {
                  ':now': now,
                  ':qty': bundle.qty,
                  ':negQty': -bundle.qty,
                  ':open': 'OPEN',
                  ':sid': shelter.locationId,
                  ':cat': bundle.category,
                  ':zero': 0,
                },
              },
            },
          ],
        }),
      );
    } catch (err: any) {
      if (err?.name === 'TransactionCanceledException') {
        const reasons: Array<{ Code?: string }> = err.CancellationReasons ?? [];
        if (reasons[1]?.Code === 'ConditionalCheckFailed') {
          throw conflictError(
            'NEED_ALREADY_COVERED',
            'This shelter need has just been covered by another volunteer',
          );
        }
        throw conflictError(
          'INVALID_STATE',
          'Bundle cannot be assigned in its current state (already assigned or not claimed)',
        );
      }
      throw err;
    }

    const updatedBundle = await getBundleById(bundleId, true);

    await writeActivity({
      city: bundle.city,
      type: 'BUNDLE_ASSIGNED',
      actorId: user.userId,
      actorName: user.name,
      summary: `${user.name} selected ${shelter?.name ?? req.shelterId} for ${formatCategoryQty(bundle.category, bundle.qty)}`,
      entityId: bundleId,
      meta: { requestId: req.requestId, shelterId: req.shelterId },
    });

    return updatedBundle!;
  });

  router.post('/bundles/:id/pass', async ctx => {
    const user=await getUser(ctx.event);
    const {stage}=z.object({stage:z.enum(['pickup','receipt'])}).parse(ctx.parseJsonBody());
    const bundle=await getBundleById(ctx.params.id!,true);
    if(!bundle) throw notFoundError('Bundle not found');
    return issuePass(bundle,user,stage);
  });

  router.post('/bundles/:id/pickup', async ({ event, params, parseJsonBody }) => {
    const {code}=z.object({code:z.string().min(1).max(300).optional()}).parse(parseJsonBody());
    const pass=passCheck(code,'pickup');
    const user = await getUser(event);
    requireRoles(user, ['VOLUNTEER']);
    const bundleId = params.id!;
    const now = new Date().toISOString();

    try {
      const res = await getDocClient().send(
        new UpdateCommand({
          TableName: tableName('Bundles'),
          Key: { bundleId },
          UpdateExpression: 'SET #status = :inTransit, pickedUpAt = :now, updatedAt = :now' + pass.update,
          ConditionExpression:
            'attribute_exists(bundleId) AND claimedBy = :caller AND #status = :claimed AND attribute_exists(requestId)' + pass.condition,
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ...pass.values,
            ':inTransit': 'IN_TRANSIT',
            ':claimed': 'CLAIMED',
            ':caller': user.userId,
            ':now': now,
          },
          ReturnValues: 'ALL_NEW',
        }),
      );

      const updated = res.Attributes as Bundle;
      const cp = await getLocationById(updated.collectionPointId);
      await writeActivity({
        city: updated.city,
        type: 'BUNDLE_PICKED_UP',
        actorId: user.userId,
        actorName: user.name,
        summary: `${user.name} picked up ${formatCategoryQty(updated.category, updated.qty)}${cp ? ` from ${cp.name}` : ''}`,
        entityId: bundleId,
      });

      return updated;
    } catch (err: any) {
      if (err?.name === 'ConditionalCheckFailedException') {
        const current = await getBundleById(bundleId, true);
        if (!current) {
          throw notFoundError(`Bundle ${bundleId} not found`);
        }
        if (current.claimedBy && current.claimedBy !== user.userId) {
          throw forbiddenError('You can only pick up a bundle you claimed');
        }
        if (code) throw conflictError('INVALID_STATE','Pickup code expired, replaced or already used.');
        if (current.status === 'CLAIMED' && !current.requestId) {
          throw conflictError(
            'NEEDS_DESTINATION',
            'Choose a destination shelter before marking picked up',
          );
        }
        throw conflictError(
          'INVALID_STATE',
          `Bundle cannot be picked up in status ${current.status}`,
        );
      }
      throw err;
    }
  });

  router.post('/bundles/:id/deliver', async ({ event, params }) => {
    const user = await getUser(event);
    requireRoles(user, ['VOLUNTEER']);
    const bundleId = params.id!;

    const current = await getBundleById(bundleId, true);
    if (!current) {
      throw notFoundError(`Bundle ${bundleId} not found`);
    }
    if (current.claimedBy && current.claimedBy !== user.userId) {
      throw forbiddenError('You can only deliver a bundle you claimed');
    }
    if (!current.requestId) {
      throw conflictError(
        'NEEDS_DESTINATION',
        'Destination shelter was removed; choose a new destination before delivering',
      );
    }
    if (current.status !== 'IN_TRANSIT') {
      throw conflictError('INVALID_STATE', `Bundle must be IN_TRANSIT to deliver (got ${current.status})`);
    }

    const requestId = current.requestId;
    const now = new Date().toISOString();
    const doc = getDocClient();

    try {
      await doc.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: tableName('Bundles'),
                Key: { bundleId },
                UpdateExpression: 'SET #status = :delivered, deliveredAt = :now, updatedAt = :now',
                ConditionExpression:
                  'attribute_exists(bundleId) AND claimedBy = :caller AND #status = :inTransit AND requestId = :rid',
                ExpressionAttributeNames: { '#status': 'status' },
                ExpressionAttributeValues: {
                  ':delivered': 'DELIVERED',
                  ':inTransit': 'IN_TRANSIT',
                  ':caller': user.userId,
                  ':rid': requestId,
                  ':now': now,
                },
              },
            },
            {
              Update: {
                TableName: tableName('Requests'),
                Key: { requestId },
                UpdateExpression:
                  'SET updatedAt = :now ADD qtyDelivered :qty, qtyReserved :negQty',
                ConditionExpression: 'attribute_exists(requestId)',
                ExpressionAttributeValues: {
                  ':now': now,
                  ':qty': current.qty,
                  ':negQty': -current.qty,
                },
              },
            },
          ],
        }),
      );
    } catch (err: any) {
      if (err?.name === 'TransactionCanceledException') {
        const reread = await getBundleById(bundleId, true);
        if (!reread?.requestId) {
          throw conflictError(
            'NEEDS_DESTINATION',
            'Destination shelter was removed; choose a new destination before delivering',
          );
        }
        throw conflictError('INVALID_STATE', 'Bundle cannot be delivered in its current state');
      }
      throw err;
    }

    // Afterwards, if qtyDelivered >= qtyRequested, set request status=FULFILLED with condition status=OPEN
    const updatedReq = await getRequestById(requestId, true);
    if (updatedReq && updatedReq.status === 'OPEN' && updatedReq.qtyDelivered >= updatedReq.qtyRequested) {
      try {
        await doc.send(
          new UpdateCommand({
            TableName: tableName('Requests'),
            Key: { requestId },
            UpdateExpression: 'SET #status = :fulfilled, updatedAt = :now',
            ConditionExpression: '#status = :open AND qtyDelivered >= qtyRequested',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: {
              ':fulfilled': 'FULFILLED',
              ':open': 'OPEN',
              ':now': new Date().toISOString(),
            },
          }),
        );
      } catch (err: any) {
        if (err?.name !== 'ConditionalCheckFailedException') {
          throw err;
        }
      }
    }

    const [deliveredBundle, shelter] = await Promise.all([
      getBundleById(bundleId, true),
      current.targetShelterId ? getLocationById(current.targetShelterId) : Promise.resolve(null),
    ]);

    await writeActivity({
      city: current.city,
      type: 'BUNDLE_DELIVERED',
      actorId: user.userId,
      actorName: user.name,
      summary: `${user.name} delivered ${formatCategoryQty(current.category, current.qty)}${shelter ? ` to ${shelter.name}` : ''}`,
      entityId: bundleId,
      meta: { requestId, shelterId: current.targetShelterId },
    });

    return deliveredBundle!;
  });

  router.get('/bundles/:id/matches', async ({ event, params }) => {
    await getUser(event);
    return computeMatchesForBundle(params.id!);
  });

  router.post('/bundles/:id/confirm-receipt', async (ctx) => {
    const user = await getUser(ctx.event);
    const bundleId = ctx.params.id!;
    const body = ConfirmReceiptBodySchema.parse(ctx.parseJsonBody());
    const pass=passCheck(body.code,'receipt');

    const bundle = await getBundleById(bundleId, true);
    if (!bundle) {
      throw notFoundError(`Bundle ${bundleId} not found`);
    }
    if (bundle.status !== 'DELIVERED') {
      throw conflictError('INVALID_STATE', 'Only DELIVERED bundles can be confirmed');
    }
    if (!bundle.targetShelterId) {
      throw conflictError('INVALID_STATE', 'Delivered bundle is missing targetShelterId');
    }

    requireLocationAccess(user, 'SHELTER_COORD', bundle.targetShelterId);

    const now = new Date().toISOString();
    const doc = getDocClient();

    let confirmedBundle: Bundle;
    try {
      const res = await doc.send(
        new UpdateCommand({
          TableName: tableName('Bundles'),
          Key: { bundleId },
          UpdateExpression: 'SET receivedQty = :receivedQty, updatedAt = :now' + pass.update,
          ConditionExpression:
            'attribute_exists(bundleId) AND #status = :delivered AND attribute_not_exists(receivedQty)' + pass.condition,
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ...pass.values,
            ':receivedQty': body.receivedQty,
            ':delivered': 'DELIVERED',
            ':now': now,
          },
          ReturnValues: 'ALL_NEW',
        }),
      );
      confirmedBundle = res.Attributes as Bundle;
    } catch (err: any) {
      if (err?.name === 'ConditionalCheckFailedException') {
        throw conflictError('INVALID_STATE', body.code ? 'Receipt code expired, replaced or already used.' : 'Receipt has already been confirmed for this bundle');
      }
      throw err;
    }

    const shelter = await getLocationById(bundle.targetShelterId);
    const shelterName = shelter?.name ?? bundle.targetShelterId;
    const diff = body.receivedQty - bundle.qty;

    if (diff !== 0 && bundle.requestId) {
      const reqUpdate = await doc.send(
        new UpdateCommand({
          TableName: tableName('Requests'),
          Key: { requestId: bundle.requestId },
          UpdateExpression: 'SET updatedAt = :now ADD qtyDelivered :diff, qtyOpen :negDiff',
          ConditionExpression: 'attribute_exists(requestId)',
          ExpressionAttributeValues: {
            ':now': now,
            ':diff': diff,
            ':negDiff': -diff,
          },
          ReturnValues: 'ALL_NEW',
        }),
      );

      const updatedReq = reqUpdate.Attributes as
        | { status: string; qtyDelivered: number; qtyRequested: number }
        | undefined;

      if (updatedReq) {
        if (updatedReq.status === 'FULFILLED' && updatedReq.qtyDelivered < updatedReq.qtyRequested) {
          try {
            await doc.send(
              new UpdateCommand({
                TableName: tableName('Requests'),
                Key: { requestId: bundle.requestId },
                UpdateExpression: 'SET #status = :open, updatedAt = :now',
                ConditionExpression: '#status = :fulfilled AND qtyDelivered < qtyRequested',
                ExpressionAttributeNames: { '#status': 'status' },
                ExpressionAttributeValues: {
                  ':open': 'OPEN',
                  ':fulfilled': 'FULFILLED',
                  ':now': new Date().toISOString(),
                },
              }),
            );
          } catch (err: any) {
            if (err?.name !== 'ConditionalCheckFailedException') throw err;
          }
        } else if (
          updatedReq.status === 'OPEN' &&
          updatedReq.qtyDelivered >= updatedReq.qtyRequested
        ) {
          try {
            await doc.send(
              new UpdateCommand({
                TableName: tableName('Requests'),
                Key: { requestId: bundle.requestId },
                UpdateExpression: 'SET #status = :fulfilled, updatedAt = :now',
                ConditionExpression: '#status = :open AND qtyDelivered >= qtyRequested',
                ExpressionAttributeNames: { '#status': 'status' },
                ExpressionAttributeValues: {
                  ':fulfilled': 'FULFILLED',
                  ':open': 'OPEN',
                  ':now': new Date().toISOString(),
                },
              }),
            );
          } catch (err: any) {
            if (err?.name !== 'ConditionalCheckFailedException') throw err;
          }
        }
      }

      await writeActivity({
        city: bundle.city,
        type: 'DISCREPANCY',
        actorId: user.userId,
        actorName: user.name,
        summary: `Receipt discrepancy at ${shelterName}: expected ${bundle.qty}, received ${formatCategoryQty(bundle.category, body.receivedQty)}`,
        entityId: bundleId,
        meta: {
          expectedQty: bundle.qty,
          receivedQty: body.receivedQty,
          diff,
          requestId: bundle.requestId,
        },
      });
    } else {
      await writeActivity({
        city: bundle.city,
        type: 'DELIVERY_CONFIRMED',
        actorId: user.userId,
        actorName: user.name,
        summary: `${user.name} confirmed receipt of ${formatCategoryQty(bundle.category, body.receivedQty)} at ${shelterName}`,
        entityId: bundleId,
      });
    }

    if (bundle.claimedBy) {
      await getNotifier().notify({
        userId: bundle.claimedBy,
        type: 'DELIVERY_RECEIVED',
        message: `${shelterName} confirmed receipt of ${body.receivedQty} (of ${bundle.qty}) ${bundle.category.toLowerCase()}. Thank you for delivering!`,
        bundleId,
      });
    }

    return confirmedBundle;
  });
}
