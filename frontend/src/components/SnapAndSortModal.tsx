import {
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
  type IntakeSuggestion,
} from '@blanket-run/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { api, getErrorMessage } from '../api';
import { useToast } from '../context/ToastContext';

interface EditableRow {
  id: number;
  category: Category;
  qty: number;
  confidence?: number;
}

// 1x1 valid PNG data URL for instant demo preview & testing
const SAMPLE_DEMO_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

let rowCounter = 1;

export function SnapAndSortButton({ collectionPointId }: { collectionPointId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold px-3.5 shadow-sm"
      >
        <span aria-hidden="true">📷</span> Add by photo
      </button>
      {open && (
        <SnapAndSortModal
          collectionPointId={collectionPointId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function SnapAndSortModal({
  collectionPointId,
  onClose,
}: {
  collectionPointId: string;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [rows, setRows] = useState<EditableRow[]>([]);

  const analyzeMutation = useMutation({
    mutationFn: (imageBase64: string) => api.analyzeIntake({ imageBase64 }),
    onSuccess: (res) => {
      setNotes(res.notes);
      setRows(
        res.suggestions.map((s: IntakeSuggestion) => ({
          id: rowCounter++,
          category: s.category,
          qty: s.qty,
          confidence: s.confidence,
        })),
      );
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  const createAllMutation = useMutation({
    mutationFn: async () => {
      const validRows = rows.filter((r) => r.qty >= 1 && r.qty <= 200);
      for (const row of validRows) {
        await api.createBundle({
          collectionPointId,
          category: row.category,
          qty: row.qty,
          note: 'Logged via Snap & Sort photo intake',
        });
      }
      return validRows.length;
    },
    onSuccess: (count) => {
      showToast(`Created ${count} donation bundles from photo intake!`, 'success');
      void queryClient.invalidateQueries({ queryKey: ['bundles'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      onClose();
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      showToast('Please select a JPEG or PNG photo.', 'error');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      showToast('Photo must be 4 MB or smaller.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setPreviewUrl(dataUrl);
      analyzeMutation.mutate(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSamplePhoto = () => {
    setPreviewUrl(SAMPLE_DEMO_PNG);
    analyzeMutation.mutate(SAMPLE_DEMO_PNG);
  };

  const updateRow = (id: number, patch: Partial<EditableRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: number) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const addBlankRow = () => {
    setRows((prev) => [
      ...prev,
      { id: rowCounter++, category: 'BLANKET', qty: 10 },
    ]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="snap-sort-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="snap-sort-title" className="text-lg font-bold text-slate-900">
              📷 Snap &amp; Sort Donation Intake
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Upload a photo of a donation pile to pre-fill bundle suggestions. Nothing is saved
              until you confirm.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <label className="min-h-[44px] inline-flex items-center rounded-xl bg-sky-700 hover:bg-sky-800 px-4 text-xs sm:text-sm font-bold text-white cursor-pointer">
              Upload JPEG / PNG (max 4 MB)
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              disabled={analyzeMutation.isPending}
              onClick={handleSamplePhoto}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-3.5 text-xs sm:text-sm font-semibold text-slate-700"
            >
              Use sample donation photo
            </button>
          </div>

          {previewUrl && (
            <div className="pt-2 flex justify-center">
              {previewUrl === SAMPLE_DEMO_PNG ? (
                <div className="rounded-xl bg-sky-100 border border-sky-200 px-4 py-3 text-xs font-medium text-sky-900">
                  📦 Sample winter donation pile photo loaded
                </div>
              ) : (
                <img
                  src={previewUrl}
                  alt="Donation pile preview"
                  className="max-h-44 rounded-xl border border-slate-200 object-contain"
                />
              )}
            </div>
          )}
        </div>

        {analyzeMutation.isPending && (
          <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 text-center text-sm font-medium text-sky-900 animate-pulse">
            Analyzing donation pile categories and item counts…
          </div>
        )}

        {notes && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950">
            <strong>AI Classifier Note:</strong> {notes}
          </div>
        )}

        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Review &amp; Edit Suggested Bundles ({rows.length})
              </h3>
              <button
                type="button"
                onClick={addBlankRow}
                className="text-xs font-semibold text-sky-700 hover:underline"
              >
                + Add row
              </button>
            </div>

            <div className="space-y-2">
              {rows.map((row) => (
                <div
                  key={row.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2"
                >
                  <select
                    value={row.category}
                    onChange={(e) =>
                      updateRow(row.id, { category: e.target.value as Category })
                    }
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={row.qty}
                    onChange={(e) => updateRow(row.id, { qty: Number(e.target.value) })}
                    className="w-24 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />

                  {row.confidence !== undefined && (
                    <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-800">
                      {Math.round(row.confidence * 100)}%
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-700 text-xs font-bold"
                    aria-label="Remove row"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createAllMutation.isPending || rows.length === 0}
                onClick={() => createAllMutation.mutate()}
                className="min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 px-5 text-sm font-bold text-white"
              >
                {createAllMutation.isPending
                  ? 'Creating bundles…'
                  : `Confirm & Create ${rows.length} ${rows.length === 1 ? 'Bundle' : 'Bundles'}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
