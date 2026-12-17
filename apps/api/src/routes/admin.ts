import { getUser, requireRoles } from '../lib/auth.js';
import { getConfig } from '../lib/config.js';
import { loadDemoFixtures } from '../lib/demo-fixtures.js';
import { forbiddenError } from '../lib/errors.js';
import { verifyInvariants } from '../lib/invariants.js';
import { sweepExpiredClaims } from '../lib/operations.js';
import type { Router } from '../lib/router.js';

export function registerAdminRoutes(router: Router): void {
  router.post('/admin/sweep', async ({ event }) => {
    const user = await getUser(event);
    requireRoles(user, ['ADMIN']);
    return sweepExpiredClaims({ userId: user.userId, name: user.name });
  });

  router.get('/admin/invariants', async ({ event }) => {
    const user = await getUser(event);
    requireRoles(user, ['ADMIN']);
    return verifyInvariants();
  });

  router.post('/admin/reset-demo', async ({ event }) => {
    const cfg = getConfig();
    const user = await getUser(event);
    if (cfg.authMode !== 'dev' && user.role !== 'ADMIN') {
      throw forbiddenError('Only ADMIN may reset demo data outside dev mode');
    }
    const counts = await loadDemoFixtures({ wipeFirst: true });
    return {
      ok: true,
      message: `Reset complete: ${counts.locations} locations, ${counts.users} users, ${counts.bundles} bundles, ${counts.requests} requests`,
    };
  });
}
