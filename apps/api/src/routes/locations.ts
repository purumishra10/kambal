import { LocationsQuerySchema } from '@blanket-run/shared';
import { getUser } from '../lib/auth.js';
import { notFoundError } from '../lib/errors.js';
import { computeInventorySummary } from '../lib/operations.js';
import { getLocationById, listLocations } from '../lib/repos.js';
import type { Router } from '../lib/router.js';

export function registerLocationRoutes(router: Router): void {
  router.get('/locations', async ({ event, query }) => {
    await getUser(event);
    const parsed = LocationsQuerySchema.parse(query);
    return listLocations(parsed.type);
  });

  router.get('/locations/:id', async ({ event, params }) => {
    await getUser(event);
    const loc = await getLocationById(params.id!);
    if (!loc) {
      throw notFoundError(`Location ${params.id} not found`);
    }
    return loc;
  });

  router.get('/inventory-summary', async ({ event }) => {
    await getUser(event);
    return computeInventorySummary();
  });
}
