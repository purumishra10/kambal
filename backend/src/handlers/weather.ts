import type { SurgeInfo } from '@blanket-run/shared';
import { refreshAllShelterWeather } from '../lib/weather.js';

export async function handler(): Promise<{ updated: number; shelters: SurgeInfo[] }> {
  const shelters = await refreshAllShelterWeather();
  return {
    updated: shelters.length,
    shelters,
  };
}
