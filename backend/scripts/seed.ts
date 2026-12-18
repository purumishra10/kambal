import {
  CategorySchema,
  LocationSchema,
  RoleSchema,
  UrgencySchema,
  type Bundle,
  type Location,
  type ShelterRequest,
  type User,
} from '@blanket-run/shared';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ulid } from 'ulid';
import { z } from 'zod';
import { verifyInvariants } from '../src/lib/invariants.js';
import {
  putBundle,
  putLocation,
  putRequest,
  putUser,
  writeActivity,
} from '../src/lib/repos.js';
import { ensureTables } from '../src/lib/tables.js';
import { refreshAllShelterWeather } from '../src/lib/weather.js';

const SeedUserSchema = z.object({
  userId: z.string().min(1),
  name: z.string().min(1),
  role: RoleSchema,
  locationIds: z.array(z.string()).default([]),
});

const SeedBundleSchema = z.object({
  collectionPointId: z.string().min(1),
  category: CategorySchema,
  qty: z.number().int().min(1).max(200),
  note: z.string().optional(),
  createdBy: z.string().min(1).default('meera'),
});

const SeedRequestSchema = z.object({
  shelterId: z.string().min(1),
  category: CategorySchema,
  qtyRequested: z.number().int().min(1).max(500),
  urgency: UrgencySchema,
  note: z.string().optional(),
});

export const SeedFileSchema = z.object({
  locations: z.array(LocationSchema).min(1),
  users: z.array(SeedUserSchema).min(1),
  bundles: z.array(SeedBundleSchema),
  requests: z.array(SeedRequestSchema),
});

export type SeedFile = z.infer<typeof SeedFileSchema>;

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SEED_PATH = resolve(__dirname, '../../data/seed.json');

export function loadSeedFile(seedPath = DEFAULT_SEED_PATH): SeedFile {
  const raw = readFileSync(seedPath, 'utf-8');
  return SeedFileSchema.parse(JSON.parse(raw));
}

export async function runSeed(seedPath = DEFAULT_SEED_PATH): Promise<{
  users: number;
  locations: number;
  bundles: number;
  requests: number;
}> {
  await ensureTables();
  const data = loadSeedFile(seedPath);
  const now = new Date().toISOString();

  const locations: Location[] = data.locations;
  const users: User[] = data.users.map((u) => ({
    ...u,
    createdAt: now,
  }));

  await Promise.all(locations.map((loc) => putLocation(loc)));
  await Promise.all(users.map((u) => putUser(u)));

  for (let i = 0; i < data.bundles.length; i++) {
    const seed = data.bundles[i]!;
    const ts = new Date(Date.now() - (data.bundles.length - i) * 60_000).toISOString();
    const bundle: Bundle = {
      bundleId: ulid(),
      collectionPointId: seed.collectionPointId,
      category: seed.category,
      qty: seed.qty,
      ...(seed.note ? { note: seed.note.trim() } : {}),
      status: 'AVAILABLE',
      rerouteNeeded: false,
      createdBy: seed.createdBy,
      createdAt: ts,
      updatedAt: ts,
    };
    await putBundle(bundle);
  }

  for (let i = 0; i < data.requests.length; i++) {
    const seed = data.requests[i]!;
    const ts = new Date(Date.now() - (data.requests.length - i) * 45_000).toISOString();
    const req: ShelterRequest = {
      requestId: ulid(),
      shelterId: seed.shelterId,
      category: seed.category,
      qtyRequested: seed.qtyRequested,
      qtyDelivered: 0,
      qtyReserved: 0,
      qtyOpen: seed.qtyRequested,
      urgency: seed.urgency,
      status: 'OPEN',
      ...(seed.note ? { note: seed.note.trim() } : {}),
      createdAt: ts,
      updatedAt: ts,
    };
    await putRequest(req);
  }

  await refreshAllShelterWeather();

  await writeActivity({
    type: 'SEED_LOADED',
    actorId: 'root',
    actorName: 'Root',
    summary: `Official seed loaded: ${locations.length} locations, ${data.bundles.length} bundles, ${data.requests.length} shelter requests`,
  });

  const report = await verifyInvariants();
  if (!report.ok) {
    throw new Error(
      `Seed invariant verification failed with ${report.violations.length} violations`,
    );
  }

  return {
    users: users.length,
    locations: locations.length,
    bundles: data.bundles.length,
    requests: data.requests.length,
  };
}

const isEntrypoint =
  process.argv[1] &&
  resolve(process.argv[1]).toLowerCase() ===
    resolve(fileURLToPath(import.meta.url)).toLowerCase();

if (isEntrypoint) {
  runSeed()
    .then((counts) => {
      console.log('Seeded Blanket Run from data/seed.json:', counts);
    })
    .catch((err) => {
      console.error('Failed to seed database:', err);
      process.exit(1);
    });
}
