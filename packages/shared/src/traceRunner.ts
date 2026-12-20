import type { Bundle, Location, ShelterRequest } from './entities.js';
import type { BundleStatus, RequestStatus } from './enums.js';
import type { BundleSelector, DemoTraceStep, RequestSelector } from './trace.js';

export interface TraceExecutionState {
  bundleAliases: Map<string, string>;
  requestAliases: Map<string, string>;
}

export function createTraceExecutionState(): TraceExecutionState {
  return {
    bundleAliases: new Map<string, string>(),
    requestAliases: new Map<string, string>(),
  };
}

export interface TraceTransport {
  call<T = unknown>(opts: {
    actor: string;
    method: 'GET' | 'POST' | 'PATCH';
    path: string;
    query?: Record<string, string | undefined>;
    body?: unknown;
  }): Promise<T>;
}

export async function resolveTraceBundleId(
  selector: BundleSelector,
  state: TraceExecutionState,
  transport: TraceTransport,
  actor: string,
): Promise<string> {
  if (selector.alias && state.bundleAliases.has(selector.alias)) {
    return state.bundleAliases.get(selector.alias)!;
  }

  if (selector.bundleId) {
    try {
      const direct = await transport.call<Bundle>({
        actor,
        method: 'GET',
        path: `/bundles/${encodeURIComponent(selector.bundleId)}`,
      });
      if (direct?.bundleId) {
        if (selector.alias) state.bundleAliases.set(selector.alias, direct.bundleId);
        return direct.bundleId;
      }
    } catch {
      // If seed was reset, original ULID no longer exists; fall back to semantic selector
    }
  }

  const query: Record<string, string | undefined> = {
    status: (selector.status ?? 'AVAILABLE') as BundleStatus,
    collectionPointId: selector.collectionPointId,
  };
  const candidates = await transport.call<Bundle[]>({
    actor,
    method: 'GET',
    path: '/bundles',
    query,
  });

  const filtered = candidates.filter((b) => {
    if (selector.collectionPointId && b.collectionPointId !== selector.collectionPointId) {
      return false;
    }
    if (selector.category && b.category !== selector.category) {
      return false;
    }
    if (selector.status && b.status !== selector.status) {
      return false;
    }
    if (selector.minQty !== undefined && b.qty < selector.minQty) {
      return false;
    }
    return true;
  });

  const picked = filtered[0];
  if (!picked) {
    throw new Error(
      `Trace could not find matching bundle (${JSON.stringify(selector)})`,
    );
  }
  if (selector.alias) {
    state.bundleAliases.set(selector.alias, picked.bundleId);
  }
  return picked.bundleId;
}

export async function resolveTraceRequestId(
  selector: RequestSelector,
  state: TraceExecutionState,
  transport: TraceTransport,
  actor: string,
): Promise<string> {
  if (selector.alias && state.requestAliases.has(selector.alias)) {
    return state.requestAliases.get(selector.alias)!;
  }

  const candidates = await transport.call<ShelterRequest[]>({
    actor,
    method: 'GET',
    path: '/requests',
    query: {
      shelterId: selector.shelterId,
      status: (selector.status ?? 'OPEN') as RequestStatus,
    },
  });

  if (selector.requestId) {
    const exact = candidates.find((r) => r.requestId === selector.requestId);
    if (exact) {
      if (selector.alias) state.requestAliases.set(selector.alias, exact.requestId);
      return exact.requestId;
    }
  }

  const filtered = candidates.filter((r) => {
    if (selector.shelterId && r.shelterId !== selector.shelterId) return false;
    if (selector.category && r.category !== selector.category) return false;
    if (selector.status && r.status !== selector.status) return false;
    return true;
  });

  const picked = filtered[0];
  if (!picked) {
    throw new Error(
      `Trace could not find matching shelter request (${JSON.stringify(selector)})`,
    );
  }
  if (selector.alias) {
    state.requestAliases.set(selector.alias, picked.requestId);
  }
  return picked.requestId;
}

export interface TraceStepResult {
  step: DemoTraceStep;
  entityId?: string;
  detail: string;
}

