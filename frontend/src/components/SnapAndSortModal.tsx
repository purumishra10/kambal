import { useSheetFocus } from './useSheetFocus';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
  type IntakeSuggestion,
} from '@blanket-run/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  CameraSvg,
  CategoryIllustration,
  DonationBoxIllustration,
} from './illustrations/WinterIcons';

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
        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-amber-gold hover:bg-amber-gold/90 text-midnight text-xs sm:text-sm font-extrabold px-4 shadow-sm transition-colors"
      >
        <CameraSvg className="w-4 h-4" />
        <span>Snap &amp; Sort Intake</span>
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

function dataUrlToBlob(dataUrl: string): { blob: Blob; contentType: 'image/jpeg' | 'image/png' } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png));base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const rawMime = match[1]!.toLowerCase();
  const contentType: 'image/jpeg' | 'image/png' = rawMime.includes('png') ? 'image/png' : 'image/jpeg';
  const binary = atob(match[2]!);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: contentType }), contentType };
}

function SnapAndSortModal({
  collectionPointId,
  onClose,
}: {
  collectionPointId: string;
  onClose: () => void;
}) {
  const { authMode } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const canUseLiveCamera =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Live camera requires a secure localhost origin. On Android, connect with "npm run phone:connect" (adb reverse).',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera access unavailable: ${err.message}`
          : 'Could not open rear camera.',
      );
    }
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCamera();
    setPreviewUrl(dataUrl);
    analyzeMutation.mutate(dataUrl);
  };

  const sheet = useSheetFocus();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      stopCamera();
    };
  }, [onClose, stopCamera]);

  const analyzeMutation = useMutation({
    mutationFn: async (imageBase64: string) => {
      if (authMode === 'cognito') {
        const parsed = dataUrlToBlob(imageBase64);
        if (parsed) {
          try {
            const presigned = await api.getIntakeUploadUrl({ contentType: parsed.contentType });
            const putRes = await fetch(presigned.uploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': parsed.contentType },
              body: parsed.blob,
            });
            if (!putRes.ok) {
              throw new Error(`S3 photo upload failed (${putRes.status})`);
            }
            return await api.analyzeIntake({ s3Key: presigned.s3Key });
          } catch (uploadErr) {
            // Fall back to direct base64 payload if INTAKE_BUCKET is not configured
            if (
              uploadErr instanceof Error &&
              uploadErr.message.includes('INTAKE_BUCKET is not configured')
            ) {
              return api.analyzeIntake({ imageBase64 });
            }
            throw uploadErr;
          }
        }
      }
      return api.analyzeIntake({ imageBase64 });
    },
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
    setRows((prev) => [...prev, { id: rowCounter++, category: 'BLANKET', qty: 10 }]);
  };

  return (
    <div
      ref={sheet} tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="snap-sort-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-50 bg-midnight/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="animate-sheet-up w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-ivory-paper border border-midnight/15 shadow-storybook-hover p-5 sm:p-6 space-y-4">
        <div className="w-12 h-1.5 rounded-full bg-midnight/15 mx-auto sm:hidden" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 shrink-0 rounded-2xl bg-amber-gold-soft border border-amber-gold/50 flex items-center justify-center text-midnight">
              <CameraSvg className="w-5 h-5" />
            </div>
            <div>
              <h2 id="snap-sort-title" className="font-display text-xl font-bold text-midnight">
                Snap &amp; Sort Donation Intake
              </h2>
              <p className="text-xs sm:text-sm text-midnight-muted mt-0.5">
                Upload a photo of a donation pile to pre-fill editable bundle suggestions. Nothing
                is saved until you confirm.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-midnight/15 bg-ivory text-midnight hover:bg-frost-light flex items-center justify-center shrink-0"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="rounded-2xl border-2 border-dashed border-midnight/20 bg-ivory p-5 text-center space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-midnight hover:bg-midnight-soft px-4 text-xs sm:text-sm font-bold text-ivory cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-amber-gold">
              <CameraSvg className="w-4 h-4 text-amber-gold" />
              <span>Upload / Snap Photo</span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {canUseLiveCamera && !cameraActive && (
              <button
                type="button"
                disabled={analyzeMutation.isPending}
                onClick={() => void startCamera()}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-pine hover:bg-pine-dark px-4 text-xs sm:text-sm font-bold text-ivory transition-colors"
              >
                <CameraSvg className="w-4 h-4" />
                <span>Live Rear Camera</span>
              </button>
            )}
            <button
              type="button"
              disabled={analyzeMutation.isPending}
              onClick={handleSamplePhoto}
              className="min-h-[44px] rounded-xl border border-midnight/20 bg-ivory-paper hover:bg-frost-light px-4 text-xs sm:text-sm font-semibold text-midnight transition-colors"
            >
              Try sample donation pile
            </button>
          </div>

          {cameraError && (
            <p role="alert" className="text-xs text-cranberry-dark font-medium">
              {cameraError}
            </p>
          )}

          {cameraActive && (
            <div className="space-y-2.5 pt-2">
              <video
                ref={videoRef}
                playsInline
                muted
                className="mx-auto max-h-56 rounded-2xl border border-midnight/20 bg-midnight object-cover"
              />
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={captureCameraFrame}
                  className="min-h-[40px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 text-midnight px-4 text-xs font-extrabold"
                >
                  Capture Frame
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="min-h-[40px] rounded-xl border border-midnight/20 bg-ivory-paper text-midnight px-3 text-xs font-semibold"
                >
                  Cancel Camera
                </button>
              </div>
            </div>
          )}

          {previewUrl && (
            <div className="pt-2 flex justify-center">
              {previewUrl === SAMPLE_DEMO_PNG ? (
                <div className="rounded-2xl bg-frost-light border border-frost-deep px-4 py-3 text-xs font-semibold text-midnight flex items-center gap-2.5">
                  <DonationBoxIllustration className="w-8 h-8" />
                  <span>Sample winter donation pile image loaded for classification</span>
                </div>
              ) : (
                <img
                  src={previewUrl}
                  alt="Donation pile preview"
                  className="max-h-48 rounded-2xl border border-midnight/15 object-contain shadow-sm"
                />
              )}
            </div>
          )}
        </div>

        {analyzeMutation.isPending && (
          <div className="rounded-2xl bg-frost-light border border-frost-deep p-4 text-center text-sm font-semibold text-midnight animate-pulse">
            Sorting donation pile categories and estimating quantities…
          </div>
        )}

        {notes && (
          <div className="rounded-2xl bg-amber-gold-soft border border-amber-gold/50 px-4 py-3 text-xs text-midnight">
            <strong>Intake Classifier Note:</strong> {notes}
          </div>
        )}

        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-midnight">
                Review &amp; Edit Suggested Bundles ({rows.length})
              </h3>
              <button
                type="button"
                onClick={addBlankRow}
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-pine hover:bg-pine-soft"
              >
                + Add row
              </button>
            </div>

            <div className="space-y-2.5">
              {rows.map((row, index) => (
                <div
                  key={row.id}
                  className="rounded-2xl border border-midnight/12 bg-ivory p-3 flex flex-wrap sm:flex-nowrap items-center gap-2.5"
                >
                  <CategoryIllustration category={row.category} className="w-8 h-8 shrink-0" />
                  <select
                    aria-label={`Category for bundle ${index + 1}`}
                    value={row.category}
                    onChange={(e) =>
                      updateRow(row.id, { category: e.target.value as Category })
                    }
                    className="flex-1 min-h-[44px] rounded-xl border border-midnight/20 bg-ivory-paper px-3 text-sm font-medium text-midnight"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>

                  <input
                    aria-label={`Quantity for bundle ${index + 1}`}
                    type="number"
                    min={1}
                    max={200}
                    value={row.qty}
                    onChange={(e) => updateRow(row.id, { qty: Number(e.target.value) })}
                    className="w-24 min-h-[44px] rounded-xl border border-midnight/20 bg-ivory-paper px-3 text-sm font-bold text-midnight"
                  />

                  {row.confidence !== undefined && (
                    <span className="rounded-lg bg-pine-soft border border-pine/25 px-2.5 py-1 text-[11px] font-bold text-pine-dark">
                      {Math.round(row.confidence * 100)}%
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-midnight/15 bg-ivory-paper hover:bg-cranberry-soft text-midnight-muted hover:text-cranberry-dark text-xs font-bold transition-colors"
                    aria-label={`Remove bundle ${index + 1}`}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-midnight/20 bg-ivory px-4 text-sm font-semibold text-midnight hover:bg-frost-light"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createAllMutation.isPending || rows.length === 0}
                onClick={() => createAllMutation.mutate()}
                className="min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark disabled:bg-midnight/25 px-5 text-sm font-bold text-ivory shadow-sm transition-colors"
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
