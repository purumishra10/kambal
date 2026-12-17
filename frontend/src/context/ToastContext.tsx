import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertBeaconSvg, CheckRibbonSvg, SnowflakeIcon } from '../components/illustrations/WinterIcons';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextToastId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = nextToastId++;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const toneClasses: Record<ToastTone, string> = {
    info: 'bg-midnight text-ivory border-midnight-soft',
    success: 'bg-pine text-ivory border-pine-dark',
    warning: 'bg-amber-gold text-midnight border-amber-gold-dark font-semibold',
    error: 'bg-cranberry text-ivory border-cranberry-dark',
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[26rem] z-50 flex flex-col gap-2.5 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto animate-sheet-up rounded-2xl border px-4 py-3 shadow-storybook-hover flex items-center justify-between gap-3 ${toneClasses[t.tone]}`}
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 shrink-0">
                {t.tone === 'success' ? (
                  <CheckRibbonSvg className="w-4 h-4" />
                ) : t.tone === 'warning' || t.tone === 'error' ? (
                  <AlertBeaconSvg className="w-4 h-4" />
                ) : (
                  <SnowflakeIcon className="w-4 h-4" />
                )}
              </span>
              <span className="text-sm leading-snug">{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="text-xs opacity-80 hover:opacity-100 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center shrink-0"
              aria-label="Dismiss message"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
