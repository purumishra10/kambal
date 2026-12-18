/**
 * NotificationBell — Isolated dispatch notifications bell & popover (Task 1B.2).
 *
 * Props:
 * - pollIntervalMs?: Polling interval in milliseconds (defaults to 10_000).
 *
 * Behavior:
 * - Fetches notifications for the current authenticated user via `api.getNotifications()`.
 * - Displays animated unread count badge and allows marking individual notifications
 *   read via `api.markNotificationRead(id)`.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { BellSvg } from './illustrations/WinterIcons';
import { ErrorAlert, formatRelativeAge } from './ui';

export interface NotificationBellProps {
  pollIntervalMs?: number;
}

export function NotificationBell({ pollIntervalMs = 10_000 }: NotificationBellProps) {
  const { devUserId, user } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const dismiss = () => {
    setNotifOpen(false);
    trigger.current?.focus();
  };
  const queryClient = useQueryClient();

  const notifsQuery = useQuery({
    queryKey: ['notifications', devUserId],
    queryFn: () => api.getNotifications(),
    refetchInterval: pollIntervalMs,
    enabled: Boolean(user),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  useEffect(() => {
    if (!notifOpen) return;
    close.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [notifOpen]);

  const notifications = notifsQuery.data ?? [];
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="relative" ref={notifRef}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setNotifOpen((o) => !o)}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={notifOpen}
        className="bell relative min-h-[44px] min-w-[44px] rounded-xl border border-frost/20 bg-midnight-soft hover:bg-midnight-soft/80 flex items-center justify-center text-ivory transition-colors"
      >
        <span
          key={notifications.find((n) => !n.readAt)?.notificationId ?? 'quiet'}
          className={unreadCount ? 'ring-bell' : ''}
        >
          <BellSvg className="w-5 h-5" />
        </span>
        {unreadCount > 0 && (
          <>
            <span
              className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 rounded-full bg-cranberry text-ivory text-[11px] font-bold flex items-center justify-center shadow-sm animate-status-pop"
              aria-hidden="true"
            >
              {unreadCount}
            </span>
            <span
              className="animate-urgent-ring absolute -top-1 -right-1 h-5 w-5 rounded-full bg-cranberry/70 pointer-events-none"
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {notifOpen && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="animate-sheet-up absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-sm max-h-96 overflow-y-auto rounded-2xl bg-ivory-paper text-midnight border border-midnight/15 shadow-storybook-hover p-3.5 z-40"
        >
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-midnight/10">
            <span className="font-display text-base font-bold text-midnight">Dispatch Alerts</span>
            <button
              ref={close}
              type="button"
              onClick={dismiss}
              className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-midnight-muted hover:bg-frost-light"
            >
              Close
            </button>
          </div>
          {markReadMutation.error && <ErrorAlert error={markReadMutation.error} />}
          {notifsQuery.isError ? (
            <ErrorAlert error={notifsQuery.error} onRetry={() => void notifsQuery.refetch()} />
          ) : notifsQuery.isPending ? (
            <p className="p-3 text-xs">Loading alerts…</p>
          ) : notifications.length === 0 ? (
            <p className="text-xs text-midnight-muted py-6 text-center">
              All quiet on the winter watch. No alerts yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {notifications.map((n) => (
                <li
                  key={n.notificationId}
                  className={`rounded-xl p-3 text-xs border transition-colors ${
                    n.readAt
                      ? 'bg-ivory border-midnight/10 text-midnight-muted'
                      : n.type === 'BUNDLE_REROUTE_NEEDED'
                        ? 'bg-cranberry-soft border-cranberry/35 text-midnight'
                        : 'bg-amber-gold-soft border-amber-gold/45 text-midnight'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="leading-snug font-medium">{n.message}</p>
                    {!n.readAt && (
                      <button
                        type="button"
                        disabled={markReadMutation.isPending}
                        onClick={() => markReadMutation.mutate(n.notificationId)}
                        className="shrink-0 min-h-[32px] rounded-lg bg-ivory-paper border border-midnight/20 px-2.5 py-1 text-[11px] font-semibold text-midnight hover:bg-frost-light disabled:opacity-50"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                  {n.createdAt && (
                    <p className="mt-1.5 text-[11px] text-midnight-muted/80">
                      {formatRelativeAge(n.createdAt)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
