import React, { useState } from 'react';
import type { useVoiceDispatch } from '../hooks/useVoiceDispatch';

export interface QuickVoiceAction {
  label: string;
  phrase: string;
  highlight?: boolean;
  disabled?: boolean;
}

export function VoiceDispatchPanel({
  voice,
  quickActions,
  compact = false,
}: {
  voice: ReturnType<typeof useVoiceDispatch>;
  quickActions: QuickVoiceAction[];
  compact?: boolean;
}) {
  const [manualInput, setManualInput] = useState('');
  const [showSimulator, setShowSimulator] = useState(!voice.sttSupported);

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    void voice.executeTranscript(manualInput, voice.ttsEnabled);
    setManualInput('');
  }

  return (
    <section
      aria-label="Hands-free volunteer voice mode"
      className={`rounded-3xl bg-ivory-paper border shadow-storybook transition-all ${
        voice.listening
          ? 'border-pine ring-2 ring-pine/25'
          : 'border-midnight/12'
      } ${compact ? 'p-4 space-y-3' : 'p-4 sm:p-5 space-y-3.5'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              voice.listening
                ? 'bg-pine text-ivory animate-pulse'
                : voice.ttsEnabled
                  ? 'bg-amber-gold-soft text-midnight border border-amber-gold/60'
                  : 'bg-frost-light text-midnight border border-frost-deep'
            }`}
            aria-hidden="true"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="2" width="6" height="11" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8" />
            </svg>
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-display text-base font-bold text-midnight">
                Hands-Free Voice Copilot
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                  voice.listening
                    ? 'bg-pine text-ivory'
                    : voice.ttsEnabled
                      ? 'bg-amber-gold text-midnight'
                      : 'bg-frost-light text-midnight-muted border border-frost-deep'
                }`}
              >
                {voice.listening ? 'Mic Live' : voice.ttsEnabled ? 'Voice Alerts On' : 'Standby'}
              </span>
            </div>
            <p className="text-xs text-midnight-muted">
              Say <strong>“next stop”</strong>, <strong>“status”</strong>, <strong>“mark picked up”</strong>, <strong>“reroute”</strong>, or <strong>“mark delivered”</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {voice.sttSupported && (
            <button
              type="button"
              aria-pressed={voice.listening}
              onClick={() => (voice.listening ? voice.stopListening() : voice.startListening())}
              className={`min-h-[40px] rounded-xl px-3.5 text-xs font-bold transition-all flex items-center gap-1.5 ${
                voice.listening
                  ? 'bg-cranberry hover:bg-cranberry-dark text-ivory shadow-sm'
                  : 'bg-pine hover:bg-pine-dark text-ivory shadow-sm'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  voice.listening ? 'bg-amber-gold animate-ping' : 'bg-ivory'
                }`}
                aria-hidden="true"
              />
              {voice.listening ? 'Stop Mic' : 'Start Hands-Free Mic'}
            </button>
          )}

          <button
            type="button"
            aria-pressed={voice.ttsEnabled}
            disabled={!voice.ttsSupported}
            onClick={() => voice.toggleTts()}
            className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold transition-colors ${
              voice.ttsEnabled
                ? 'bg-amber-gold-soft border-amber-gold text-midnight'
                : 'bg-ivory border-midnight/20 text-midnight hover:bg-frost-light'
            }`}
          >
            {voice.ttsEnabled ? '🔊 Spoken Alerts On' : '🔈 Spoken Alerts Off'}
          </button>

          <button
            type="button"
            aria-expanded={showSimulator}
            onClick={() => setShowSimulator((s) => !s)}
            className="min-h-[40px] rounded-xl border border-midnight/15 bg-ivory hover:bg-frost-light px-2.5 text-xs font-semibold text-midnight-muted"
          >
            {showSimulator ? 'Hide phrase bar' : 'Type command'}
          </button>
        </div>
      </div>

      {voice.micError && (
        <p role="alert" className="rounded-xl bg-amber-gold-soft/80 border border-amber-gold/60 px-3 py-2 text-xs text-midnight font-medium">
          {voice.micError}
        </p>
      )}

      {/* Quick one-tap voice commands (also work hands-on or when mic is noisy) */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick voice commands">
        {quickActions.map((qa) => (
          <button
            key={qa.phrase}
            type="button"
            disabled={qa.disabled}
            onClick={() => void voice.executeTranscript(qa.phrase, true)}
            className={`min-h-[34px] rounded-xl px-3 text-xs font-bold border transition-colors disabled:opacity-45 ${
              qa.highlight
                ? 'bg-cranberry text-ivory border-cranberry-dark hover:bg-cranberry-dark'
                : 'bg-ivory hover:bg-frost-light text-midnight border-midnight/15'
            }`}
          >
            “{qa.label}”
          </button>
        ))}
      </div>

      {showSimulator && (
        <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
          <label htmlFor="voice-phrase-input" className="sr-only">
            Simulate spoken voice command
          </label>
          <input
            id="voice-phrase-input"
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder='Try typing a spoken phrase, e.g. "where am I going" or "mark picked up"'
            className="flex-1 min-h-[40px] rounded-xl border border-midnight/20 bg-ivory px-3 text-xs text-midnight"
          />
          <button
            type="submit"
            className="min-h-[40px] rounded-xl bg-midnight hover:bg-midnight-soft text-ivory px-3.5 text-xs font-bold"
          >
            Run Voice Command
          </button>
        </form>
      )}

      {(voice.lastHeard || voice.lastResponse) && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-ivory border border-midnight/10 px-3.5 py-2.5 text-xs space-y-1"
        >
          {voice.lastHeard && (
            <p className="text-midnight-muted">
              Heard: <strong className="text-midnight">“{voice.lastHeard}”</strong>
              {voice.lastIntent && (
                <span className="ml-1.5 rounded-md bg-frost-light border border-frost-deep px-1.5 py-0.5 text-[10px] font-bold text-midnight">
                  {voice.lastIntent}
                </span>
              )}
            </p>
          )}
          {voice.lastResponse && (
            <p className="text-midnight font-medium leading-snug">
              {voice.speaking ? '🔊 ' : '💬 '}
              {voice.lastResponse}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
