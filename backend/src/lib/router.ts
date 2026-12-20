import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { ZodError } from 'zod';
import { getConfig } from './config.js';
import { ApiError, notFoundError, validationError } from './errors.js';

export interface RouteContext {
  event: APIGatewayProxyEventV2;
  params: Record<string, string>;
  query: Record<string, string | undefined>;
  parseJsonBody<T = unknown>(): T;
}

export type RouteHandler = (ctx: RouteContext) => Promise<unknown>;

interface RegisteredRoute {
  method: string;
  segments: string[];
  handler: RouteHandler;
}

function splitPath(rawPath: string): string[] {
  return rawPath.split('/').filter(Boolean);
}

function corsHeaders(): Record<string, string> {
  const cfg = getConfig();
  return {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': cfg.corsOrigin,
    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'Content-Type,Authorization,x-dev-user',
  };
}

export function jsonResponse(
  statusCode: number,
  payload: unknown,
): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: corsHeaders(),
    body: JSON.stringify(payload, (key,value) => key.startsWith('handoff') ? undefined : value),
  };
}

export class Router {
  private readonly routes: RegisteredRoute[] = [];

  on(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', pattern: string, handler: RouteHandler) {
    this.routes.push({
      method: method.toUpperCase(),
      segments: splitPath(pattern),
      handler,
    });
    return this;
  }

  get(pattern: string, handler: RouteHandler) {
    return this.on('GET', pattern, handler);
  }

  post(pattern: string, handler: RouteHandler) {
    return this.on('POST', pattern, handler);
  }

  patch(pattern: string, handler: RouteHandler) {
    return this.on('PATCH', pattern, handler);
  }

  async handle(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
    const method = (event.requestContext?.http?.method || 'GET').toUpperCase();

    if (method === 'OPTIONS') {
      return {
        statusCode: 204,
        headers: corsHeaders(),
        body: '',
      };
    }

    const rawPath = event.rawPath || event.requestContext?.http?.path || '/';
    const pathSegments = splitPath(rawPath);

    try {
      for (const route of this.routes) {
        if (route.method !== method) continue;
        if (route.segments.length !== pathSegments.length) continue;

        const params: Record<string, string> = {};
        let matched = true;

        for (let i = 0; i < route.segments.length; i++) {
          const rSeg = route.segments[i]!;
          const pSeg = pathSegments[i]!;
          if (rSeg.startsWith(':')) {
            params[rSeg.slice(1)] = decodeURIComponent(pSeg);
          } else if (rSeg !== pSeg) {
            matched = false;
            break;
          }
        }

        if (matched) {
          const ctx: RouteContext = {
            event,
            params,
            query: event.queryStringParameters ?? {},
            parseJsonBody<T = unknown>(): T {
              if (!event.body) {
                return {} as T;
              }
              const raw = event.isBase64Encoded
                ? Buffer.from(event.body, 'base64').toString('utf8')
                : event.body;
              try {
                return JSON.parse(raw) as T;
              } catch {
                throw validationError('Malformed JSON request body');
              }
            },
          };

          const result = await route.handler(ctx);
          return jsonResponse(200, result);
        }
      }

      throw notFoundError(`Route not found: ${method} ${rawPath}`);
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        return jsonResponse(400, {
          error: {
            code: 'VALIDATION',
            message: err.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; '),
            details: { issues: err.issues },
          },
        });
      }

      if (err instanceof ApiError) {
        return jsonResponse(err.statusCode, {
          error: {
            code: err.code,
            message: err.message,
            ...(err.details !== undefined ? { details: err.details } : {}),
          },
        });
      }

      const errCode = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (errCode === 'ECONNREFUSED') {
        const endpoint = getConfig().dynamodbEndpoint ?? 'DynamoDB';
        console.error(`Database connection refused (${endpoint}). Ensure Docker / DynamoDB Local is running.`);
        return jsonResponse(503, {
          error: {
            code: 'INTERNAL_ERROR',
            message: `Database unreachable (${endpoint}). Run "npm run db:up" to start DynamoDB Local.`,
          },
        });
      }

      console.error('Unhandled API error:', err);
      const rawMsg = err instanceof Error ? err.message.trim() : '';
      return jsonResponse(500, {
        error: {
          code: 'INTERNAL_ERROR',
          message: rawMsg || 'Internal server error',
        },
      });
    }
  }
}
