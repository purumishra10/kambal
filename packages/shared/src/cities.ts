import { z } from 'zod';

export const CITIES = ['Delhi', 'Hyderabad'] as const;
export const CitySchema = z.enum(CITIES);
export type City = z.infer<typeof CitySchema>;
export const CITY_CENTERS: Record<City, [number, number]> = {
  Delhi: [28.605, 77.214],
  Hyderabad: [17.405, 78.47],
};

// Historical rows predate city selection. They belong to Delhi permanently.
export function cityOf(row: { city?: City }): City {
  return row.city ?? 'Delhi';
}
export const CityQuerySchema = z.object({ city: CitySchema.optional() });
