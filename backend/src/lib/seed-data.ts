import { CategorySchema, LocationSchema, RoleSchema, UrgencySchema } from '@blanket-run/shared';
import { z } from 'zod';
import hyderabadData from '../../../data/hyderabad.json' with { type: 'json' };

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

export const hyderabad = SeedFileSchema.parse(hyderabadData);
