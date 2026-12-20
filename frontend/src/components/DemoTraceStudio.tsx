import {
  BUILTIN_DEMO_TRACES,
  DemoTraceFileSchema,
  createTraceExecutionState,
  executeTraceStep,
  type DemoTraceFile,
  type TraceExecutionState,
} from '@blanket-run/shared';
import { useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, browserTraceTransport, getErrorMessage } from '../api';
import { useCity } from '../context/CityContext';
import { useToast } from '../context/ToastContext';
import {
  buildRecordedTraceFile,
  clearRecordedTrace,
  getRecordedSteps,
  isTraceRecording,
  startTraceRecording,
  stopTraceRecording,
  subscribeTraceRecorder,
} from '../lib/demoTrace';

export function DemoTraceStudio() {
  const { city, change: changeCity } = useCity();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [recording, setRecording] = useState(() => isTraceRecording());
  const [recordedSteps, setRecordedSteps] = useState(() => getRecordedSteps());
  const [importedTrace, setImportedTrace] = useState<DemoTraceFile | null>(null);
  const [selectedId, setSelectedId] = useState<string>(BUILTIN_DEMO_TRACES[0]!.id);
  const [resetFirst, setResetFirst] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<'instant' | '1x' | '2x'>('1x');

  const [playing, setPlaying] = useState(false);
  const [busyStep, setBusyStep] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [stepOutcomes, setStepOutcomes] = useState<Record<number, string>>({});
  const [stepError, setStepError] = useState<string | null>(null);
  const [copiedPhoneCmd, setCopiedPhoneCmd] = useState(false);

  const stateRef = useRef<TraceExecutionState>(createTraceExecutionState());
  const hasPreparedSeedRef = useRef(false);
  const playingRef = useRef(false);

  useEffect(() => {
    return subscribeTraceRecorder(() => {
      setRecording(isTraceRecording());
      setRecordedSteps(getRecordedSteps());
    });
  }, []);

  const recordedTrace: DemoTraceFile | null =
    recordedSteps.length > 0
      ? buildRecordedTraceFile(recordedSteps, city, `Recorded Session (${recordedSteps.length} steps)`)
      : null;

  const availableTraces: DemoTraceFile[] = [
    ...BUILTIN_DEMO_TRACES,
    ...(recordedTrace ? [{ ...recordedTrace, id: 'live-recorded-session' }] : []),
    ...(importedTrace ? [importedTrace] : []),
  ];

  const activeTrace =
    availableTraces.find((t) => t.id === selectedId) ?? BUILTIN_DEMO_TRACES[0]!;

  const resetPlaybackCursor = useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    setCursor(0);
    setStepOutcomes({});
    setStepError(null);
    stateRef.current = createTraceExecutionState();
    hasPreparedSeedRef.current = false;
  }, []);

  useEffect(() => {
    resetPlaybackCursor();
  }, [activeTrace.id, resetPlaybackCursor]);

  const runSingleStepAt = useCallback(
    async (index: number): Promise<boolean> => {
      const step = activeTrace.steps[index];
      if (!step) return false;
      setBusyStep(true);
      setStepError(null);
      try {
        if (index === 0 && !hasPreparedSeedRef.current) {
          hasPreparedSeedRef.current = true;
          if (activeTrace.city && activeTrace.city !== city) {
            changeCity(activeTrace.city);
          }
          if (resetFirst && step.op !== 'RESET_DEMO') {
            await api.resetDemo();
            stateRef.current = createTraceExecutionState();
          }
        }
        const res = await executeTraceStep(step, stateRef.current, browserTraceTransport);
        setStepOutcomes((prev) => ({ ...prev, [index]: res.detail }));
        setCursor(index + 1);
        await queryClient.invalidateQueries();
        return true;
      } catch (err) {
        const msg = getErrorMessage(err);
        setStepError(`Step ${index + 1} failed: ${msg}`);
        playingRef.current = false;
        setPlaying(false);
        return false;
      } finally {
        setBusyStep(false);
      }
    },
    [activeTrace, changeCity, city, queryClient, resetFirst],
  );

  const startAutoPlay = useCallback(async () => {
    if (recording) {
      stopTraceRecording();
      showToast('Stopped live recording before starting trace replay.', 'info');
    }

    let idx = cursor >= activeTrace.steps.length ? 0 : cursor;
    if (idx === 0) {
      setStepOutcomes({});
      setStepError(null);
      stateRef.current = createTraceExecutionState();
      hasPreparedSeedRef.current = false;
    }

    playingRef.current = true;
    setPlaying(true);

    while (playingRef.current && idx < activeTrace.steps.length) {
      const step = activeTrace.steps[idx]!;
      const ok = await runSingleStepAt(idx);
      if (!ok) return;
      idx += 1;
      if (playingRef.current && idx < activeTrace.steps.length && speedMultiplier !== 'instant') {
        const waitMs =
          speedMultiplier === '2x'
            ? Math.max(200, Math.round(step.delayMs / 2))
            : Math.max(350, step.delayMs);
        await new Promise((r) => window.setTimeout(r, waitMs));
      }
    }

    if (idx >= activeTrace.steps.length) {
      playingRef.current = false;
      setPlaying(false);
      showToast(`Completed trace "${activeTrace.name}" (${activeTrace.steps.length} steps).`, 'success');
    }
  }, [activeTrace, cursor, recording, runSingleStepAt, showToast, speedMultiplier]);

  const pauseAutoPlay = () => {
    playingRef.current = false;
    setPlaying(false);
  };

  const handleToggleRecording = () => {
    if (recording) {
      const captured = stopTraceRecording();
      if (captured.length > 0) {
        setSelectedId('live-recorded-session');
        showToast(`Recorded ${captured.length} steps! Ready to export or replay.`, 'success');
      } else {
        showToast('Recording stopped (no dispatch mutations performed).', 'info');
      }
    } else {
      pauseAutoPlay();
      startTraceRecording(true);
      showToast(
        'Recording live session — claim, assign, reroute, or confirm receipts across any tab.',
        'info',
      );
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(activeTrace, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeTrace.id}.trace.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${activeTrace.id}.trace.json`, 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        const parsed = DemoTraceFileSchema.parse(raw);
        const imported: DemoTraceFile = {
          ...parsed,
          id: `imported-${parsed.id}`,
          name: `Imported · ${parsed.name}`,
        };
        setImportedTrace(imported);
        setSelectedId(imported.id);
        showToast(`Loaded trace "${parsed.name}" (${parsed.steps.length} steps).`, 'success');
      } catch (err) {
        showToast(`Invalid trace JSON: ${getErrorMessage(err)}`, 'error');
      }
    };
    reader.readAsText(file);
  };

  const isSecure = typeof window !== 'undefined' && window.isSecureContext;
  const hasCameraApi =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  const hasSpeechApi =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  const phoneCmd = 'npm run phone:connect -- --open';

  const copyPhoneCommand = async () => {
    try {
      await navigator.clipboard.writeText(phoneCmd);
      setCopiedPhoneCmd(true);
      window.setTimeout(() => setCopiedPhoneCmd(false), 2000);
    } catch {
      showToast(`Run in terminal: ${phoneCmd}`, 'info');
    }
  };

  return (
    <div className="mt-3 grid gap-4 lg:grid-cols-12 text-left">
      {/* Deterministic Demo Night Trace Recorder & Replayer */}
      <section
        aria-label="Deterministic demo night recorder and replayer"
        className="lg:col-span-8 rounded-2xl bg-ivory-paper text-midnight border border-midnight/15 p-4 sm:p-5 space-y-3.5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base sm:text-lg font-bold text-midnight">
                Demo Night Trace Recorder &amp; Replayer
              </h3>
              {recording && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-cranberry text-ivory px-2.5 py-0.5 text-[11px] font-extrabold animate-pulse">
                  ● Recording ({recordedSteps.length} steps)
                </span>
              )}
            </div>
            <p className="text-xs text-midnight-muted mt-0.5">
              Record live actions into a portable JSON trace or deterministically replay a full cold-night scenario into a fresh seed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleRecording}
              className={`min-h-[38px] rounded-xl px-3 text-xs font-extrabold transition-colors ${
                recording
                  ? 'bg-cranberry hover:bg-cranberry-dark text-ivory'
                  : 'bg-ivory border border-cranberry/40 text-cranberry-dark hover:bg-cranberry-soft'
              }`}
            >
              {recording ? `■ Stop Recording (${recordedSteps.length})` : '● Record Session'}
            </button>
            {recordedSteps.length > 0 && !recording && (
              <button
                type="button"
                onClick={() => {
                  clearRecordedTrace();
                  if (selectedId === 'live-recorded-session') {
                    setSelectedId(BUILTIN_DEMO_TRACES[0]!.id);
                  }
                }}
                className="min-h-[38px] rounded-xl border border-midnight/15 bg-ivory px-2.5 text-xs font-semibold text-midnight-muted hover:bg-frost-light"
              >
                Clear Recorded
              </button>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-12 gap-2.5 items-end">
          <label className="sm:col-span-7 block text-xs font-bold text-midnight">
            Scenario Trace
            <select
              value={activeTrace.id}
              disabled={playing || busyStep}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-1 w-full min-h-[40px] rounded-xl border border-midnight/20 bg-ivory px-3 text-xs sm:text-sm font-bold text-midnight"
            >
              {availableTraces.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.city ? `${t.city} · ` : ''}
                  {t.name} ({t.steps.length} steps)
                </option>
              ))}
            </select>
          </label>

          <label className="sm:col-span-2 block text-xs font-bold text-midnight">
            Pacing
            <select
              value={speedMultiplier}
              disabled={playing}
              onChange={(e) => setSpeedMultiplier(e.target.value as 'instant' | '1x' | '2x')}
              className="mt-1 w-full min-h-[40px] rounded-xl border border-midnight/20 bg-ivory px-2.5 text-xs font-bold text-midnight"
            >
              <option value="1x">1× Live</option>
              <option value="2x">2× Fast</option>
              <option value="instant">Instant</option>
            </select>
          </label>

          <label className="sm:col-span-3 flex items-center gap-2 min-h-[40px] rounded-xl bg-ivory border border-midnight/15 px-3 text-xs font-bold text-midnight cursor-pointer">
            <input
              type="checkbox"
              checked={resetFirst}
              disabled={playing || busyStep || cursor > 0}
              onChange={(e) => setResetFirst(e.target.checked)}
              className="rounded"
            />
            <span>Fresh seed first</span>
          </label>
        </div>

        <p className="text-xs text-midnight-muted leading-relaxed">{activeTrace.description}</p>

        {/* Playback & JSON Import/Export Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {playing ? (
            <button
              type="button"
              onClick={pauseAutoPlay}
              className="min-h-[40px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 text-midnight px-4 text-xs font-extrabold"
            >
              Ⅱ Pause Replay
            </button>
          ) : (
            <button
              type="button"
              disabled={busyStep}
              onClick={() => void startAutoPlay()}
              className="min-h-[40px] rounded-xl bg-pine hover:bg-pine-dark text-ivory px-4 text-xs font-extrabold disabled:opacity-50"
            >
              {cursor > 0 && cursor < activeTrace.steps.length
                ? `▶ Resume (${cursor}/${activeTrace.steps.length})`
                : cursor >= activeTrace.steps.length
                  ? '↻ Replay Again'
                  : '▶ Replay Demo Night'}
            </button>
          )}

          <button
            type="button"
            disabled={playing || busyStep || cursor >= activeTrace.steps.length}
            onClick={() => void runSingleStepAt(cursor)}
            className="min-h-[40px] rounded-xl border border-midnight/20 bg-ivory hover:bg-frost-light text-midnight px-3 text-xs font-bold disabled:opacity-45"
          >
            ⏭ Step ({Math.min(cursor + 1, activeTrace.steps.length)}/{activeTrace.steps.length})
          </button>

          {cursor > 0 && !playing && (
            <button
              type="button"
              disabled={busyStep}
              onClick={resetPlaybackCursor}
              className="min-h-[40px] rounded-xl border border-midnight/15 bg-ivory hover:bg-frost-light text-midnight-muted px-3 text-xs font-semibold"
            >
              ↺ Reset Cursor
            </button>
          )}

          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[40px] rounded-xl border border-midnight/20 bg-ivory hover:bg-frost-light text-midnight px-3 text-xs font-bold ml-auto"
          >
            ⬇ Export JSON
          </button>

          <label className="min-h-[40px] inline-flex items-center rounded-xl border border-midnight/20 bg-ivory hover:bg-frost-light text-midnight px-3 text-xs font-bold cursor-pointer">
            <span>⬆ Import JSON</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleImportJson}
              className="sr-only"
            />
          </label>
        </div>

        {stepError && (
          <p role="alert" className="rounded-xl bg-cranberry-soft border border-cranberry/35 px-3 py-2 text-xs font-semibold text-cranberry-dark">
            {stepError}
          </p>
        )}

        {/* Step-by-step deterministic execution log */}
        <ol
          aria-label="Trace steps"
          className="max-h-52 overflow-y-auto rounded-xl bg-ivory border border-midnight/10 divide-y divide-midnight/10 text-xs"
        >
          {activeTrace.steps.map((step, idx) => {
            const done = idx < cursor;
            const current = idx === cursor && (playing || busyStep);
            const outcome = stepOutcomes[idx];
            return (
              <li
                key={`${idx}-${step.op}-${step.actor}`}
                className={`px-3 py-2 flex items-start justify-between gap-2 ${
                  current
                    ? 'bg-amber-gold-soft/75 font-bold'
                    : done
                      ? 'bg-pine-soft/35'
                      : ''
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                      done
                        ? 'bg-pine text-ivory'
                        : current
                          ? 'bg-amber-gold text-midnight'
                          : 'bg-frost-light text-midnight-muted border border-frost-deep'
                    }`}
                  >
                    {done ? '✓' : idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-midnight leading-snug">
                      <span className="rounded bg-frost-light border border-frost-deep px-1.5 py-0.5 text-[10px] font-extrabold uppercase mr-1.5">
                        {step.actor}
                      </span>
                      {step.label}
                    </p>
                    {outcome && (
                      <p className="text-[11px] text-pine-dark font-semibold mt-0.5">{outcome}</p>
                    )}
                  </div>
                </div>
                <span className="shrink-0 text-[10px] font-bold text-midnight-muted uppercase">
                  {step.op.replaceAll('_', ' ')}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Android Phone Tunnel (adb reverse) Bench Helper */}
      <section
        aria-label="Android phone adb reverse tunnel bench"
        className="lg:col-span-4 rounded-2xl bg-ivory-paper text-midnight border border-midnight/15 p-4 sm:p-5 space-y-3 shadow-sm flex flex-col justify-between"
      >
        <div className="space-y-2.5">
          <h3 className="font-display text-base sm:text-lg font-bold text-midnight">
            Phone Bench (adb reverse)
          </h3>
          <p className="text-xs text-midnight-muted leading-relaxed">
            Tunnel ports <strong>5173</strong> and <strong>3001</strong> over USB or Wi-Fi Wireless Debugging so Android Chrome treats your laptop dev server as a secure <code>localhost</code> origin.
          </p>

          <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-bold">
            <span
              className={`rounded-full px-2.5 py-0.5 border ${
                isSecure
                  ? 'bg-pine-soft text-pine-dark border-pine/25'
                  : 'bg-amber-gold-soft text-midnight border-amber-gold/50'
              }`}
            >
              {isSecure ? '✓ Secure Origin' : '! Non-secure Origin'}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 border ${
                hasCameraApi
                  ? 'bg-pine-soft text-pine-dark border-pine/25'
                  : 'bg-frost-light text-midnight-muted border-frost-deep'
              }`}
            >
              {hasCameraApi ? '✓ Camera API' : 'Camera gated'}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 border ${
                hasSpeechApi
                  ? 'bg-pine-soft text-pine-dark border-pine/25'
                  : 'bg-frost-light text-midnight-muted border-frost-deep'
              }`}
            >
              {hasSpeechApi ? '✓ Web Speech STT' : 'Fallback phrase bar'}
            </span>
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-midnight/10">
          <p className="text-[11px] font-bold text-midnight-muted uppercase tracking-wider">
            Connect Android Chrome
          </p>
          <div className="flex items-center gap-1.5">
            <code className="flex-1 rounded-xl bg-ivory border border-midnight/15 px-2.5 py-2 text-[11px] font-mono text-midnight overflow-x-auto whitespace-nowrap">
              {phoneCmd}
            </code>
            <button
              type="button"
              onClick={() => void copyPhoneCommand()}
              className="min-h-[36px] shrink-0 rounded-xl bg-midnight hover:bg-midnight-soft text-ivory px-3 text-xs font-bold"
            >
              {copiedPhoneCmd ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <p className="text-[11px] text-midnight-muted">
            CLI trace fallback: <code>npm run trace:replay</code>
          </p>
        </div>
      </section>
    </div>
  );
}
