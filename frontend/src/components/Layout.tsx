import { WinterBackground, FestiveLights } from './illustrations/Winter';
import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { DevUserSwitcher } from './DevUserSwitcher';
import { SnowflakeIcon } from './illustrations/WinterIcons';
import { NotificationBell } from './NotificationBell';
import { useAuth } from '../context/AuthContext';
import { canViewCommandCenter } from '../lib/commandCenter';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/pickups', label: 'Pickup Board' },
  { to: '/my', label: 'My Deliveries' },
  { to: '/collection-points', label: 'Collection Points' },
  { to: '/shelters', label: 'Shelters' },
  { to: '/map', label: 'Live Map' },
  { to: '/command-center', label: 'Command Center' },
  { to: '/impact', label: 'Impact Wall' },
];

const icons = [
  'M3 11L12 3l9 8M5 10v11h5v-7h4v7h5V10',
  'M3 7l9-4 9 4v11l-9 4-9-4ZM3 7l9 4 9-4M12 11v11M8 5l9 4v4',
  'M3 17V5h11v12H8m6-9h4l4 5v4h-2m-12 1a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  'M12 22C9 19 4 14 4 10a8 8 0 0 1 16 0c0 4-5 9-8 12ZM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  'M2 11l10-8 10 8M5 11v10h14V11M12 17q-6-4-3-6 2-1 3 1 1-2 3-1 3 2-3 6',
  'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
  'M12 2v3m-9 0 2 2m16-2-2 2M5 17v-4a7 7 0 0 1 14 0v4M3 17h18v4H3zM9 13a3 3 0 0 1 3-3',
  'M12 21C-6 9 5-2 12 7 19-2 30 9 12 21Z'
];

const routes = NAV_ITEMS.map((item, index) => ({ ...item, icon: icons[index] }));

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
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const { user } = useAuth();
  const coordinator = canViewCommandCenter(user?.role);
  const visibleRoutes = routes.filter(item => coordinator || item.to !== '/command-center');

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({top:0,behavior:'instant'});
  }, [location.pathname]);

  return (
    <div className="winter-shell min-h-screen flex flex-col text-midnight">
      <a href="#main" className="skip">Skip to content</a>
      <WinterBackground />
      <header className={`mast relative z-30 ${isColdNightSurge ? 'cold' : ''}`}>
        {topBanner}
        <div className={coordinator ? 'mast-inner with-command' : 'mast-inner'} onKeyDown={e=>{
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
            Menu · {visibleRoutes.find(item=>location.pathname==='/'?item.end:item.to!=='/' && location.pathname.startsWith(item.to))?.label}
          </button>
          <nav id="routes"
            aria-label="Main navigation"
            className={`routes ${menuOpen?'expanded':''}`}
          >
            {visibleRoutes.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end} onClick={()=>setMenuOpen(false)}
                className={({isActive})=>isActive?'here':''}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.icon}/></svg>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="account flex items-center gap-2">
            <DevUserSwitcher />
            <NotificationBell />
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
