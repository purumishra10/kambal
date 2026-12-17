import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { api } from '../api';
import { PRESET_DEV_USERS, useAuth } from '../context/AuthContext';
import { BellSvg, BlanketIllustration, SnowflakeIcon } from './illustrations/WinterIcons';
import { formatRelativeAge, RoleBadge } from './ui';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/pickups', label: 'Pickup Board' },
  { to: '/my', label: 'My Deliveries' },
  { to: '/collection-points', label: 'Collection Points' },
  { to: '/shelters', label: 'Shelters' },
  { to: '/map', label: 'Live Map' },
  { to: '/impact', label: 'Impact Wall' },
];

export function Layout({
  topBanner,
  isColdNightSurge = false,
}: {
  topBanner?: React.ReactNode;
  isColdNightSurge?: boolean;
}) {
  const { authMode, devUserId, setDevUserId, user } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const queryClient = useQueryClient();

  const notifsQuery = useQuery({
    queryKey: ['notifications', devUserId],
    queryFn: () => api.getNotifications(),
    refetchInterval: 10_000,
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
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
    <div
      className={`min-h-screen flex flex-col transition-colors duration-500 ${
        isColdNightSurge ? 'bg-winter-surge-paper' : 'bg-winter-paper'
      } text-midnight`}
    >
      <header className="sticky top-0 z-30 bg-midnight text-ivory shadow-md border-b border-frost/15">
        <div className="max-w-6xl mx-auto px-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <Link
              to="/"
              className="flex items-center gap-2.5 min-h-[44px] group"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-ivory text-midnight shadow-sm border border-amber-gold/50 transition-transform duration-200 group-hover:scale-105">
                <BlanketIllustration className="w-7 h-7" />
              </span>
              <div className="leading-tight">
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-ivory">
                    Blanket Run
                  </span>
                  {isColdNightSurge && (
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-frost/15 border border-frost/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-frost">
                      <SnowflakeIcon className="w-3 h-3 text-amber-gold" />
                      Cold Night
                    </span>
                  )}
                </div>
                <span className="hidden sm:block text-[11px] text-frost/80 font-medium">
                  Every donation, to the right door
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              {authMode === 'dev' ? (
                <div className="flex items-center gap-2">
                  <label htmlFor="dev-user-select" className="sr-only">
                    Active Dev User
                  </label>
                  <select
                    id="dev-user-select"
                    value={devUserId}
                    onChange={(e) => setDevUserId(e.target.value)}
                    className="min-h-[44px] max-w-[175px] sm:max-w-none rounded-xl border border-frost/25 bg-midnight-soft px-2.5 text-xs sm:text-sm font-medium text-ivory focus:outline-none focus:ring-2 focus:ring-amber-gold"
                  >
                    {PRESET_DEV_USERS.map((u) => (
                      <option key={u.userId} value={u.userId} className="bg-midnight text-ivory">
                        {u.label}
                      </option>
                    ))}
                  </select>
                  {user && (
                    <span className="hidden lg:inline-flex">
                      <RoleBadge role={user.role} inverted />
                    </span>
                  )}
                </div>
              ) : (
                user && (
                  <div className="flex items-center gap-2 text-sm font-medium text-frost">
                    <span>{user.name}</span>
                    <RoleBadge role={user.role} inverted />
                  </div>
                )
              )}

              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
                  aria-expanded={notifOpen}
                  className="relative min-h-[44px] min-w-[44px] rounded-xl border border-frost/20 bg-midnight-soft hover:bg-midnight-soft/80 flex items-center justify-center text-ivory transition-colors"
                >
                  <BellSvg className="w-5 h-5" />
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
                      <span className="font-display text-base font-bold text-midnight">
                        Dispatch Alerts
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-midnight-muted hover:bg-frost-light"
                      >
                        Close
                      </button>
                    </div>
                    {notifications.length === 0 ? (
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
            </div>
          </div>

          <nav
            aria-label="Main navigation"
            className="flex items-center gap-1 overflow-x-auto pb-2.5 -mx-1 px-1"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `min-h-[44px] shrink-0 inline-flex items-center rounded-xl px-3.5 text-xs sm:text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-amber-gold text-midnight shadow-sm'
                      : 'text-frost/90 hover:bg-midnight-soft hover:text-ivory'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {topBanner}
      </header>

      <main
        key={location.pathname}
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-6 animate-page-enter"
      >
        <Outlet />
      </main>

      <footer className="mt-10 border-t border-midnight/10 bg-ivory-paper/80 py-5 px-3 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-midnight-muted">
          <div className="flex items-center gap-2">
            <SnowflakeIcon className="w-3.5 h-3.5 text-pine" />
            <span className="font-display font-bold text-midnight">Blanket Run</span>
            <span>· Winter Hacks 2026 Community Shelter Dispatch</span>
          </div>
          <span>Real-time shelter coordination across Delhi</span>
        </div>
      </footer>
    </div>
  );
}
