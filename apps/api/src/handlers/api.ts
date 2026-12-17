import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { getUser } from '../lib/auth.js';
import { Router } from '../lib/router.js';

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

  return router;
}

const appRouter = buildRouter();

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  return appRouter.handle(event);
}