export async function executeTraceStep(
  step: DemoTraceStep,
  state: TraceExecutionState,
  transport: TraceTransport,
): Promise<TraceStepResult> {
  switch (step.op) {
    case 'RESET_DEMO': {
      const res = await transport.call<{ message: string }>({
        actor: step.actor,
        method: 'POST',
        path: '/admin/reset-demo',
      });
      state.bundleAliases.clear();
      state.requestAliases.clear();
      return { step, detail: res.message };
    }

    case 'SURGE_OVERRIDE': {
      await transport.call({
        actor: step.actor,
        method: 'POST',
        path: '/admin/surge/override',
        body: { locationId: step.locationId, minC: step.minC },
      });
      return {
        step,
        entityId: step.locationId,
        detail:
          step.minC === null
            ? `Cleared temperature override at ${step.locationId}`
            : `Set ${step.minC}°C override at ${step.locationId}`,
      };
    }

    case 'CREATE_BUNDLE': {
      const created = await transport.call<Bundle>({
        actor: step.actor,
        method: 'POST',
        path: '/bundles',
        body: {
          collectionPointId: step.collectionPointId,
          category: step.category,
          qty: step.qty,
          ...(step.note ? { note: step.note } : {}),
        },
      });
      if (step.saveAs) {
        state.bundleAliases.set(step.saveAs, created.bundleId);
      }
      return {
        step,
        entityId: created.bundleId,
        detail: `Created bundle ${created.bundleId.slice(-6)} (${created.qty} ${created.category})`,
      };
    }

    case 'CREATE_REQUEST': {
      const created = await transport.call<ShelterRequest>({
        actor: step.actor,
        method: 'POST',
        path: '/requests',
        body: {
          shelterId: step.shelterId,
          category: step.category,
          qtyRequested: step.qtyRequested,
          urgency: step.urgency,
          ...(step.note ? { note: step.note } : {}),
        },
      });
      if (step.saveAs) {
        state.requestAliases.set(step.saveAs, created.requestId);
      }
      return {
        step,
        entityId: created.requestId,
        detail: `Posted request ${created.requestId.slice(-6)} (${created.qtyRequested} ${created.category})`,
      };
    }

    case 'CLAIM_BUNDLE': {
      const bundleId = await resolveTraceBundleId(step.bundle, state, transport, step.actor);
      const claimed = await transport.call<Bundle>({
        actor: step.actor,
        method: 'POST',
        path: `/bundles/${encodeURIComponent(bundleId)}/claim`,
      });
      if (step.saveAs) {
        state.bundleAliases.set(step.saveAs, claimed.bundleId);
      }
      if (step.bundle.alias) {
        state.bundleAliases.set(step.bundle.alias, claimed.bundleId);
      }
      return {
        step,
        entityId: claimed.bundleId,
        detail: `${step.actor} claimed bundle ${claimed.bundleId.slice(-6)}`,
      };
    }

    case 'ASSIGN_BUNDLE': {
      const bundleId = await resolveTraceBundleId(step.bundle, state, transport, step.actor);
      const requestId = await resolveTraceRequestId(step.request, state, transport, step.actor);
      const assigned = await transport.call<Bundle>({
        actor: step.actor,
        method: 'POST',
        path: `/bundles/${encodeURIComponent(bundleId)}/assign`,
        body: { requestId },
      });
      return {
        step,
        entityId: assigned.bundleId,
        detail: `Assigned bundle ${assigned.bundleId.slice(-6)} → ${assigned.targetShelterId}`,
      };
    }

    case 'PICKUP_BUNDLE': {
      const bundleId = await resolveTraceBundleId(step.bundle, state, transport, step.actor);
      const picked = await transport.call<Bundle>({
        actor: step.actor,
        method: 'POST',
        path: `/bundles/${encodeURIComponent(bundleId)}/pickup`,
      });
      return {
        step,
        entityId: picked.bundleId,
        detail: `Marked bundle ${picked.bundleId.slice(-6)} IN_TRANSIT`,
      };
    }

    case 'PATCH_REQUEST': {
      const requestId = await resolveTraceRequestId(step.request, state, transport, step.actor);
      const updated = await transport.call<ShelterRequest>({
        actor: step.actor,
        method: 'PATCH',
        path: `/requests/${encodeURIComponent(requestId)}`,
        body: {
          ...(step.qtyRequested !== undefined ? { qtyRequested: step.qtyRequested } : {}),
          ...(step.urgency !== undefined ? { urgency: step.urgency } : {}),
          ...(step.status !== undefined ? { status: step.status } : {}),
          ...(step.note !== undefined ? { note: step.note } : {}),
        },
      });
      return {
        step,
        entityId: updated.requestId,
        detail: `Updated request ${updated.requestId.slice(-6)} (${updated.status})`,
      };
    }

    case 'DELIVER_BUNDLE': {
      const bundleId = await resolveTraceBundleId(step.bundle, state, transport, step.actor);
      const delivered = await transport.call<Bundle>({
        actor: step.actor,
        method: 'POST',
        path: `/bundles/${encodeURIComponent(bundleId)}/deliver`,
      });
      return {
        step,
        entityId: delivered.bundleId,
        detail: `Delivered bundle ${delivered.bundleId.slice(-6)} to ${delivered.targetShelterId}`,
      };
    }

    case 'RELEASE_BUNDLE': {
      const bundleId = await resolveTraceBundleId(step.bundle, state, transport, step.actor);
      const released = await transport.call<Bundle>({
        actor: step.actor,
        method: 'POST',
        path: `/bundles/${encodeURIComponent(bundleId)}/release`,
      });
      return {
        step,
        entityId: released.bundleId,
        detail: `Released bundle ${released.bundleId.slice(-6)} back to pickup board`,
      };
    }

    case 'CONFIRM_RECEIPT': {
      const bundleId = await resolveTraceBundleId(step.bundle, state, transport, step.actor);
      const confirmed = await transport.call<Bundle>({
        actor: step.actor,
        method: 'POST',
        path: `/bundles/${encodeURIComponent(bundleId)}/confirm-receipt`,
        body: { receivedQty: step.receivedQty },
      });
      return {
        step,
        entityId: confirmed.bundleId,
        detail: `Confirmed ${confirmed.receivedQty} of ${confirmed.qty} received`,
      };
    }

    case 'REPORT_STOCK': {
      const current = await transport.call<Location>({
        actor: step.actor,
        method: 'GET',
        path: `/locations/${encodeURIComponent(step.shelterId)}`,
      });
      const prev = current.stockReports?.[step.category]?.reportedAt ?? null;
      await transport.call<Location>({
        actor: step.actor,
        method: 'POST',
        path: `/locations/${encodeURIComponent(step.shelterId)}/stock`,
        body: {
          category: step.category,
          onHand: step.onHand,
          issuedLast7Days: step.issuedLast7Days,
          previousReport: prev,
        },
      });
      return {
        step,
        entityId: step.shelterId,
        detail: `Reported stock at ${step.shelterId}: ${step.onHand} on hand, ${step.issuedLast7Days} issued/7d`,
      };
    }

    case 'RUN_SWEEP': {
      const res = await transport.call<{ sweptCount: number }>({
        actor: step.actor,
        method: 'POST',
        path: '/admin/sweep',
      });
      return {
        step,
        detail: `Sweep released ${res.sweptCount} expired claim(s)`,
      };
    }
  }
}
