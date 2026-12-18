import { WinterBackground, FestiveLights } from './illustrations/Winter';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { api } from '../api';
import { PRESET_DEV_USERS, useAuth } from '../context/AuthContext';
import { BellSvg, SnowflakeIcon } from './illustrations/WinterIcons';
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

const icons = [
  'M3 11L12 3l9 8M5 10v11h5v-7h4v7h5V10',
  'M3 7l9-4 9 4v11l-9 4-9-4ZM3 7l9 4 9-4M12 11v11M8 5l9 4v4',
  'M3 17V5h11v12H8m6-9h4l4 5v4h-2m-12 1a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  'M12 22C9 19 4 14 4 10a8 8 0 0 1 16 0c0 4-5 9-8 12ZM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  'M2 11l10-8 10 8M5 11v10h14V11M12 17q-6-4-3-6 2-1 3 1 1-2 3-1 3 2-3 6',
  'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
  'M12 21C-6 9 5-2 12 7 19-2 30 9 12 21Z'
];

function Brand() {
  return <Link className="brand font-display" to="/">
    <svg viewBox="0 0 60 54" width="52" aria-hidden="true">
      <g transform="rotate(-8 30 27)">
        <rect x="6" y="32" width="47" height="15" rx="7" fill="#24675e"/>
        <rect x="9" y="20" width="46" height="14" rx="7" fill="#e8a846"/>
        <path fill="#bd3946" d="M6 17Q6 5 16 5H44Q51 5 51 13V39l-6-4-6 4-6-4-6 4V23H12Q6 23 6 17"/>
        <path stroke="#fff0cc" strokeDasharray="3 2" strokeWidth="2" d="M11 10h35m-15 21h17M11 40h15"/>
        <path fill="#fff3d5" d="M39 27q-12-9-6-12 4-2 6 2 3-4 6-2 6 3-6 12"/>
      </g>
    </svg>
    Blanket Run
  </Link>;
}

export function Layout({
  topBanner,
  isColdNightSurge = false,
}: {
  topBanner?: React.ReactNode;
  isColdNightSurge?: boolean;
}) {
  const { authMode, devUserId, setDevUserId, user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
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

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({top:0,behavior:'instant'});
  }, [location.pathname]);

  const notifications = notifsQuery.data ?? [];
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="winter-shell min-h-screen flex flex-col text-midnight">
      <a href="#main" className="skip">Skip to content</a>
      <WinterBackground />
      <header className={`mast relative z-30 ${isColdNightSurge ? 'cold' : ''}`}>
        {topBanner}
        <div className="mast-inner" onKeyDown={e=>{
          if (e.key==='Escape' && menuOpen) {
            setMenuOpen(false);
            menu.current?.focus();
          }
        }}>
          <Brand/>
          <button type="button" className="menu-trigger" ref={menu} aria-controls="routes" aria-expanded={menuOpen}
            onClick={()=>setMenuOpen(open=>!open)}>
            <svg viewBox="0 0 24 24" width="21" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d={menuOpen?'M4 4l16 16M4 20L20 4':'M2 5h20M2 12h20M2 19h20'}/>
            </svg>
            Menu · {NAV_ITEMS.find(item=>location.pathname==='/'?item.end:item.to!=='/' && location.pathname.startsWith(item.to))?.label}
          </button>
          <nav id="routes"
            aria-label="Main navigation"
            className={`routes ${menuOpen?'expanded':''}`}
          >
            {NAV_ITEMS.map((item,i) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end} onClick={()=>setMenuOpen(false)}
                className={({isActive})=>isActive?'here':''}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[i]}/></svg>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="account flex items-center gap-2">
              {authMode === 'dev' ? (
                <div className="flex items-center gap-2">
                  <label htmlFor="dev-user-select" className="sr-only">
                    Active Dev User
                  </label>
                  <div className="switcher">
                  <span aria-hidden="true">{PRESET_DEV_USERS.find(u=>u.userId===devUserId)?.label.split(' · ')[0]}</span>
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
                  </div>

                </div>
              ) : (
                user && (
                  <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-midnight">
                    <span>{user.name}</span>
                    <RoleBadge role={user.role} />
                  </div>
                )
              )}

              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
                  aria-expanded={notifOpen}
                  className="bell relative min-h-[44px] min-w-[44px] rounded-xl border border-frost/20 bg-midnight-soft hover:bg-midnight-soft/80 flex items-center justify-center text-ivory transition-colors"
                >
                  <span key={notifications.find(n=>!n.readAt)?.notificationId ?? 'quiet'} className={unreadCount?'ring-bell':''}><BellSvg className="w-5 h-5" /></span>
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
        <FestiveLights />
      </header>

      <main id="main" tabIndex={-1}
        key={location.pathname}
        className={`flex-1 w-full mx-auto animate-page-enter ${location.pathname === '/' ? 'home-main' : 'max-w-6xl px-3 sm:px-6 py-6'}`}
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
