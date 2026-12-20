import { cityOf } from '@blanket-run/shared';
import { hyderabad } from './seed-data.js';
import type { Bundle, Location, ShelterRequest, User } from '@blanket-run/shared';
import { ulid } from 'ulid';
import {
  putBundle,
  putLocation,
  putRequest,
  putUser,
  wipeAllTables,
  writeActivity,
} from './repos.js';
import { getConfig } from './config.js';
import { ensureTables } from './tables.js';
import { refreshAllShelterWeather } from './weather.js';

export async function loadDemoFixtures(opts?: { wipeFirst?: boolean }): Promise<{
  users: number;
  locations: number;
  bundles: number;
  requests: number;
}> {
  await ensureTables();
  if (opts?.wipeFirst) {
    await wipeAllTables({ preserveUsersTable: getConfig().authMode === 'cognito' });
  }

  const now = new Date().toISOString();

  const locations: Location[] = [
    {
      locationId: 'cp-karol-bagh',
      type: 'COLLECTION_POINT',
      name: 'Karol Bagh Point',
      area: 'Karol Bagh, Central Delhi',
      lat: 28.6514,
      lng: 77.1907,
      contactName: 'Meera Sharma',
      contactPhone: '+91-98100-11001',
      openHours: '8:00 AM - 9:00 PM',
    },
    {
      locationId: 'cp-lajpat-nagar',
      type: 'COLLECTION_POINT',
      name: 'Lajpat Nagar Point',
      area: 'Lajpat Nagar II, South Delhi',
      lat: 28.5677,
      lng: 77.2433,
      contactName: 'Ritu Verma',
      contactPhone: '+91-98100-11002',
      openHours: '9:00 AM - 8:30 PM',
    },
    {
      locationId: 'cp-saket',
      type: 'COLLECTION_POINT',
      name: 'Saket Point',
      area: 'Saket Community Hall, South Delhi',
      lat: 28.5245,
      lng: 77.2066,
      contactName: 'Dev Malhotra',
      contactPhone: '+91-98100-11003',
      openHours: '8:30 AM - 9:30 PM',
    },
    {
      locationId: 'cp-connaught-place',
      type: 'COLLECTION_POINT',
      name: 'Connaught Place Point',
      area: 'Outer Circle, New Delhi',
      lat: 28.6315,
      lng: 77.2167,
      contactName: 'Ananya Sen',
      contactPhone: '+91-98100-11004',
      openHours: '7:30 AM - 10:00 PM',
    },
    {
      locationId: 'sh-asha',
      type: 'SHELTER',
      name: 'Asha Night Shelter',
      area: 'Paharganj, Central Delhi',
      lat: 28.6448,
      lng: 77.2111,
      contactName: 'Sunita Devi',
      contactPhone: '+91-98100-22001',
      openHours: '24 Hours',
    },
    {
      locationId: 'sh-roshni',
      type: 'SHELTER',
      name: 'Roshni Basera',
      area: 'Kashmere Gate, North Delhi',
      lat: 28.6675,
      lng: 77.2282,
      contactName: 'Imran Khan',
      contactPhone: '+91-98100-22002',
      openHours: '24 Hours',
    },
    {
      locationId: 'sh-sahara',
      type: 'SHELTER',
      name: 'Sahara Rain Basera',
      area: 'Nizamuddin, South East Delhi',
      lat: 28.5916,
      lng: 77.2507,
      contactName: 'Harish Tiwari',
      contactPhone: '+91-98100-22003',
      openHours: '24 Hours',
    },
    {
      locationId: 'sh-umeed',
      type: 'SHELTER',
      name: 'Umeed Shelter',
      area: 'AIIMS Flyover Underpass, South Delhi',
      lat: 28.5659,
      lng: 77.2111,
      contactName: 'Kavita Rao',
      contactPhone: '+91-98100-22004',
      openHours: '24 Hours',
    },
    {
      locationId: 'sh-naya-savera',
      type: 'SHELTER',
      name: 'Naya Savera Home',
      area: 'Mehrauli, South West Delhi',
      lat: 28.5204,
      lng: 77.1789,
      contactName: 'Farhan Ali',
      contactPhone: '+91-98100-22005',
      openHours: '6:00 PM - 9:00 AM',
    },
  ];

  const users: User[] = [
    { userId: 'aarav', name: 'Aarav', role: 'VOLUNTEER', locationIds: [], createdAt: now },
    { userId: 'priya', name: 'Priya', role: 'VOLUNTEER', locationIds: [], createdAt: now },
    { userId: 'kabir', name: 'Kabir', role: 'VOLUNTEER', locationIds: [], createdAt: now },
    {
      userId: 'meera',
      name: 'Meera',
      role: 'COLLECTION_ADMIN',
      locationIds: ['cp-karol-bagh'],
      createdAt: now,
    },
    {
      userId: 'dev',
      name: 'Dev',
      role: 'COLLECTION_ADMIN',
      locationIds: ['cp-saket'],
      createdAt: now,
    },
    {
      userId: 'sunita',
      name: 'Sunita',
      role: 'SHELTER_COORD',
      locationIds: ['sh-asha'],
      createdAt: now,
    },
    {
      userId: 'imran',
      name: 'Imran',
      role: 'SHELTER_COORD',
      locationIds: ['sh-roshni'],
      createdAt: now,
    },
    { userId: 'root', name: 'Root', role: 'ADMIN', locationIds: [], createdAt: now },
  ];

  const bundleSeeds: Array<Pick<Bundle, 'collectionPointId' | 'category' | 'qty' | 'note'> & { createdBy?: string }> = [
    {
      collectionPointId: 'cp-karol-bagh',
      category: 'BLANKET',
      qty: 12,
      note: 'Heavy double-layer wool blankets, freshly washed',
    },
    {
      collectionPointId: 'cp-karol-bagh',
      category: 'BLANKET',
      qty: 15,
      note: 'Fleece blankets packed in waterproof sack',
    },
    {
      collectionPointId: 'cp-karol-bagh',
      category: 'JACKET',
      qty: 10,
      note: 'Adult winter puffer jackets (M/L)',
    },
    {
      collectionPointId: 'cp-karol-bagh',
      category: 'SOCKS',
      qty: 20,
      note: 'New thermal wool socks pairs',
    },
    {
      collectionPointId: 'cp-connaught-place',
      category: 'BLANKET',
      qty: 10,
      note: 'Quilted blankets from RWA drive',
    },
    {
      collectionPointId: 'cp-connaught-place',
      category: 'SWEATER',
      qty: 14,
      note: 'Mixed adult and youth knit sweaters',
    },
    {
      collectionPointId: 'cp-connaught-place',
      category: 'WOOLLEN_CAP',
      qty: 18,
      note: 'Knitted beanies and mufflers',
    },
    {
      collectionPointId: 'cp-lajpat-nagar',
      category: 'BLANKET',
      qty: 8,
      note: 'Thick mink blankets',
    },
    {
      collectionPointId: 'cp-lajpat-nagar',
      category: 'JACKET',
      qty: 12,
      note: 'Warm hooded jackets',
    },
    {
      collectionPointId: 'cp-lajpat-nagar',
      category: 'SWEATER',
      qty: 9,
      note: 'Cardigans and pullovers',
    },
    {
      collectionPointId: 'cp-saket',
      category: 'BLANKET',
      qty: 16,
      note: 'Heavy winter blankets ready at gate 2',
    },
    {
      collectionPointId: 'cp-saket',
      category: 'JACKET',
      qty: 7,
      note: 'Children and women winter coats',
    },
    {
      collectionPointId: 'cp-saket',
      category: 'SOCKS',
      qty: 15,
      note: 'Sealed thermal sock packs',
    },
    {
      collectionPointId: 'cp-saket',
      category: 'WOOLLEN_CAP',
      qty: 12,
      note: 'Fleece-lined woollen caps',
    },
  ];

  const requestSeeds: Array<
    Pick<ShelterRequest, 'shelterId' | 'category' | 'qtyRequested' | 'urgency' | 'note'>
  > = [
    {
      shelterId: 'sh-asha',
      category: 'BLANKET',
      qtyRequested: 25,
      urgency: 'HIGH',
      note: 'New arrivals from railway station platform tonight',
    },
    {
      shelterId: 'sh-asha',
      category: 'JACKET',
      qtyRequested: 15,
      urgency: 'MEDIUM',
      note: 'Adult sizes needed for night shift workers',
    },
    {
      shelterId: 'sh-roshni',
      category: 'BLANKET',
      qtyRequested: 20,
      urgency: 'MEDIUM',
      note: 'Overflow tent annex opened at Kashmere Gate',
    },
    {
      shelterId: 'sh-roshni',
      category: 'WOOLLEN_CAP',
      qtyRequested: 25,
      urgency: 'HIGH',
      note: 'Elderly residents exposed to north wind',
    },
    {
      shelterId: 'sh-sahara',
      category: 'SWEATER',
      qtyRequested: 18,
      urgency: 'MEDIUM',
      note: 'Family ward winter clothing',
    },
    {
      shelterId: 'sh-umeed',
      category: 'BLANKET',
      qtyRequested: 30,
      urgency: 'HIGH',
      note: 'Patient attendants sleeping outside hospital gate',
    },
    {
      shelterId: 'sh-umeed',
      category: 'SOCKS',
      qtyRequested: 30,
      urgency: 'LOW',
      note: 'Dry socks replacement stock',
    },
    {
      shelterId: 'sh-naya-savera',
      category: 'JACKET',
      qtyRequested: 12,
      urgency: 'LOW',
      note: ' Evening distribution stock',
    },
  ];

  locations.push(...hyderabad.locations);
  users.push(...hyderabad.users.map(u => ({ ...u, createdAt: now })));
  bundleSeeds.push(...hyderabad.bundles);
  requestSeeds.push(...hyderabad.requests);
  const cities = new Map(locations.map(loc => [loc.locationId, cityOf(loc)]));

  await Promise.all(locations.map((l) => putLocation(l)));
  await Promise.all(users.map((u) => putUser(u)));

  for (let i = 0; i < bundleSeeds.length; i++) {
    const seed = bundleSeeds[i]!;
    const ts = new Date(Date.now() - (bundleSeeds.length - i) * 60_000).toISOString();
    await putBundle({
      city: cities.get(seed.collectionPointId),
      bundleId: ulid(),
      collectionPointId: seed.collectionPointId,
      category: seed.category,
      qty: seed.qty,
      note: seed.note,
      status: 'AVAILABLE',
      rerouteNeeded: false,
      createdBy: seed.createdBy ?? (seed.collectionPointId === 'cp-saket' ? 'dev' : 'meera'),
      createdAt: ts,
      updatedAt: ts,
    });
  }

  for (let i = 0; i < requestSeeds.length; i++) {
    const seed = requestSeeds[i]!;
    const ts = new Date(Date.now() - (requestSeeds.length - i) * 45_000).toISOString();
    await putRequest({
      city: cities.get(seed.shelterId),
      requestId: ulid(),
      shelterId: seed.shelterId,
      category: seed.category,
      qtyRequested: seed.qtyRequested,
      qtyDelivered: 0,
      qtyReserved: 0,
      qtyOpen: seed.qtyRequested,
      urgency: seed.urgency,
      status: 'OPEN',
      note: seed.note?.trim(),
      createdAt: ts,
      updatedAt: ts,
    });
  }

  await refreshAllShelterWeather();

  for (const city of new Set(cities.values())) await writeActivity({
    city, type: 'DEMO_RESET',
    actorId: 'root',
    actorName: 'Root',
    summary: 'Demo data initialized across ' + city + ' collection points and night shelters',
  });

  return {
    users: users.length,
    locations: locations.length,
    bundles: bundleSeeds.length,
    requests: requestSeeds.length,
  };
}
