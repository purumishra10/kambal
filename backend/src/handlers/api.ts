import { registerReliefRoutes } from '../routes/relief.js';
import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { getUser } from '../lib/auth.js';
import { Router } from '../lib/router.js';
import { registerActivityRoutes } from '../routes/activity.js';
import { registerAdminRoutes } from '../routes/admin.js';
import { registerBundleRoutes } from '../routes/bundles.js';
import { registerImpactRoutes } from '../routes/impact.js';
import { registerIntakeRoutes } from '../routes/intake.js';
import { registerLocationRoutes } from '../routes/locations.js';
import { registerNotificationRoutes } from '../routes/notifications.js';
import { registerRequestRoutes } from '../routes/requests.js';
import { registerSurgeRoutes } from '../routes/surge.js';

export function buildRouter(): Router {
  const router = new Router();

  router.get('/health', async () => ({
    ok: true,
    service: 'blanket-run-api',
    time: new Date().toISOString(),
  }));

  router.get('/me', async ({ event }) => {
    return getUser(event);
  });

  registerReliefRoutes(router);
  registerLocationRoutes(router);
  registerBundleRoutes(router);
  registerRequestRoutes(router);
  registerNotificationRoutes(router);
  registerActivityRoutes(router);
  registerAdminRoutes(router);
  registerSurgeRoutes(router);
  registerIntakeRoutes(router);
  registerImpactRoutes(router);

  return router;
}

const appRouter = buildRouter();

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  return appRouter.handle(event);
}
