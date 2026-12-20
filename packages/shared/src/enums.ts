import { z } from 'zod';

export const ROLES = ['VOLUNTEER', 'COLLECTION_ADMIN', 'SHELTER_COORD', 'ADMIN'] as const;
export const RoleSchema = z.enum(ROLES);
export type Role = z.infer<typeof RoleSchema>;

export const CATEGORIES = ['BLANKET', 'JACKET', 'SWEATER', 'SOCKS', 'WOOLLEN_CAP'] as const;
export const CategorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof CategorySchema>;

export const CATEGORY_LABELS: Record<Category, string> = {
  BLANKET: 'Blankets',
  JACKET: 'Jackets',
  SWEATER: 'Sweaters',
  SOCKS: 'Socks',
  WOOLLEN_CAP: 'Woollen Caps',
};

export const CATEGORY_SINGULAR_LABELS: Record<Category, string> = {
  BLANKET: 'blanket',
  JACKET: 'jacket',
  SWEATER: 'sweater',
  SOCKS: 'pair of socks',
  WOOLLEN_CAP: 'woollen cap',
};

export function formatCategoryQty(category: Category, qty: number): string {
  if (qty === 1) {
    return `1 ${CATEGORY_SINGULAR_LABELS[category]}`;
  }
  return `${qty} ${CATEGORY_LABELS[category].toLowerCase()}`;
}

export const URGENCIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
export const UrgencySchema = z.enum(URGENCIES);
export type Urgency = z.infer<typeof UrgencySchema>;

export const URGENCY_WEIGHTS: Record<Urgency, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

export const BUNDLE_STATUSES = [
  'AVAILABLE',
  'CLAIMED',
  'IN_TRANSIT',
  'DELIVERED',
  'CANCELLED',
] as const;
export const BundleStatusSchema = z.enum(BUNDLE_STATUSES);
export type BundleStatus = z.infer<typeof BundleStatusSchema>;

export const REQUEST_STATUSES = ['OPEN', 'FULFILLED', 'CANCELLED'] as const;
export const RequestStatusSchema = z.enum(REQUEST_STATUSES);
export type RequestStatus = z.infer<typeof RequestStatusSchema>;

export const LOCATION_TYPES = ['COLLECTION_POINT', 'SHELTER'] as const;
export const LocationTypeSchema = z.enum(LOCATION_TYPES);
export type LocationType = z.infer<typeof LocationTypeSchema>;

export const NOTIFICATION_TYPES = [
  'BUNDLE_REROUTE_NEEDED',
  'CLAIM_EXPIRED',
  'DISPATCH_INVITE',
  'DELIVERY_RECEIVED',
  'COLD_NIGHT_ALERT',
] as const;
export const NotificationTypeSchema = z.enum(NOTIFICATION_TYPES);
export type NotificationType = z.infer<typeof NotificationTypeSchema>;

export const SURGE_LEVELS = ['NONE', 'WATCH', 'COLD_NIGHT'] as const;
export const SurgeLevelSchema = z.enum(SURGE_LEVELS);
export type SurgeLevel = z.infer<typeof SurgeLevelSchema>;

export const ERROR_CODES = [
  'VALIDATION',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'ALREADY_CLAIMED',
  'NEED_ALREADY_COVERED',
  'NEEDS_DESTINATION',
  'INVALID_STATE',
  'INTERNAL_ERROR',
] as const;
export const ErrorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;
