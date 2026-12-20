import { AnswerSchema, PassSchema, type Approval } from '@blanket-run/shared';
import {
  ActivitySchema,
  ApiErrorBodySchema,
  BundleMatchSchema,
  BundleSchema,
  HealthResponseSchema,
  ImpactSummarySchema,
  IntakeAnalysisResultSchema,
  IntakeUploadUrlResponseSchema,
  InvariantReportSchema,
  InventorySummaryItemSchema,
  LocationSchema,
  NotificationSchema,
  ResetDemoResponseSchema,
  ShelterRequestSchema,
  SurgeInfoSchema,
  SweepResponseSchema,
  UserSchema,
  type Activity,
  type Bundle,
  type City,
  type BundleMatch,
  type BundleStatus,
  type ConfirmReceiptBody,
  type CreateBundleBody,
  type CreateRequestBody,
  type ErrorCode,
  type HealthResponse,
  type ImpactSummary,
  type IntakeAnalysisResult,
  type IntakeAnalyzeBody,
  type IntakeUploadUrlBody,
  type IntakeUploadUrlResponse,
  type InvariantReport,
  type InventorySummaryItem,
  type Location,
  type LocationType,
  type Notification,
  type PatchRequestBody,
  type RequestStatus,
  type ResetDemoResponse,
  type ReportStockBody,
  type ShelterRequest,
  type SurgeInfo,
  type SurgeOverrideBody,
  type SweepResponse,
  type TraceTransport,
  type User,
} from '@blanket-run/shared';
import { z } from 'zod';
import { captureMutationIntoTrace } from './lib/demoTrace';

export const DEV_USER_STORAGE_KEY = 'blanketrun_dev_user';

