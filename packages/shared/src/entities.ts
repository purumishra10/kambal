import { CitySchema } from './cities.js';
import { z } from 'zod';
import {
  BundleStatusSchema,
  CategorySchema,
  LocationTypeSchema,
  NotificationTypeSchema,
  RequestStatusSchema,
  RoleSchema,
  SurgeLevelSchema,
  UrgencySchema,
} from './enums.js';

export const UserSchema = z.object({
  userId: z.string().min(1),
  name: z.string().min(1),
  role: RoleSchema,
  locationIds: z.array(z.string()).default([]),
  createdAt: z.string(),
});
export type User = z.infer<typeof UserSchema>;

export const StockCountSchema = z.object({
  onHand: z.number().int().min(0).max(1_000_000),
  issuedLast7Days: z.number().int().min(0).max(1_000_000),
});
export const StockReportSchema = StockCountSchema.extend({ reportedAt: z.string().datetime() });
export type StockReport = z.infer<typeof StockReportSchema>;

export const LocationSchema = z.object({
  city: CitySchema.optional(),
  locationId: z.string().min(1),
  type: LocationTypeSchema,
  name: z.string().min(1),
  area: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  contactName: z.string().min(1),
  contactPhone: z.string().min(1),
  openHours: z.string().min(1),
  stockReports: z.record(CategorySchema, StockReportSchema).optional(),
});
export type Location = z.infer<typeof LocationSchema>;

export const BundleSchema = z.object({
  city: CitySchema.optional(),
  bundleId: z.string().min(1),
  collectionPointId: z.string().min(1),
  category: CategorySchema,
  qty: z.number().int().min(1).max(200),
  note: z.string().optional(),
  status: BundleStatusSchema,
  claimedBy: z.string().optional(),
  claimedByName: z.string().optional(),
  claimedAt: z.string().optional(),
  claimExpiresAt: z.string().optional(),
  requestId: z.string().optional(),
  targetShelterId: z.string().optional(),
  assignedAt: z.string().optional(),
  pickedUpAt: z.string().optional(),
  deliveredAt: z.string().optional(),
  pickupVerifiedAt: z.string().optional(),
  receiptVerifiedAt: z.string().optional(),
  receivedQty: z.number().int().min(0).optional(),
  rerouteNeeded: z.boolean().default(false),
  rerouteReason: z.string().optional(),
  createdBy: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Bundle = z.infer<typeof BundleSchema>;

export const ShelterRequestSchema = z.object({
  city: CitySchema.optional(),
  requestId: z.string().min(1),
  shelterId: z.string().min(1),
  category: CategorySchema,
  qtyRequested: z.number().int().min(0).max(500),
  qtyDelivered: z.number().int().min(0),
  qtyReserved: z.number().int().min(0),
  qtyOpen: z.number().int(),
  urgency: UrgencySchema,
  effectiveUrgency: UrgencySchema.optional(),
  surgeLevel: SurgeLevelSchema.optional(),
  status: RequestStatusSchema,
  note: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ShelterRequest = z.infer<typeof ShelterRequestSchema>;

export const NotificationSchema = z.object({
  userId: z.string().min(1),
  sk: z.string().min(1),
  notificationId: z.string().min(1),
  type: NotificationTypeSchema,
  message: z.string().min(1),
  bundleId: z.string().optional(),
  readAt: z.string().optional(),
  createdAt: z.string().optional(),
});
export type Notification = z.infer<typeof NotificationSchema>;

export const ActivitySchema = z.object({
  city: CitySchema.optional(),
  pk: z.literal('ACT'),
  sk: z.string().min(1),
  activityId: z.string().optional(),
  type: z.string().min(1),
  actorId: z.string().min(1),
  actorName: z.string().min(1),
  summary: z.string().min(1),
  entityId: z.string().optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string().optional(),
});
export type Activity = z.infer<typeof ActivitySchema>;

export const DailyLowSchema = z.object({
  date: z.string().date(),
  minC: z.number().finite(),
});
export type DailyLow = z.infer<typeof DailyLowSchema>;

export const WeatherRecordSchema = z.object({
  locationId: z.string().min(1),
  forecastMinC: z.number(),
  forecastDate: z.string(),
  dailyLows: z.array(DailyLowSchema).optional(),
  source: z.string(),
  fetchedAt: z.string(),
  overrideMinC: z.number().optional(),
});
export type WeatherRecord = z.infer<typeof WeatherRecordSchema>;
