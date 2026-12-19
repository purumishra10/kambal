import type { City, DailyLow, Location, SurgeInfo, WeatherRecord } from '@blanket-run/shared';
import { getConfig } from './config.js';
import { getNotifier } from './notifier.js';
import { computeSurgeLevel } from './operations.js';
import {
  getLocationById,
  getWeatherByLocation,
  listLocations,
  listWeather,
  putWeather,
  writeActivity,
} from './repos.js';

export interface ForecastReading {
  dailyLows: DailyLow[];
  forecastMinC: number;
  forecastDate: string;
  source: string;
}

export interface WeatherClient {
  fetchTonightMinC(shelter: Pick<Location, 'locationId' | 'city' | 'lat' | 'lng'>): Promise<ForecastReading>;
}

function delhiDate(offset = 0) {
  return new Date(Date.now() + (5.5 + 24 * offset) * 3_600_000).toISOString().slice(0, 10);
}

function fixtureLows(base: number): DailyLow[] {
  return [0, -2, -4, -1, 1].map((delta, i) => ({
    date: delhiDate(i), minC: Math.round((base + delta) * 10) / 10,
  }));
}

export class FixtureWeatherClient implements WeatherClient {
  async fetchTonightMinC(
    shelter: Pick<Location, 'locationId' | 'city' | 'lat' | 'lng'>,
  ): Promise<ForecastReading> {
    const today = delhiDate();
    // Deterministic mild-to-cool winter temperatures by location hash
    let hash = 0;
    for (let i = 0; i < shelter.locationId.length; i++) {
      hash = (hash * 31 + shelter.locationId.charCodeAt(i)) % 100;
    }
    const forecastMinC = Math.round(((shelter.city === 'Hyderabad' ? 13 : 9.5) + (hash % 40) / 10) * 10) / 10;
    return {
      forecastMinC,
      forecastDate: today,
      dailyLows: fixtureLows(forecastMinC),
      source: 'fixture',
    };
  }
}

export class OpenMeteoClient implements WeatherClient {
  async fetchTonightMinC(
    shelter: Pick<Location, 'locationId' | 'city' | 'lat' | 'lng'>,
  ): Promise<ForecastReading> {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(shelter.lat));
    url.searchParams.set('longitude', String(shelter.lng));
    url.searchParams.set('daily', 'temperature_2m_min');
    url.searchParams.set('timezone', 'Asia/Kolkata');
    url.searchParams.set('forecast_days', '5');

    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      daily?: { time?: string[]; temperature_2m_min?: number[] };
    };
    const dailyLows = (data.daily?.time ?? []).flatMap((date,i) => {
      const minC = data.daily?.temperature_2m_min?.[i];
      return typeof minC === 'number' && Number.isFinite(minC) ? [{ date, minC }] : [];
    });
    const today = dailyLows.find(day => day.date === delhiDate());
    if (!today) {
      throw new Error('Open-Meteo response missing daily.temperature_2m_min');
    }
    return {
      dailyLows,
      forecastMinC: today.minC,
      forecastDate: today.date,
      source: 'open-meteo',
    };
  }
}

export function getWeatherClient(): WeatherClient {
  return getConfig().weatherMode === 'live' ? new OpenMeteoClient() : new FixtureWeatherClient();
}

function forecastSeries(record?: WeatherRecord) {
  if (!record) return [];
  const today = delhiDate();
  // Upgrade old demo records without extrapolating missing live forecasts.
  const series = record.source === 'fixture' ? fixtureLows(record.forecastMinC)
    : record.dailyLows?.slice() ?? [{ date: record.forecastDate, minC: record.forecastMinC }];
  if (record.overrideMinC !== undefined && !series.some(day => day.date === today)) {
    series.unshift({ date: today, minC: record.overrideMinC });
  }
  return series.filter(day => day.date >= today).map(day => {
    const override = day.date === today ? record.overrideMinC : undefined;
    const minC = override ?? day.minC;
    return {
      date: day.date, minC, source: override !== undefined ? 'override' : record.source,
      level: computeSurgeLevel({ ...record, forecastMinC: minC, overrideMinC: undefined }).level,
    };
  });
}

export function toSurgeInfo(shelter: Location, record?: WeatherRecord): SurgeInfo {
  const fallbackNow = new Date().toISOString();
  const { level, effectiveMinC } = computeSurgeLevel(record);
  const hasOverride = record?.overrideMinC !== undefined;

  return {
    locationId: shelter.locationId,
    name: shelter.name,
    dailyLows: forecastSeries(record),
    forecastMinC: effectiveMinC ?? 12,
    ...(hasOverride ? { overrideMinC: record!.overrideMinC } : {}),
    level,
    source: hasOverride ? 'override' : record?.source ?? 'default',
    fetchedAt: record?.fetchedAt ?? fallbackNow,
  };
}

