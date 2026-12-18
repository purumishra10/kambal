import type { Location, ShelterRequest } from '@blanket-run/shared';

export function visibleShortages(
  locations: Location[], requestsByShelter: ReadonlyMap<string, ShelterRequest[]>,
) {
  const totals = new Map<string, number>();
  for (const { locationId, type } of locations) {
    if (type !== 'SHELTER') continue;
    const requests = requestsByShelter.get(locationId) ?? [];
    const open = requests.reduce((sum, r) =>
      r.status === 'OPEN' ? sum + Math.max(0, r.qtyOpen) : sum, 0);
    if (open > 0) totals.set(locationId, open);
  }
  return totals;
}

export type Sample = { x: number; y: number; value: number };
export type Surface = 'shortage' | 'forecast';

// Sum nearby unmet quantities. For temperature, interpolate the readings instead
// of summing degrees. Both fields fade to transparent outside the sampled area.
export function sampleField(samples: Sample[], x: number, y: number, radius: number, mode: Surface) {
  let total = 0, weight = 0, peak = 0;
  for (const p of samples) {
    const distance = ((p.x - x) ** 2 + (p.y - y) ** 2) / (radius * radius);
    if (distance >= 1) continue;
    const kernel = (1 - distance) ** 3;
    const w = mode === 'forecast' ? kernel / Math.max(0.00001, distance) : kernel;
    total += w * p.value;
    weight += w;
    peak = Math.max(peak, kernel);
  }
  if (!weight) return undefined;
  if (mode === 'forecast') return { value: total / weight, alpha: Math.min(0.68, 1.8 * peak) };
  return { value: total, alpha: Math.min(0.8, Math.sqrt(total / 26)) };
}

const palettes = {
  shortage: [[255,221,91],[255,144,33],[239,59,45],[151,12,75]],
  forecast: [[63,30,148],[28,91,211],[35,180,200],[255,198,83]],
};

export function surfaceColor(value: number, mode: Surface) {
  const t = mode === 'forecast' ? (value - 3) / 12 : value / 45;
  const position = Math.max(0, Math.min(1,t)) * 3;
  const i = Math.min(2, Math.floor(position));
  const palette = palettes[mode];
  return palette[i].map((a,j) => Math.round(a + (palette[i+1][j] - a) * (position-i)));
}