function resolveDefaultApiUrl(): string {
  if (import.meta.env.VITE_API_URL) {
    return String(import.meta.env.VITE_API_URL).replace(/\/$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:3001`;
  }
  return 'http://localhost:3001';
}

const API_BASE_URL = resolveDefaultApiUrl();
const AUTH_MODE = import.meta.env.VITE_AUTH_MODE === 'cognito' ? 'cognito' : 'dev';

let activeDevUserId: string =
  (typeof window !== 'undefined' &&
    (window.sessionStorage.getItem(DEV_USER_STORAGE_KEY) ||
      window.localStorage.getItem(DEV_USER_STORAGE_KEY))) ||
  'priya';

let bearerTokenGetter: (() => Promise<string | null>) | null = null;

export function setActiveDevUser(userId: string): void {
  activeDevUserId = userId;
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(DEV_USER_STORAGE_KEY, userId);
    window.localStorage.setItem(DEV_USER_STORAGE_KEY, userId);
  }
}

export function getActiveDevUser(): string {
  return activeDevUserId;
}

export function setBearerTokenGetter(fn: () => Promise<string | null>): void {
  bearerTokenGetter = fn;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  opts: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined>;
    schema?: z.ZodType<T, z.ZodTypeDef, any>;
    actorOverride?: string;
    skipTraceRecord?: boolean;
  } = {},
): Promise<T> {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query)) {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const actor = opts.actorOverride ?? activeDevUserId;
  if (AUTH_MODE === 'dev') {
    headers['x-dev-user'] = actor;
  } else if (bearerTokenGetter) {
    const token = await bearerTokenGetter();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const method = opts.method ?? 'GET';
  const res = await fetch(url.toString(), {
    method,
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });

  const text = await res.text();
  const json = text ? (JSON.parse(text) as unknown) : null;

  if (!res.ok) {
    const parsedErr = ApiErrorBodySchema.safeParse(json);
    if (parsedErr.success) {
      throw new ApiClientError(
        res.status,
        parsedErr.data.error.code,
        parsedErr.data.error.message,
        parsedErr.data.error.details,
      );
    }
    throw new ApiClientError(
      res.status,
      'INTERNAL_ERROR',
      `Request failed (${res.status})`,
    );
  }

  const parsedResult = opts.schema ? opts.schema.parse(json) : (json as T);

  if (!opts.skipTraceRecord && method !== 'GET') {
    captureMutationIntoTrace({
      actor,
      method,
      path,
      body: opts.body,
      response: parsedResult,
    });
  }

  return parsedResult;
}

export const browserTraceTransport: TraceTransport = {
  call<T = unknown>(opts: {
    actor: string;
    method: 'GET' | 'POST' | 'PATCH';
    path: string;
    query?: Record<string, string | undefined>;
    body?: unknown;
  }): Promise<T> {
    return request<T>(opts.path, {
      method: opts.method,
      query: opts.query,
      body: opts.body,
      actorOverride: opts.actor,
      skipTraceRecord: true,
    });
  },
};

export const api = {
  ask: (city:City,question:string) => request('/saathi',{method:'POST',body:{city,question},schema:AnswerSchema}),
  settings: () => request('/dispatch/settings',{schema:z.object({threshold:z.number()})}),
  approve: (body:Approval) => request('/dispatch/approve',{method:'POST',body,schema:z.object({summary:z.string(),invited:z.boolean()})}),
  pass: (id:string,stage:'pickup'|'receipt')=>request('/bundles/'+encodeURIComponent(id)+'/pass',{method:'POST',body:{stage},schema:PassSchema}),
  getHealth: (): Promise<HealthResponse> =>
    request('/health', { schema: HealthResponseSchema }),

  getMe: (): Promise<User> => request('/me', { schema: UserSchema }),

  getLocations: (city?: City, type?: LocationType): Promise<Location[]> =>
    request('/locations', {
      query: { type, city },
      schema: z.array(LocationSchema),
    }),

  getLocation: (id: string): Promise<Location> =>
    request(`/locations/${encodeURIComponent(id)}`, { schema: LocationSchema }),

  reportStock: (id: string, body: ReportStockBody): Promise<Location> =>
    request(`/locations/${encodeURIComponent(id)}/stock`, { method: 'POST', body, schema: LocationSchema }),

  getInventorySummary: (city: City): Promise<InventorySummaryItem[]> =>
    request('/inventory-summary', { query: { city }, schema: z.array(InventorySummaryItemSchema) }),

  getBundles: (params?: {
    status?: BundleStatus;
    collectionPointId?: string;
    targetShelterId?: string;
    mine?: boolean;
  }, city?: City): Promise<Bundle[]> =>
    request('/bundles', {
      query: {
        city,
        status: params?.status,
        collectionPointId: params?.collectionPointId,
        targetShelterId: params?.targetShelterId,
        mine: params?.mine ? 'true' : undefined,
      },
      schema: z.array(BundleSchema),
    }),

  getBundle: (id: string): Promise<Bundle> =>
    request(`/bundles/${encodeURIComponent(id)}`, { schema: BundleSchema }),

  createBundle: (body: CreateBundleBody): Promise<Bundle> =>
    request('/bundles', { method: 'POST', body, schema: BundleSchema }),

  cancelBundle: (id: string): Promise<Bundle> =>
    request(`/bundles/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      schema: BundleSchema,
    }),

  claimBundle: (id: string): Promise<Bundle> =>
    request(`/bundles/${encodeURIComponent(id)}/claim`, {
      method: 'POST',
      schema: BundleSchema,
    }),

  releaseBundle: (id: string): Promise<Bundle> =>
    request(`/bundles/${encodeURIComponent(id)}/release`, {
      method: 'POST',
      schema: BundleSchema,
    }),

  assignBundle: (id: string, requestId: string): Promise<Bundle> =>
    request(`/bundles/${encodeURIComponent(id)}/assign`, {
      method: 'POST',
      body: { requestId },
      schema: BundleSchema,
    }),

  pickupBundle: (id: string, code?:string): Promise<Bundle> =>
    request(`/bundles/${encodeURIComponent(id)}/pickup`, {
      method: 'POST', body:{code},
      schema: BundleSchema,
    }),

  deliverBundle: (id: string): Promise<Bundle> =>
    request(`/bundles/${encodeURIComponent(id)}/deliver`, {
      method: 'POST',
      schema: BundleSchema,
    }),

  confirmBundleReceipt: (id: string, body: ConfirmReceiptBody): Promise<Bundle> =>
    request(`/bundles/${encodeURIComponent(id)}/confirm-receipt`, {
      method: 'POST',
      body,
      schema: BundleSchema,
    }),

  getBundleMatches: (id: string): Promise<BundleMatch[]> =>
    request(`/bundles/${encodeURIComponent(id)}/matches`, {
      schema: z.array(BundleMatchSchema),
    }),

  getRequests: (params?: {
    shelterId?: string;
    status?: RequestStatus;
  }, city?: City): Promise<ShelterRequest[]> =>
    request('/requests', {
      query: { ...params, city },
      schema: z.array(ShelterRequestSchema),
    }),

  createRequest: (body: CreateRequestBody): Promise<ShelterRequest> =>
    request('/requests', { method: 'POST', body, schema: ShelterRequestSchema }),

  patchRequest: (id: string, body: PatchRequestBody): Promise<ShelterRequest> =>
    request(`/requests/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
      schema: ShelterRequestSchema,
    }),

  getNotifications: (): Promise<Notification[]> =>
    request('/notifications', { schema: z.array(NotificationSchema) }),

  markNotificationRead: (id: string): Promise<Notification> =>
    request(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
      schema: NotificationSchema,
    }),

  getActivity: (limit = 20, city?: City): Promise<Activity[]> =>
    request('/activity', { query: { limit, city }, schema: z.array(ActivitySchema) }),

  getSurge: (city: City): Promise<SurgeInfo[]> =>
    request('/surge', { query: { city }, schema: z.array(SurgeInfoSchema) }),

  overrideSurge: (body: SurgeOverrideBody): Promise<SurgeInfo> =>
    request('/admin/surge/override', {
      method: 'POST',
      body,
      schema: SurgeInfoSchema,
    }),

  analyzeIntake: (body: IntakeAnalyzeBody): Promise<IntakeAnalysisResult> =>
    request('/intake/analyze', {
      method: 'POST',
      body,
      schema: IntakeAnalysisResultSchema,
    }),

  getIntakeUploadUrl: (body: IntakeUploadUrlBody): Promise<IntakeUploadUrlResponse> =>
    request('/intake/upload-url', {
      method: 'POST',
      body,
      schema: IntakeUploadUrlResponseSchema,
    }),

  getImpact: (city: City): Promise<ImpactSummary> =>
    request('/impact', { query: { city }, schema: ImpactSummarySchema }),

  runSweep: (): Promise<SweepResponse> =>
    request('/admin/sweep', { method: 'POST', schema: SweepResponseSchema }),

  getInvariants: (): Promise<InvariantReport> =>
    request('/admin/invariants', { schema: InvariantReportSchema }),

  resetDemo: (): Promise<ResetDemoResponse> =>
    request('/admin/reset-demo', { method: 'POST', schema: ResetDemoResponseSchema }),
};

export function getErrorMessage(err: unknown): string {
  if (err instanceof ApiClientError) {
    return err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'Something went wrong. Please try again.';
}
