import { ActivityQuerySchema } from '@blanket-run/shared';
import { getUser } from '../lib/auth.js';
import { listActivity } from '../lib/repos.js';
import type { Router } from '../lib/router.js';

export function registerActivityRoutes(router: Router): void {
  router.get('/activity', async ({ event, query }) => {
    await getUser(event);
    const parsed = ActivityQuerySchema.parse(query);
    return listActivity(parsed.limit, parsed.city);
  });
}
