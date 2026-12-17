import type { SweepResponse } from '@blanket-run/shared';
import { sweepExpiredClaims } from '../lib/operations.js';

export async function handler(): Promise<SweepResponse> {
  return sweepExpiredClaims({ userId: 'eventbridge-sweeper', name: 'Scheduled Sweeper' });
}
