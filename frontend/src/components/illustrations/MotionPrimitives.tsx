import { useEffect, useRef, useState } from 'react';
import { SnowflakeIcon } from './WinterIcons';

const SNOWFLAKES = [
  { left: '6%', size: 6, duration: 9.5, delay: 0.2 },
  { left: '16%', size: 4, duration: 12, delay: 2.1 },
  { left: '27%', size: 5, duration: 10.5, delay: 4.3 },
  { left: '39%', size: 7, duration: 11.2, delay: 1.4 },
  { left: '51%', size: 4, duration: 13.5, delay: 3.6 },
  { left: '63%', size: 6, duration: 9.8, delay: 0.8 },
  { left: '74%', size: 5, duration: 11.8, delay: 5.1 },
  { left: '85%', size: 4, duration: 10.2, delay: 2.8 },
  { left: '93%', size: 6, duration: 12.6, delay: 1.9 },
];

/** Subtle CSS-only snowfall overlay for dark winter hero & surge banners */
export function SnowfallOverlay({ dense = false }: { dense?: boolean }) {
  const flakes = dense
    ? [
        ...SNOWFLAKES,
        { left: '12%', size: 5, duration: 10.8, delay: 5.6 },
        { left: '45%', size: 6, duration: 9.1, delay: 4.2 },
        { left: '68%', size: 4, duration: 11.4, delay: 6.1 },
        { left: '88%', size: 5, duration: 8.9, delay: 3.4 },
      ]
    : SNOWFLAKES;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {flakes.map((f, i) => (
        <span
          key={i}
          className="animate-snowfall absolute -top-3 rounded-full bg-frost/80"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Smooth animated numeric counter using real backend numbers */
export function AnimatedCounter({
  value,
  durationMs = 650,
  suffix = '',
  className = '',
}: {
  value: number;
  durationMs?: number;
  suffix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState<number>(value);
  const displayRef = useRef<number>(value);

  useEffect(() => {
    if (typeof window === 'undefined') {
      displayRef.current = value;
      setDisplay(value);
      return;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      displayRef.current = value;
      setDisplay(value);
      return;
    }

    let frameId = 0;
    const startVal = displayRef.current;
    const diff = value - startVal;
    if (diff === 0) return;

    const startTime = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(startVal + diff * eased);
      displayRef.current = nextVal;
      setDisplay(nextVal);
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  return (
    <span className={className}>
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

/** Warm winter celebration banner & floating snowflakes triggered ONLY after confirmed delivery */
export function DeliveryCelebration({
  summary,
  onDismiss,
}: {
  summary: string;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const t = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(t);
  }, [onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative overflow-hidden rounded-2xl border-2 border-amber-gold bg-midnight text-ivory p-4 sm:p-5 shadow-lantern-glow animate-status-pop"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[12, 26, 44, 62, 78, 90].map((left, idx) => (
          <span
            key={idx}
            className="animate-celebrate-float absolute bottom-2 text-amber-gold"
            style={{ left: `${left}%`, animationDelay: `${idx * 0.14}s` }}
          >
            <SnowflakeIcon className="w-4 h-4" />
          </span>
        ))}
      </div>

      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-gold/20 border border-amber-gold/40 text-amber-gold">
            <SnowflakeIcon className="w-5 h-5" />
          </span>
          <div>
            <p className="font-display text-base sm:text-lg font-bold text-amber-gold">
              Warmth Delivered!
            </p>
            <p className="text-xs sm:text-sm text-frost mt-0.5">{summary}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="self-start sm:self-center min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 px-3.5 text-xs font-semibold text-ivory transition-colors"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
