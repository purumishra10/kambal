import { CityQuerySchema } from './cities.js';
import { z } from 'zod';
import { DailyLowSchema, StockCountSchema } from './entities.js';
import {
  BundleStatusSchema,
  CategorySchema,
  ErrorCodeSchema,
  LocationTypeSchema,
  RequestStatusSchema,
  SurgeLevelSchema,
  UrgencySchema,
} from './enums.js';

// ---- Request queries & bodies ----

export const LocationsQuerySchema = CityQuerySchema.extend({
  type: LocationTypeSchema.optional(),
});
export type LocationsQuery = z.infer<typeof LocationsQuerySchema>;

export const ReportStockBodySchema = StockCountSchema.extend({
  category: CategorySchema,
  previousReport: z.string().datetime().nullable(),
}).strict();
export type ReportStockBody = z.infer<typeof ReportStockBodySchema>;

export const BundlesQuerySchema = CityQuerySchema.extend({
  status: BundleStatusSchema.optional(),
  collectionPointId: z.string().min(1).optional(),
  targetShelterId: z.string().min(1).optional(),
  mine: z.enum(['true', 'false']).optional(),
});
export type BundlesQuery = z.infer<typeof BundlesQuerySchema>;

export const CreateBundleBodySchema = z.object({
  collectionPointId: z.string().min(1),
  category: CategorySchema,
  qty: z.number().int().min(1).max(200),
  note: z.string().trim().max(500).optional(),
});
export type CreateBundleBody = z.infer<typeof CreateBundleBodySchema>;

export const AssignBundleBodySchema = z.object({
  requestId: z.string().min(1),
});
export type AssignBundleBody = z.infer<typeof AssignBundleBodySchema>;

export const ConfirmReceiptBodySchema = z.object({
  code: z.string().min(1).max(300).optional(),
  receivedQty: z.number().int().min(0).max(200),
});
export type ConfirmReceiptBody = z.infer<typeof ConfirmReceiptBodySchema>;

export const RequestsQuerySchema = CityQuerySchema.extend({
  shelterId: z.string().min(1).optional(),
  status: RequestStatusSchema.optional(),
});
export type RequestsQuery = z.infer<typeof RequestsQuerySchema>;

export const CreateRequestBodySchema = z.object({
  shelterId: z.string().min(1),
  category: CategorySchema,
  qtyRequested: z.number().int().min(1).max(500),
  urgency: UrgencySchema,
  note: z.string().trim().max(500).optional(),
});
export type CreateRequestBody = z.infer<typeof CreateRequestBodySchema>;

export const PatchRequestBodySchema = z
  .object({
    qtyRequested: z.number().int().min(0).max(500).optional(),
    urgency: UrgencySchema.optional(),
    status: z.literal('CANCELLED').optional(),
    note: z.string().trim().max(500).optional(),
  })
  .refine(
    (val) =>
      val.qtyRequested !== undefined ||
      val.urgency !== undefined ||
      val.status !== undefined ||
      val.note !== undefined,
    { message: 'At least one field must be provided' },
  );
export type PatchRequestBody = z.infer<typeof PatchRequestBodySchema>;

export const ActivityQuerySchema = CityQuerySchema.extend({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type ActivityQuery = z.infer<typeof ActivityQuerySchema>;

export const SurgeOverrideBodySchema = z.object({
  locationId: z.string().min(1),
  minC: z.number().min(-50).max(50).nullable(),
});
export type SurgeOverrideBody = z.infer<typeof SurgeOverrideBodySchema>;

export const IntakeAnalyzeBodySchema = z
  .object({
    imageBase64: z.string().min(1).optional(),
    s3Key: z.string().min(1).optional(),
  })
  .refine((val) => Boolean(val.imageBase64 || val.s3Key), {
    message: 'Either imageBase64 or s3Key is required',
  });
export type IntakeAnalyzeBody = z.infer<typeof IntakeAnalyzeBodySchema>;

export const IntakeUploadUrlBodySchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png']),
  fileSizeBytes: z.number().int().min(1).max(4 * 1024 * 1024).optional(),
});
export type IntakeUploadUrlBody = z.infer<typeof IntakeUploadUrlBodySchema>;

export const IntakeUploadUrlResponseSchema = z.object({
  uploadUrl: z.string().url(),
  s3Key: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
});
export type IntakeUploadUrlResponse = z.infer<typeof IntakeUploadUrlResponseSchema>;