export async function refreshAllShelterWeather(city?: City): Promise<SurgeInfo[]> {
  const shelters = await listLocations('SHELTER', city);
  const client = getWeatherClient();
  const notifier = getNotifier();
  const results: SurgeInfo[] = [];

  for (const shelter of shelters) {
    const existing = await getWeatherByLocation(shelter.locationId);
    const prevLevel = computeSurgeLevel(existing ?? undefined).level;

    const reading = await client.fetchTonightMinC(shelter);
    const now = new Date().toISOString();
    const record: WeatherRecord = {
      locationId: shelter.locationId,
      forecastMinC: reading.forecastMinC,
      forecastDate: reading.forecastDate,
      dailyLows: reading.dailyLows,
      source: reading.source,
      fetchedAt: now,
      ...(existing?.overrideMinC !== undefined ? { overrideMinC: existing.overrideMinC } : {}),
    };

    await putWeather(record);
    const nextInfo = toSurgeInfo(shelter, record);
    results.push(nextInfo);

    if (prevLevel !== 'COLD_NIGHT' && nextInfo.level === 'COLD_NIGHT') {
      await notifier.notifyVolunteers({
        type: 'COLD_NIGHT_ALERT',
        message: `Cold night tonight near ${shelter.name} (${Math.round(nextInfo.forecastMinC)}C). Shelter needs escalated to HIGH urgency.`,
      });
      await writeActivity({
        city: shelter.city,
        type: 'COLD_NIGHT_ALERT',
        actorId: 'weather-monitor',
        actorName: 'Weather Monitor',
        summary: `Cold-Night Surge triggered near ${shelter.name} (${Math.round(nextInfo.forecastMinC)}C)`,
        entityId: shelter.locationId,
      });
    }
  }

  return results;
}

export async function getSurgeList(city?: City): Promise<SurgeInfo[]> {
  const [shelters, records] = await Promise.all([listLocations('SHELTER', city), listWeather()]);
  const recordMap = new Map(records.map((r) => [r.locationId, r]));

  return shelters.map((shelter) => toSurgeInfo(shelter, recordMap.get(shelter.locationId)));
}

export async function applySurgeOverride(
  locationId: string,
  minC: number | null,
  actor: { userId: string; name: string },
): Promise<SurgeInfo> {
  const shelter = await getLocationById(locationId);
  if (!shelter || shelter.type !== 'SHELTER') {
    throw new Error(`Shelter ${locationId} not found`);
  }

  const existing = await getWeatherByLocation(locationId);
  const prevLevel = computeSurgeLevel(existing ?? undefined).level;
  const now = new Date().toISOString();

  let baseForecast = existing?.forecastMinC;
  let forecastDate = existing?.forecastDate ?? now.slice(0, 10);
  let baseSource = existing?.source ?? 'fixture';
  let dailyLows = existing?.dailyLows;

  if (baseForecast === undefined) {
    const reading = await new FixtureWeatherClient().fetchTonightMinC(shelter);
    baseForecast = reading.forecastMinC;
    forecastDate = reading.forecastDate;
    baseSource = reading.source;
    dailyLows = reading.dailyLows;
  }

  const nextRecord: WeatherRecord = {
    locationId,
    forecastMinC: baseForecast,
    forecastDate,
    ...(dailyLows ? { dailyLows } : {}),
    source: baseSource,
    fetchedAt: now,
    ...(minC !== null ? { overrideMinC: minC } : {}),
  };

  await putWeather(nextRecord);
  const info = toSurgeInfo(shelter, nextRecord);

  if (prevLevel !== 'COLD_NIGHT' && info.level === 'COLD_NIGHT') {
    await getNotifier().notifyVolunteers({
      type: 'COLD_NIGHT_ALERT',
      message: `Cold night tonight near ${shelter.name} (${Math.round(info.forecastMinC)}C). Shelter needs escalated to HIGH urgency.`,
    });
  }

  await writeActivity({
    city: shelter.city,
    type: 'SURGE_OVERRIDE',
    actorId: actor.userId,
    actorName: actor.name,
    summary:
      minC !== null
        ? `${actor.name} set forecast override for ${shelter.name} to ${minC}C (${info.level})`
        : `${actor.name} cleared forecast override for ${shelter.name}`,
    entityId: locationId,
  });

  return info;
}
