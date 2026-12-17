import { describe, expect, it } from 'vitest';
import {
  CATEGORIES,
  CreateBundleBodySchema,
  CreateRequestBodySchema,
  PatchRequestBodySchema,
  ROLES,
  formatCategoryQty,
} from '../src/index.js';

describe('@blanket-run/shared schemas', () => {
  it('validates roles and categories', () => {
    expect(ROLES).toEqual(['VOLUNTEER', 'COLLECTION_ADMIN', 'SHELTER_COORD', 'ADMIN']);
    expect(CATEGORIES).toContain('BLANKET');
    expect(formatCategoryQty('BLANKET', 12)).toBe('12 blankets');
    expect(formatCategoryQty('JACKET', 1)).toBe('1 jacket');
  });

  it('enforces bundle and request body constraints', () => {
    expect(
      CreateBundleBodySchema.safeParse({
        collectionPointId: 'cp-1',
        category: 'BLANKET',
        qty: 12,
      }).success,
    ).toBe(true);

    expect(
      CreateBundleBodySchema.safeParse({
        collectionPointId: 'cp-1',
        category: 'BLANKET',
        qty: 205,
      }).success,
    ).toBe(false);

    expect(
      CreateRequestBodySchema.safeParse({
        shelterId: 'sh-1',
        category: 'JACKET',
        qtyRequested: 30,
        urgency: 'HIGH',
      }).success,
    ).toBe(true);

    expect(PatchRequestBodySchema.safeParse({}).success).toBe(false);
    expect(PatchRequestBodySchema.safeParse({ qtyRequested: 15 }).success).toBe(true);
  });
});
