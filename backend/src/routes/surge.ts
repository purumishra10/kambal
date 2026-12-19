import { CityQuerySchema, SurgeOverrideBodySchema } from '@blanket-run/shared';
import { getUser, requireRoles } from '../lib/auth.js';
import { notFoundError } from '../lib/errors.js';
import { getLocationById } from '../lib/repos.js';
import type { Router } from '../lib/router.js';
import { applySurgeOverride, getSurgeList } from '../lib/weather.js';

export function registerSurgeRoutes(router: Router): void {
  router.get('/surge', async ({ query }) => {
    return getSurgeList(CityQuerySchema.parse(query).city);
  });

  router.post('/admin/surge/override', async (ctx) => {
    const user = await getUser(ctx.event);
    requireRoles(user, ['ADMIN']);
    const body = SurgeOverrideBodySchema.parse(ctx.parseJsonBody());

    const loc = await getLocationById(body.locationId);
    if (!loc || loc.type !== 'SHELTER') {
      throw notFoundError(`Shelter ${body.locationId} not found`);
    }

    return applySurgeOverride(body.locationId, body.minC, {
      userId: user.userId,
      name: user.name,
    });
  });
}
