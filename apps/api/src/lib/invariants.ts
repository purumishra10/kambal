import type { InvariantReport, InvariantViolation } from '@blanket-run/shared';
import { scanAllBundles, scanAllRequests } from './repos.js';

export async function verifyInvariants(): Promise<InvariantReport> {
  const [bundles, requests] = await Promise.all([scanAllBundles(), scanAllRequests()]);
  const violations: InvariantViolation[] = [];

  // I1 & I4 checks on bundles
  for (const b of bundles) {
    if ((b.status === 'AVAILABLE' || b.status === 'CANCELLED') && b.claimedBy) {
      violations.push({
        invariant: 'I1',
        entityId: b.bundleId,
        message: `Bundle in status ${b.status} still has claimedBy=${b.claimedBy}`,
        details: { status: b.status, claimedBy: b.claimedBy },
      });
    }

    if (b.requestId !== undefined) {
      const validStatuses = ['CLAIMED', 'IN_TRANSIT', 'DELIVERED'];
      if (!validStatuses.includes(b.status)) {
        violations.push({
          invariant: 'I4',
          entityId: b.bundleId,
          message: `Bundle in status ${b.status} must not have requestId=${b.requestId}`,
          details: { status: b.status, requestId: b.requestId },
        });
      }
    }
  }

  // Group active reserved quantities per requestId for I3
  const reservedSumByRequest = new Map<string, number>();
  for (const b of bundles) {
    if (b.requestId && (b.status === 'CLAIMED' || b.status === 'IN_TRANSIT')) {
      reservedSumByRequest.set(
        b.requestId,
        (reservedSumByRequest.get(b.requestId) ?? 0) + b.qty,
      );
    }
  }

  // I2 & I3 checks on requests
  for (const r of requests) {
    const expectedOpen = r.qtyRequested - r.qtyDelivered - r.qtyReserved;
    if (r.qtyOpen !== expectedOpen) {
      violations.push({
        invariant: 'I2',
        entityId: r.requestId,
        message: `Request qtyOpen (${r.qtyOpen}) != qtyRequested (${r.qtyRequested}) - qtyDelivered (${r.qtyDelivered}) - qtyReserved (${r.qtyReserved}) [expected ${expectedOpen}]`,
        details: {
          qtyOpen: r.qtyOpen,
          qtyRequested: r.qtyRequested,
          qtyDelivered: r.qtyDelivered,
          qtyReserved: r.qtyReserved,
          expectedOpen,
        },
      });
    }

    const actualReserved = reservedSumByRequest.get(r.requestId) ?? 0;
    if (r.qtyReserved !== actualReserved) {
      violations.push({
        invariant: 'I3',
        entityId: r.requestId,
        message: `Request qtyReserved (${r.qtyReserved}) != sum of CLAIMED/IN_TRANSIT bundles (${actualReserved})`,
        details: {
          qtyReserved: r.qtyReserved,
          actualReserved,
        },
      });
    }
  }

  return {
    ok: violations.length === 0,
    checkedAt: new Date().toISOString(),
    counts: {
      bundles: bundles.length,
      requests: requests.length,
    },
    violations,
  };
}
