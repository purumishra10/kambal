import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDevApp } from '../src/dev-server.js';
import { putUser } from '../src/lib/repos.js';
import { ensureTables } from '../src/lib/tables.js';

describe('API foundation (1A.3)', () => {
  let server: Server;
  let baseUrl = '';

  beforeAll(async () => {
    await ensureTables();
    await putUser({
      userId: 'test-vol-priya',
      name: 'Priya',
      role: 'VOLUNTEER',
      locationIds: [],
      createdAt: new Date().toISOString(),
    });

    const app = createDevApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('serves GET /health through the dev server', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; service: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe('blanket-run-api');
  });

  it('enforces x-dev-user on GET /me and loads seeded or auto-created users', async () => {
    const unauth = await fetch(`${baseUrl}/me`);
    expect(unauth.status).toBe(401);
    const unauthJson = (await unauth.json()) as { error: { code: string } };
    expect(unauthJson.error.code).toBe('UNAUTHENTICATED');

    const priyaRes = await fetch(`${baseUrl}/me`, {
      headers: { 'x-dev-user': 'test-vol-priya' },
    });
    expect(priyaRes.status).toBe(200);
    const priya = (await priyaRes.json()) as { userId: string; name: string; role: string };
    expect(priya.userId).toBe('test-vol-priya');
    expect(priya.name).toBe('Priya');
    expect(priya.role).toBe('VOLUNTEER');
  });
});
