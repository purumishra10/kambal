import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import express, { type Express } from 'express';
import { fileURLToPath } from 'node:url';
import { handler } from './handlers/api.js';
import { getConfig } from './lib/config.js';

export function createDevApp(): Express {
  const app = express();
  app.use(express.text({ type: '*/*', limit: '6mb' }));

  app.all('*', async (req, res) => {
    const queryStringParameters: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.query)) {
      if (typeof v === 'string') {
        queryStringParameters[k] = v;
      } else if (Array.isArray(v) && typeof v[0] === 'string') {
        queryStringParameters[k] = v[0];
      }
    }

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') {
        headers[k] = v;
      } else if (Array.isArray(v)) {
        headers[k] = v.join(', ');
      }
    }

    const rawUrl = req.originalUrl || req.url;
    const qIdx = rawUrl.indexOf('?');
    const rawPath = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
    const rawQueryString = qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '';

    const event: APIGatewayProxyEventV2 = {
      version: '2.0',
      routeKey: '$default',
      rawPath,
      rawQueryString,
      headers,
      queryStringParameters:
        Object.keys(queryStringParameters).length > 0 ? queryStringParameters : undefined,
      body: typeof req.body === 'string' && req.body.length > 0 ? req.body : undefined,
      isBase64Encoded: false,
      requestContext: {
        accountId: 'local',
        apiId: 'local',
        domainName: 'localhost',
        domainPrefix: 'localhost',
        http: {
          method: req.method,
          path: rawPath,
          protocol: 'HTTP/1.1',
          sourceIp: req.ip || '127.0.0.1',
          userAgent: req.get('user-agent') || 'local',
        },
        requestId: 'local-req',
        routeKey: '$default',
        stage: '$default',
        time: new Date().toISOString(),
        timeEpoch: Date.now(),
      },
    };

    const result = await handler(event);
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        if (v !== undefined) {
          res.setHeader(k, String(v));
        }
      }
    }
    res.status(result.statusCode ?? 200).send(result.body ?? '');
  });

  return app;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const { port } = getConfig();
  const app = createDevApp();
  app.listen(port, () => {
    console.log(`Blanket Run API dev server listening on http://localhost:${port}`);
  });
}