// ---- Responses ----

export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  service: z.string(),
  time: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const CategoryStockSchema = z.object({
  bundleCount: z.number().int().min(0),
  qty: z.number().int().min(0),
});
export type CategoryStock = z.infer<typeof CategoryStockSchema>;

export const InventorySummaryItemSchema = z.object({
  collectionPointId: z.string().min(1),
  locationName: z.string(),
  area: z.string().optional(),
  totalAvailableBundles: z.number().int().min(0),
  totalAvailableQty: z.number().int().min(0),
  byCategory: z.record(CategorySchema, CategoryStockSchema),
});
export type InventorySummaryItem = z.infer<typeof InventorySummaryItemSchema>;

export const BundleMatchSchema = z.object({
  requestId: z.string().min(1),
  shelterId: z.string().min(1),
  shelterName: z.string(),
  shelterArea: z.string().optional(),
  category: CategorySchema,
  qtyOpen: z.number().int(),
  urgency: UrgencySchema,
  effectiveUrgency: UrgencySchema,
  surgeLevel: SurgeLevelSchema.optional(),
  distanceKm: z.number(),
  score: z.number(),
  requestUpdatedAt: z.string().optional(),
  weatherFetchedAt: z.string().optional(),
  stockReportedAt: z.string().optional(),
  holdStale: z.boolean().optional(),
  holdReasons: z.array(z.string()).optional(),
});
export type BundleMatch = z.infer<typeof BundleMatchSchema>;

export const InvariantViolationSchema = z.object({
  invariant: z.enum(['I1', 'I2', 'I3', 'I4']),
  entityId: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type InvariantViolation = z.infer<typeof InvariantViolationSchema>;

export const InvariantReportSchema = z.object({
  ok: z.boolean(),
  checkedAt: z.string(),
  counts: z.object({
    bundles: z.number().int().min(0),
    requests: z.number().int().min(0),
  }),
  violations: z.array(InvariantViolationSchema),
});
export type InvariantReport = z.infer<typeof InvariantReportSchema>;

export const SweepResponseSchema = z.object({
  sweptCount: z.number().int().min(0),
  releasedBundleIds: z.array(z.string()),
});
export type SweepResponse = z.infer<typeof SweepResponseSchema>;

export const ResetDemoResponseSchema = z.object({
  ok: z.boolean(),
  message: z.string(),
});
export type ResetDemoResponse = z.infer<typeof ResetDemoResponseSchema>;

export const SurgeInfoSchema = z.object({
  dailyLows: z.array(DailyLowSchema.extend({
    level: SurgeLevelSchema,
    source: z.string(),
  })).optional(),
  locationId: z.string().min(1),
  name: z.string(),
  forecastMinC: z.number(),
  overrideMinC: z.number().optional(),
  level: SurgeLevelSchema,
  source: z.string(),
  fetchedAt: z.string(),
});
export type SurgeInfo = z.infer<typeof SurgeInfoSchema>;

export const IntakeSuggestionSchema = z.object({
  category: CategorySchema,
  qty: z.number().int().min(1).max(200),
  confidence: z.number().min(0).max(1),
});
export type IntakeSuggestion = z.infer<typeof IntakeSuggestionSchema>;

export const IntakeAnalysisResultSchema = z.object({
  suggestions: z.array(IntakeSuggestionSchema),
  notes: z.string(),
});
export type IntakeAnalysisResult = z.infer<typeof IntakeAnalysisResultSchema>;

export const ImpactDeliveryItemSchema = z.object({
  bundleId: z.string(),
  category: CategorySchema,
  qty: z.number().int(),
  receivedQty: z.number().int().optional(),
  shelterId: z.string().optional(),
  shelterName: z.string().optional(),
  volunteerName: z.string().optional(),
  deliveredAt: z.string(),
});
export type ImpactDeliveryItem = z.infer<typeof ImpactDeliveryItemSchema>;

export const ImpactSummarySchema = z.object({
  itemsDeliveredByCategory: z.record(CategorySchema, z.number().int().min(0)),
  totalItemsDelivered: z.number().int().min(0),
  bundlesDelivered: z.number().int().min(0),
  sheltersServed: z.number().int().min(0),
  activeVolunteers: z.number().int().min(0),
  confirmedRatio: z.number().min(0).max(1),
  recentDeliveries: z.array(ImpactDeliveryItemSchema),
});
export type ImpactSummary = z.infer<typeof ImpactSummarySchema>;
