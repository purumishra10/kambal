import { getUser } from '../lib/auth.js';
import { notFoundError } from '../lib/errors.js';
import { listNotificationsForUser, markNotificationRead } from '../lib/repos.js';
import type { Router } from '../lib/router.js';

export function registerNotificationRoutes(router: Router): void {
  router.get('/notifications', async ({ event }) => {
    const user = await getUser(event);
    return listNotificationsForUser(user.userId);
  });

  router.post('/notifications/:id/read', async ({ event, params }) => {
    const user = await getUser(event);
    const updated = await markNotificationRead(user.userId, params.id!);
    if (!updated) {
      throw notFoundError(`Notification ${params.id} not found`);
    }
    return updated;
  });
}
