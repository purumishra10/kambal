import {
  DemoTraceFileSchema,
  DemoTraceStepSchema,
  formatCategoryQty,
  type Bundle,
  type City,
  type DemoTraceFile,
  type DemoTraceStep,
  type ShelterRequest,
} from '@blanket-run/shared';

const RECORDING_ACTIVE_KEY = 'kambal_trace_recording';
const RECORDED_STEPS_KEY = 'kambal_trace_recorded_steps';
const LAST_STEP_AT_KEY = 'kambal_trace_last_step_ms';

type TraceListener = () => void;
const listeners = new Set<TraceListener>();

function notifyListeners() {
  for (const fn of listeners) fn();
}

export function subscribeTraceRecorder(fn: TraceListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isTraceRecording(): boolean {
  if (typeof window === 'undefined') return false;
  return window.sessionStorage.getItem(RECORDING_ACTIVE_KEY) === '1';
}

export function getRecordedSteps(): DemoTraceStep[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(RECORDED_STEPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => DemoTraceStepSchema.safeParse(item))
      .filter((r) => r.success)
      .map((r) => r.data);
  } catch {
    return [];
  }
}

function saveRecordedSteps(steps: DemoTraceStep[]): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(RECORDED_STEPS_KEY, JSON.stringify(steps));
  notifyListeners();
}

export function startTraceRecording(clearExisting = true): void {
  if (typeof window === 'undefined') return;
  if (clearExisting) {
    window.sessionStorage.setItem(RECORDED_STEPS_KEY, '[]');
  }
  window.sessionStorage.setItem(LAST_STEP_AT_KEY, String(Date.now()));
  window.sessionStorage.setItem(RECORDING_ACTIVE_KEY, '1');
  notifyListeners();
}

export function stopTraceRecording(): DemoTraceStep[] {
  if (typeof window === 'undefined') return [];
  window.sessionStorage.removeItem(RECORDING_ACTIVE_KEY);
  window.sessionStorage.removeItem(LAST_STEP_AT_KEY);
  notifyListeners();
  return getRecordedSteps();
}

export function clearRecordedTrace(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(RECORDED_STEPS_KEY, '[]');
  window.sessionStorage.removeItem(LAST_STEP_AT_KEY);
  notifyListeners();
}

function nextDelayMs(): number {
  if (typeof window === 'undefined') return 750;
  const now = Date.now();
  const prev = Number(window.sessionStorage.getItem(LAST_STEP_AT_KEY) || now);
  window.sessionStorage.setItem(LAST_STEP_AT_KEY, String(now));
  const raw = now - prev;
  // Clamp live human pauses into smooth demo replay pacing (400ms - 2500ms)
  return Math.max(400, Math.min(2500, Number.isFinite(raw) && raw > 0 ? raw : 750));
}

export interface RecordedApiMutation {
  actor: string;
  method: string;
  path: string;
  body?: unknown;
  response?: unknown;
}

