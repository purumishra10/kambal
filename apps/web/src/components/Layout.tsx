import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { api } from '../api';
import { PRESET_DEV_USERS, useAuth } from '../context/AuthContext';
import { formatRelativeAge, RoleBadge } from './ui';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/pickups', label: 'Pickup Board' },
  { to: '/my', label: 'My Deliveries' },
  { to: '/collection-points', label: 'Collection Points' },
  { to: '/shelters', label: 'Shelters' },
  { to: '/map', label: 'Map' },
  { to: '/impact', label: 'Impact' },
];

export function Layout({ topBanner }: { topBanner?: React.ReactNode }) {
  const { authMode, devUserId, setDevUserId, user } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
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

  const notifications = notifsQuery.data ?? [];
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <Link
              to="/"
              className="flex items-center gap-2 min-h-[44px] font-bold text-slate-900 tracking-tight"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-white text-sm font-extrabold">
                BR
              </span>
              <div className="leading-tight">
                <span className="text-base sm:text-lg">Blanket Run</span>
                <span className="hidden md:inline-block ml-2 text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-full px-2 py-0.5">
                  Winter Shelter Dispatch
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              {authMode === 'dev' ? (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="dev-user-select" className="sr-only">
                    Active Dev User
                  </label>
                  <select
                    id="dev-user-select"
                    value={devUserId}
                    onChange={(e) => setDevUserId(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    {PRESET_DEV_USERS.map((u) => (
                      <option key={u.userId} value={u.userId}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                  {user && (
                    <span className="hidden lg:inline-flex">
                      <RoleBadge role={user.role} />
                    </span>
                  )}
                </div>
              ) : (
                user && (
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    <span>{user.name}</span>
                    <RoleBadge role={user.role} />
                  </div>
                )
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                >
                  <span className="text-base" aria-hidden="true">
                    🔔
                  </span>
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 max-h-96 overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl p-3 z-40">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                      <span className="text-sm font-semibold text-slate-900">Notifications</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-800 px-2 py-1"
                      >
                        Close
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No notifications yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {notifications.map((n) => (
                          <li
                            key={n.notificationId}
                            className={`rounded-xl p-2.5 text-xs border ${
                              n.readAt
                                ? 'bg-slate-50 border-slate-100 text-slate-600'
                                : 'bg-amber-50/70 border-amber-200 text-slate-900'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="leading-snug">{n.message}</p>
                              {!n.readAt && (
                                <button
                                  type="button"
                                  disabled={markReadMutation.isPending}
                                  onClick={() => markReadMutation.mutate(n.notificationId)}
                                  className="shrink-0 rounded-md bg-white border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                                >
                                  Mark read
                                </button>
                              )}
                            </div>
                            {n.createdAt && (
                              <p className="mt-1 text-[11px] text-slate-400">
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
            className="flex items-center gap-1 overflow-x-auto pb-2 -mx-1 px-1"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `min-h-[44px] shrink-0 inline-flex items-center rounded-xl px-3 text-xs sm:text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-sky-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-5">
        <Outlet />
      </main>
    </div>
  );
}
