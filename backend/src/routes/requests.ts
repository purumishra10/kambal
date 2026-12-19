import { TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  cityOf,
  CreateRequestBodySchema,
  PatchRequestBodySchema,
  RequestsQuerySchema,
  URGENCY_WEIGHTS,
  formatCategoryQty,
  type RequestStatus,
  type ShelterRequest,
} from '@blanket-run/shared';
import { ulid } from 'ulid';
import { getUser, requireLocationAccess } from '../lib/auth.js';
import { getDocClient, tableName } from '../lib/db.js';
import { conflictError, notFoundError, validationError } from '../lib/errors.js';
import { getNotifier } from '../lib/notifier.js';
import { enrichRequestsWithSurge } from '../lib/operations.js';
import {
  getLocationById,
  getRequestById,
  putRequest,
  queryBundlesByRequest,
  queryRequestsByShelter,
  queryRequestsByStatus,
  scanAllRequests,
  writeActivity,
} from '../lib/repos.js';
import type { Router } from '../lib/router.js';

export function registerRequestRoutes(router: Router): void {
  router.get('/requests', async ({ event, query }) => {
    await getUser(event);
    const parsed = RequestsQuerySchema.parse(query);

    let items: ShelterRequest[];
    if (parsed.shelterId) {
      items = await queryRequestsByShelter(parsed.shelterId);
      if (parsed.status) {
        items = items.filter((r) => r.status === parsed.status);
      }
    } else if (parsed.status) {
      items = await queryRequestsByStatus(parsed.status);
    } else {
      items = await scanAllRequests();
    }

    if (parsed.city) items = items.filter(item => cityOf(item) === parsed.city);
    const enriched = await enrichRequestsWithSurge(items);

    // Sort surge shelters and higher effective urgency first, then newest
    enriched.sort((a, b) => {
      const surgeRank = (lvl?: string) => (lvl === 'COLD_NIGHT' ? 2 : lvl === 'WATCH' ? 1 : 0);
      const sDiff = surgeRank(b.surgeLevel) - surgeRank(a.surgeLevel);
      if (sDiff !== 0) return sDiff;
      const uA = URGENCY_WEIGHTS[a.effectiveUrgency ?? a.urgency];
      const uB = URGENCY_WEIGHTS[b.effectiveUrgency ?? b.urgency];
      if (uB !== uA) return uB - uA;
      return b.createdAt.localeCompare(a.createdAt);
    });

    return enriched;
  });

  router.post('/requests', async (ctx) => {
    const user = await getUser(ctx.event);
    const body = CreateRequestBodySchema.parse(ctx.parseJsonBody());
    requireLocationAccess(user, 'SHELTER_COORD', body.shelterId);

    const shelter = await getLocationById(body.shelterId);
    if (!shelter) {
      throw notFoundError(`Shelter ${body.shelterId} not found`);
    }
    if (shelter.type !== 'SHELTER') {
      throw validationError(`Location ${body.shelterId} is not a SHELTER`);
    }

    const now = new Date().toISOString();
    const request: ShelterRequest = {
      city: cityOf(shelter),
      requestId: ulid(),
      shelterId: body.shelterId,
      category: body.category,
      qtyRequested: body.qtyRequested,
      qtyDelivered: 0,
      qtyReserved: 0,
      qtyOpen: body.qtyRequested,
      urgency: body.urgency,
      status: 'OPEN',
      ...(body.note ? { note: body.note } : {}),
      createdAt: now,
      updatedAt: now,
    };

    await putRequest(request);
    await writeActivity({
      city: request.city,
      type: 'REQUEST_CREATED',
      actorId: user.userId,
      actorName: user.name,
      summary: `${user.name} posted need for ${formatCategoryQty(request.category, request.qtyRequested)} (${request.urgency}) at ${shelter.name}`,
      entityId: request.requestId,
    });

    const [enriched] = await enrichRequestsWithSurge([request]);
    return enriched!;
  });

  router.patch('/requests/:id', async (ctx) => {
    const user = await getUser(ctx.event);
    const requestId = ctx.params.id!;
    const body = PatchRequestBodySchema.parse(ctx.parseJsonBody());

    const existing = await getRequestById(requestId, true);
    if (!existing) {
      throw notFoundError(`Request ${requestId} not found`);
    }

    requireLocationAccess(user, 'SHELTER_COORD', existing.shelterId);

    if (existing.status === 'CANCELLED') {
      throw conflictError('INVALID_STATE', 'Cancelled requests cannot be modified');
    }

    let newQtyRequested = existing.qtyRequested;
    let newStatus: RequestStatus = existing.status;

    if (body.status === 'CANCELLED') {
      newQtyRequested = existing.qtyDelivered;
      newStatus = 'CANCELLED';
    } else if (body.qtyRequested !== undefined) {
      if (body.qtyRequested < existing.qtyDelivered) {
        throw validationError(
          `qtyRequested (${body.qtyRequested}) must be >= qtyDelivered (${existing.qtyDelivered})`,
        );
      }
      newQtyRequested = body.qtyRequested;
      if (newQtyRequested > existing.qtyDelivered && existing.status === 'FULFILLED') {
        newStatus = 'OPEN';
      } else if (newQtyRequested === existing.qtyDelivered && existing.qtyDelivered > 0) {
        newStatus = 'FULFILLED';
      }
    }

    const newUrgency = body.urgency ?? existing.urgency;
    const delta = newQtyRequested - existing.qtyRequested;
    const now = new Date().toISOString();
    const doc = getDocClient();

    const setParts = [
      'qtyRequested = :newQty',
      'urgency = :urgency',
      '#status = :newStatus',
      'updatedAt = :now',
    ];
    const exprValues: Record<string, unknown> = {
      ':newQty': newQtyRequested,
      ':oldQty': existing.qtyRequested,
      ':oldStatus': existing.status,
      ':urgency': newUrgency,
      ':newStatus': newStatus,
      ':delta': delta,
      ':now': now,
    };

    if (body.note !== undefined) {
      setParts.push('note = :note');
      exprValues[':note'] = body.note;
    }

    let updated: ShelterRequest;
    try {
      const updateRes = await doc.send(
        new UpdateCommand({
          TableName: tableName('Requests'),
          Key: { requestId },
          UpdateExpression: `SET ${setParts.join(', ')} ADD qtyOpen :delta`,
          ConditionExpression:
            'attribute_exists(requestId) AND qtyRequested = :oldQty AND #status = :oldStatus AND qtyDelivered <= :newQty',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: exprValues,
          ReturnValues: 'ALL_NEW',
        }),
      );
      updated = updateRes.Attributes as ShelterRequest;
    } catch (err: any) {
      if (err?.name === 'ConditionalCheckFailedException') {
        const reread = await getRequestById(requestId, true);
        if (reread && newQtyRequested < reread.qtyDelivered) {
          throw validationError(
            `qtyRequested (${newQtyRequested}) must be >= qtyDelivered (${reread.qtyDelivered})`,
          );
        }
        throw conflictError('INVALID_STATE', 'Request changed concurrently; please retry');
      }
      throw err;
    }

    const shelter = await getLocationById(existing.shelterId);
    const shelterName = shelter?.name ?? existing.shelterId;

    await writeActivity({
      city: existing.city,
      type: body.status === 'CANCELLED' ? 'REQUEST_CANCELLED' : 'REQUEST_UPDATED',
      actorId: user.userId,
      actorName: user.name,
      summary:
        body.status === 'CANCELLED'
          ? `${user.name} cancelled ${existing.category.toLowerCase()} need at ${shelterName}`
          : `${user.name} updated ${existing.category.toLowerCase()} need at ${shelterName} to ${newQtyRequested} (${newUrgency})`,
      entityId: requestId,
    });

    // Over-committed reroute resolution (Section 6)
    if (updated.qtyOpen < 0) {
      let remainingDeficit = -updated.qtyOpen;
      const assignedBundles = await queryBundlesByRequest(requestId);
      const candidates = assignedBundles
        .filter((b) => b.status === 'CLAIMED' || b.status === 'IN_TRANSIT')
        .sort((a, b) => (b.assignedAt || '').localeCompare(a.assignedAt || ''));

      const notifier = getNotifier();

      for (const bundle of candidates) {
        if (remainingDeficit <= 0) break;

        const rerouteTime = new Date().toISOString();
        try {
          await doc.send(
            new TransactWriteCommand({
              TransactItems: [
                {
                  Update: {
                    TableName: tableName('Bundles'),
                    Key: { bundleId: bundle.bundleId },
                    UpdateExpression:
                      'SET rerouteNeeded = :true, rerouteReason = :reason, updatedAt = :now REMOVE requestId, targetShelterId, assignedAt',
                    ConditionExpression:
                      'attribute_exists(bundleId) AND requestId = :rid AND (#status = :claimed OR #status = :inTransit)',
                    ExpressionAttributeNames: { '#status': 'status' },
                    ExpressionAttributeValues: {
                      ':true': true,
                      ':reason': 'Shelter need reduced',
                      ':now': rerouteTime,
                      ':rid': requestId,
                      ':claimed': 'CLAIMED',
                      ':inTransit': 'IN_TRANSIT',
                    },
                  },
                },
                {
                  Update: {
                    TableName: tableName('Requests'),
                    Key: { requestId },
                    UpdateExpression:
                      'SET updatedAt = :now ADD qtyReserved :negQty, qtyOpen :qty',
                    ConditionExpression: 'attribute_exists(requestId)',
                    ExpressionAttributeValues: {
                      ':now': rerouteTime,
                      ':negQty': -bundle.qty,
                      ':qty': bundle.qty,
                    },
                  },
                },
              ],
            }),
          );

          remainingDeficit -= bundle.qty;

          if (bundle.claimedBy) {
            await notifier.notify({
              userId: bundle.claimedBy,
              type: 'BUNDLE_REROUTE_NEEDED',
              message: `${shelterName} lowered its need. Please pick a new shelter destination for your ${formatCategoryQty(bundle.category, bundle.qty)}.`,
              bundleId: bundle.bundleId,
            });
          }

          await writeActivity({
            city: bundle.city,
            type: 'BUNDLE_REROUTE_NEEDED',
            actorId: user.userId,
            actorName: user.name,
            summary: `Reroute triggered for ${bundle.claimedByName || 'volunteer'}'s ${formatCategoryQty(bundle.category, bundle.qty)} after ${shelterName} need reduction`,
            entityId: bundle.bundleId,
            meta: { requestId, shelterId: existing.shelterId },
          });
        } catch (err: any) {
          if (err?.name === 'TransactionCanceledException') {
            // Bundle was delivered or released concurrently; never touch delivered bundles
            continue;
          }
          throw err;
        }
      }

      const finalReq = await getRequestById(requestId, true);
      if (finalReq) {
        updated = finalReq;
      }
    }

    const [enriched] = await enrichRequestsWithSurge([updated]);
    return enriched!;
  });
}
