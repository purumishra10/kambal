import { CityQuerySchema, LocationsQuerySchema, ReportStockBodySchema } from '@blanket-run/shared';
import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { getUser, requireLocationAccess } from '../lib/auth.js';
import { getDocClient, tableName } from '../lib/db.js';
import { conflictError, notFoundError } from '../lib/errors.js';
import { computeInventorySummary } from '../lib/operations.js';
import { getLocationById, listLocations } from '../lib/repos.js';
import type { Router } from '../lib/router.js';

export function registerLocationRoutes(router: Router): void {
  router.get('/locations', async ({ event, query }) => {
    await getUser(event);
    const parsed = LocationsQuerySchema.parse(query);
    return listLocations(parsed.type, parsed.city);
  });

  router.get('/locations/:id', async ({ event, params }) => {
    await getUser(event);
    const loc = await getLocationById(params.id!);
    if (!loc) {
      throw notFoundError(`Location ${params.id} not found`);
    }
    return loc;
  });

  router.post('/locations/:id/stock', async ctx => {
    const user = await getUser(ctx.event);
    const locationId = ctx.params.id!;
    requireLocationAccess(user, 'SHELTER_COORD', locationId);
    const { category, onHand, issuedLast7Days, previousReport } = ReportStockBodySchema.parse(ctx.parseJsonBody());
    const report = { onHand, issuedLast7Days, reportedAt: new Date().toISOString() };
    // Initialize the parent map on pre-existing shelters, then update one category atomically.
    const key = { TableName: tableName('Locations'), Key: { locationId } };
    try {
      await getDocClient().send(new UpdateCommand({
        ...key,
        UpdateExpression: 'SET stockReports = if_not_exists(stockReports, :empty)',
        ConditionExpression: '#type = :shelter',
        ExpressionAttributeNames: { '#type': 'type' },
        ExpressionAttributeValues: { ':empty': {}, ':shelter': 'SHELTER' },
      }));
    } catch (error) {
      if ((error as Error).name === 'ConditionalCheckFailedException') throw notFoundError('Shelter not found');
      throw error;
    }
    try {
      const result = await getDocClient().send(new UpdateCommand({
        ...key,
        UpdateExpression: 'SET stockReports.#category = :report',
        ConditionExpression: '#type = :shelter AND ' + (previousReport
          ? 'stockReports.#category.reportedAt = :previous' : 'attribute_not_exists(stockReports.#category)'),
        ExpressionAttributeNames: { '#category': category, '#type': 'type' },
        ExpressionAttributeValues: {
          ':report': report, ':shelter': 'SHELTER', ...(previousReport ? { ':previous': previousReport } : {}),
        },
        ReturnValues: 'ALL_NEW',
      }));
      return result.Attributes;
    } catch (error) {
      if ((error as Error).name === 'ConditionalCheckFailedException') {
        throw conflictError('INVALID_STATE', 'This count changed. Reload the shelter and verify the latest count.');
      }
      throw error;
    }
  });

  router.get('/inventory-summary', async ({ event, query }) => {
    await getUser(event);
    return computeInventorySummary(CityQuerySchema.parse(query).city);
  });
}
