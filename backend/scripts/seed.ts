import { cityOf } from '@blanket-run/shared';
import { SeedFileSchema, hyderabad, type SeedFile } from '../src/lib/seed-data.js';
export { SeedFileSchema, type SeedFile };
import {
  type Bundle,
  type Location,
  type ShelterRequest,
  type User,
} from '@blanket-run/shared';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ulid } from 'ulid';
import { verifyInvariants } from '../src/lib/invariants.js';
import {
  getUserById,
  listLocations,
  putBundle,
  putLocation,
  putRequest,
  putUser,
  writeActivity,
} from '../src/lib/repos.js';
import { ensureTables } from '../src/lib/tables.js';
import { refreshAllShelterWeather } from '../src/lib/weather.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SEED_PATH = resolve(__dirname, '../../data/seed.json');

export function loadSeedFile(seedPath = DEFAULT_SEED_PATH): SeedFile {
  const raw = readFileSync(seedPath, 'utf-8');
  const data = SeedFileSchema.parse(JSON.parse(raw));
  if (seedPath === DEFAULT_SEED_PATH) {
    data.locations.push(...hyderabad.locations);
    data.users.push(...hyderabad.users);
    data.bundles.push(...hyderabad.bundles);
    data.requests.push(...hyderabad.requests);
  }
  return data;
}

export async function runSeed(seedPath = DEFAULT_SEED_PATH, addHyderabad = false): Promise<{
  users: number;
  locations: number;
  bundles: number;
  requests: number;
}> {
  await ensureTables();
  if (addHyderabad) {
    const existing = await listLocations();
    const ids = new Set(hyderabad.locations.map(loc => loc.locationId));
    if (existing.some(loc => loc.city === 'Hyderabad' || ids.has(loc.locationId))) {
      throw new Error('Hyderabad already has locations. Refusing to duplicate the demo inventory.');
    }
    if ((await Promise.all(hyderabad.users.map(u => getUserById(u.userId)))).some(Boolean)) {
      throw new Error('A Hyderabad demo user ID is already in use. No records changed.');
    }
  }
  const data = addHyderabad ? hyderabad : loadSeedFile(seedPath);
  const byId = new Map(data.locations.map(loc => [loc.locationId, loc]));
  if (byId.size !== data.locations.length ||
      data.bundles.some(b => byId.get(b.collectionPointId)?.type !== 'COLLECTION_POINT') ||
      data.requests.some(r => byId.get(r.shelterId)?.type !== 'SHELTER')) {
    throw new Error('Seed locations must have unique IDs and valid references');
  }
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
      city: cityOf(byId.get(seed.collectionPointId)!),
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
      city: cityOf(byId.get(seed.shelterId)!),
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

  await refreshAllShelterWeather(addHyderabad ? 'Hyderabad' : undefined);
  for (const city of new Set(locations.map(cityOf))) {
    const ids = new Set(locations.filter(loc => cityOf(loc) === city).map(loc => loc.locationId));
    await writeActivity({
      city, type: 'SEED_LOADED', actorId: 'root', actorName: 'Root',
      summary: city + ' demo loaded · ' + data.bundles.filter(b => ids.has(b.collectionPointId)).length +
        ' bundles · ' + data.requests.filter(r => ids.has(r.shelterId)).length + ' shelter requests',
    });
  }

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
  runSeed(DEFAULT_SEED_PATH, process.argv.includes('--hyderabad'))
    .then((counts) => {
      console.log('Seeded Kambal demo:', counts);
    })
    .catch((err) => {
      console.error('Failed to seed database:', err);
      process.exit(1);
    });
}