export function captureMutationIntoTrace(evt: RecordedApiMutation): void {
  if (!isTraceRecording()) return;

  const delayMs = nextDelayMs();
  const { actor, method, path, body, response } = evt;
  let step: DemoTraceStep | null = null;

  if (method === 'POST' && path === '/admin/reset-demo') {
    step = {
      op: 'RESET_DEMO',
      actor,
      label: `${actor} reset demo seed`,
      delayMs,
    };
  } else if (method === 'POST' && path === '/admin/sweep') {
    step = {
      op: 'RUN_SWEEP',
      actor,
      label: `${actor} ran expired claim sweep`,
      delayMs,
    };
  } else if (method === 'POST' && path === '/admin/surge/override') {
    const b = body as { locationId?: string; minC?: number | null } | undefined;
    if (b?.locationId !== undefined) {
      step = {
        op: 'SURGE_OVERRIDE',
        actor,
        label:
          b.minC === null || b.minC === undefined
            ? `${actor} cleared weather override at ${b.locationId}`
            : `${actor} triggered ${b.minC}°C override at ${b.locationId}`,
        delayMs,
        locationId: b.locationId,
        minC: b.minC ?? null,
      };
    }
  } else if (method === 'POST' && path === '/bundles') {
    const created = response as Bundle | undefined;
    if (created?.bundleId) {
      const alias = `bundle-${created.bundleId.slice(-6)}`;
      step = {
        op: 'CREATE_BUNDLE',
        actor,
        label: `${actor} logged ${formatCategoryQty(created.category, created.qty)} at ${created.collectionPointId}`,
        delayMs,
        saveAs: alias,
        collectionPointId: created.collectionPointId,
        category: created.category,
        qty: created.qty,
        ...(created.note ? { note: created.note } : {}),
      };
    }
  } else if (method === 'POST' && /^\/bundles\/[^/]+\/claim$/.test(path)) {
    const updated = response as Bundle | undefined;
    if (updated?.bundleId) {
      const alias = `bundle-${updated.bundleId.slice(-6)}`;
      step = {
        op: 'CLAIM_BUNDLE',
        actor,
        label: `${actor} claimed ${formatCategoryQty(updated.category, updated.qty)} from ${updated.collectionPointId}`,
        delayMs,
        saveAs: alias,
        bundle: {
          alias,
          bundleId: updated.bundleId,
          collectionPointId: updated.collectionPointId,
          category: updated.category,
          status: 'AVAILABLE',
        },
      };
    }
  } else if (method === 'POST' && /^\/bundles\/[^/]+\/assign$/.test(path)) {
    const updated = response as Bundle | undefined;
    const reqBody = body as { requestId?: string } | undefined;
    if (updated?.bundleId && reqBody?.requestId) {
      const alias = `bundle-${updated.bundleId.slice(-6)}`;
      step = {
        op: 'ASSIGN_BUNDLE',
        actor,
        label: `${actor} assigned ${formatCategoryQty(updated.category, updated.qty)} → ${updated.targetShelterId ?? 'shelter'}`,
        delayMs,
        bundle: {
          alias,
          bundleId: updated.bundleId,
          collectionPointId: updated.collectionPointId,
          category: updated.category,
        },
        request: {
          requestId: reqBody.requestId,
          shelterId: updated.targetShelterId,
          category: updated.category,
          status: 'OPEN',
        },
      };
    }
  } else if (method === 'POST' && /^\/bundles\/[^/]+\/pickup$/.test(path)) {
    const updated = response as Bundle | undefined;
    if (updated?.bundleId) {
      const alias = `bundle-${updated.bundleId.slice(-6)}`;
      step = {
        op: 'PICKUP_BUNDLE',
        actor,
        label: `${actor} marked ${formatCategoryQty(updated.category, updated.qty)} picked up`,
        delayMs,
        bundle: {
          alias,
          bundleId: updated.bundleId,
          collectionPointId: updated.collectionPointId,
          category: updated.category,
        },
      };
    }
  } else if (method === 'POST' && /^\/bundles\/[^/]+\/deliver$/.test(path)) {
    const updated = response as Bundle | undefined;
    if (updated?.bundleId) {
      const alias = `bundle-${updated.bundleId.slice(-6)}`;
      step = {
        op: 'DELIVER_BUNDLE',
        actor,
        label: `${actor} delivered ${formatCategoryQty(updated.category, updated.qty)} to ${updated.targetShelterId ?? 'shelter'}`,
        delayMs,
        bundle: {
          alias,
          bundleId: updated.bundleId,
          collectionPointId: updated.collectionPointId,
          category: updated.category,
        },
      };
    }
  } else if (method === 'POST' && /^\/bundles\/[^/]+\/release$/.test(path)) {
    const updated = response as Bundle | undefined;
    if (updated?.bundleId) {
      const alias = `bundle-${updated.bundleId.slice(-6)}`;
      step = {
        op: 'RELEASE_BUNDLE',
        actor,
        label: `${actor} released ${formatCategoryQty(updated.category, updated.qty)}`,
        delayMs,
        bundle: {
          alias,
          bundleId: updated.bundleId,
          collectionPointId: updated.collectionPointId,
          category: updated.category,
        },
      };
    }
  } else if (method === 'POST' && /^\/bundles\/[^/]+\/confirm-receipt$/.test(path)) {
    const updated = response as Bundle | undefined;
    const reqBody = body as { receivedQty?: number } | undefined;
    if (updated?.bundleId && reqBody?.receivedQty !== undefined) {
      const alias = `bundle-${updated.bundleId.slice(-6)}`;
      step = {
        op: 'CONFIRM_RECEIPT',
        actor,
        label: `${actor} confirmed ${reqBody.receivedQty} of ${updated.qty} received`,
        delayMs,
        bundle: {
          alias,
          bundleId: updated.bundleId,
          collectionPointId: updated.collectionPointId,
          category: updated.category,
          status: 'DELIVERED',
        },
        receivedQty: reqBody.receivedQty,
      };
    }
  } else if (method === 'POST' && path === '/requests') {
    const created = response as ShelterRequest | undefined;
    if (created?.requestId) {
      const alias = `req-${created.requestId.slice(-6)}`;
      step = {
        op: 'CREATE_REQUEST',
        actor,
        label: `${actor} posted need for ${formatCategoryQty(created.category, created.qtyRequested)} at ${created.shelterId}`,
        delayMs,
        saveAs: alias,
        shelterId: created.shelterId,
        category: created.category,
        qtyRequested: created.qtyRequested,
        urgency: created.urgency,
        ...(created.note ? { note: created.note } : {}),
      };
    }
  } else if (method === 'PATCH' && /^\/requests\/[^/]+$/.test(path)) {
    const updated = response as ShelterRequest | undefined;
    const patch = body as {
      qtyRequested?: number;
      urgency?: 'LOW' | 'MEDIUM' | 'HIGH';
      status?: 'CANCELLED';
      note?: string;
    } | undefined;
    if (updated?.requestId && patch) {
      step = {
        op: 'PATCH_REQUEST',
        actor,
        label:
          patch.status === 'CANCELLED'
            ? `${actor} cancelled ${updated.category.toLowerCase()} request at ${updated.shelterId}`
            : `${actor} updated ${updated.category.toLowerCase()} request at ${updated.shelterId}`,
        delayMs,
        request: {
          requestId: updated.requestId,
          shelterId: updated.shelterId,
          category: updated.category,
          status: 'OPEN',
        },
        ...(patch.qtyRequested !== undefined ? { qtyRequested: patch.qtyRequested } : {}),
        ...(patch.urgency !== undefined ? { urgency: patch.urgency } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.note !== undefined ? { note: patch.note } : {}),
      };
    }
  } else if (method === 'POST' && /^\/locations\/[^/]+\/stock$/.test(path)) {
    const shelterId = decodeURIComponent(path.split('/')[2] || '');
    const stockBody = body as {
      category?: Bundle['category'];
      onHand?: number;
      issuedLast7Days?: number;
    } | undefined;
    if (shelterId && stockBody?.category && stockBody.onHand !== undefined && stockBody.issuedLast7Days !== undefined) {
      step = {
        op: 'REPORT_STOCK',
        actor,
        label: `${actor} reported ${stockBody.onHand} ${stockBody.category.toLowerCase()} on hand at ${shelterId}`,
        delayMs,
        shelterId,
        category: stockBody.category,
        onHand: stockBody.onHand,
        issuedLast7Days: stockBody.issuedLast7Days,
      };
    }
  }

  if (step) {
    const existing = getRecordedSteps();
    saveRecordedSteps([...existing, step]);
  }
}

export function buildRecordedTraceFile(
  steps: DemoTraceStep[],
  city: City = 'Delhi',
  name = `Recorded ${city} Demo Night`,
): DemoTraceFile {
  return DemoTraceFileSchema.parse({
    version: 1,
    id: `recorded-${Date.now()}`,
    name,
    city,
    description: `Recorded live Kambal dispatch trace (${steps.length} steps).`,
    recordedAt: new Date().toISOString(),
    resetBeforeReplay: true,
    steps,
  });
}
