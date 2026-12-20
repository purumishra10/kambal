import { Saathi } from './Saathi';
import '../relief.css';
import { CitySelector, useCity } from '../context/CityContext';
import { ThemeToggle, useTheme } from './ThemeToggle';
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
  { to: '/live', label: 'Live Delivery' },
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
  'M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M6 6a9 9 0 0 0 0 12M18 6a9 9 0 0 1 0 12M3 3a13 13 0 0 0 0 18M21 3a13 13 0 0 1 0 18',
  'M12 22C9 19 4 14 4 10a8 8 0 0 1 16 0c0 4-5 9-8 12ZM9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  'M2 11l10-8 10 8M5 11v10h14V11M12 17q-6-4-3-6 2-1 3 1 1-2 3-1 3 2-3 6',
  'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
  'M12 2v3m-9 0 2 2m16-2-2 2M5 17v-4a7 7 0 0 1 14 0v4M3 17h18v4H3zM9 13a3 3 0 0 1 3-3',
  'M12 21C-6 9 5-2 12 7 19-2 30 9 12 21Z'
];

const routes = NAV_ITEMS.map((item, index) => ({ ...item, icon: icons[index] }));

function Brand() {
  return <Link className="k-logo font-display" to="/" aria-label="Kambal home">
    <img src="/kambal.svg" width="46" height="46" alt="" /><span>Kambal</span>
  </Link>;
}

const compact = window.matchMedia('(max-width: 959px)');

export function Layout({ topBanner, isColdNightSurge }: {
  topBanner?: React.ReactNode;
  isColdNightSurge?: boolean;
}) {
  const theme = useTheme();
  const closeDrawer = () => drawer.current?.close();
  const [mobile, setMobile] = useState(compact.matches);
  const [collapsed, collapse] = useState(() => localStorage.getItem('kambal-rail') === 'compact');
  const drawer = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const { city } = useCity();
  const { user } = useAuth();
  const visible = routes.filter(r => r.to !== '/command-center' || canViewCommandCenter(user?.role));
  const active = visible.find(r => r.end ? location.pathname === '/' : location.pathname.startsWith(r.to))?.label;
  const small = collapsed && !mobile;

  useEffect(() => {
    const resize = () => setMobile(compact.matches);
    compact.addEventListener('change', resize);
    return () => compact.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    document.title = (active ?? 'Winter relief') + ' · Kambal';
    drawer.current?.close();
    window.scrollTo({top:0,behavior:'instant'});
  }, [location.pathname, active]);

  function toggle() {
    if (mobile) return drawer.current?.close();
    localStorage.setItem('kambal-rail', collapsed ? 'expanded' : 'compact');
    collapse(!collapsed);
  }
  const buttonLabel = mobile ? 'Close navigation' : small ? 'Expand sidebar' : 'Collapse sidebar';
  const panel = <>
    <div className="rail-head">
      <Brand/>
      <button onClick={toggle} aria-label={buttonLabel} title={buttonLabel} className="rail-button">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d={mobile ? 'M5 5l14 14M19 5 5 19' : 'M15 5l-7 7 7 7'}/>
        </svg>
      </button>
    </div>
    <CitySelector compact={small} onSelect={closeDrawer}/>
    <nav aria-label="Main navigation">
      {visible.map(item => <NavLink key={item.to} to={item.to} end={item.end}
        title={small ? item.label : undefined} aria-label={item.label}
        className={({isActive}) => isActive ? 'here' : ''}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.icon}/></svg>
        <span>{item.label}</span>
      </NavLink>)}
    </nav>
    <div className="rail-base">
      <ThemeToggle {...theme}/>
      <div className="initial-slot" aria-hidden={!small}>
        <div>
          <button
            className="initial"
            tabIndex={small ? 0 : -1}
            onClick={toggle}
            aria-label="Expand profile controls"
            title={user?.name ?? 'Account'}
          >
            {user?.name.charAt(0) ?? '♙'}
          </button>
        </div>
      </div>
      <div className="profile-slot" aria-hidden={small}>
        <div>
          <div className="profile">
            <small>{user?.role.replaceAll('_',' ').toLowerCase() ?? 'Account'}</small>
            <DevUserSwitcher/>
          </div>
        </div>
      </div>
    </div>
  </>;

  return <div className={'winter-shell min-h-screen flex flex-col text-midnight ' + (small ? 'compact' : '')}>
    <a href="#main" className="skip">Skip to content</a>
    <WinterBackground />
    {mobile ? <dialog ref={drawer} id="drawer" aria-label="Kambal navigation"
      onClick={e => { if (e.target === drawer.current) drawer.current.close(); }}>
      <div className="rail" onClick={e => { if ((e.target as Element).closest('a')) drawer.current?.close(); }}>{panel}</div>
    </dialog> : <aside className="rail" onTransitionEnd={e => {
      if (e.propertyName === 'width') window.dispatchEvent(new Event('resize'));
    }}>{panel}</aside>}
    <header className={'mast relative z-30 ' + (isColdNightSurge ? 'cold' : '')}>
      <div className="top-strip">
        {mobile ? <>
          <button className="rail-button" aria-label="Open navigation" aria-controls="drawer" onClick={()=>drawer.current?.showModal()}>
            <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 5h20M2 12h20M2 19h20"/></svg>
          </button>
          <Brand/>
        </> : <><SnowflakeIcon className="w-5 h-5 text-pine"/><strong>{active}</strong></>}
        <div className="ml-auto flex items-center gap-2">
          {mobile ? <button className="current-city min-h-[44px]" aria-label={'Change city · ' + city} onClick={()=>{
            drawer.current?.showModal();
            drawer.current?.querySelector('select')?.focus();
          }}>{city} ⌄</button> : small && <span className="current-city">{city}</span>}
          {mobile && <ThemeToggle {...theme}/>}
          {user&&<Saathi key={user.userId+city}/>}
          <NotificationBell/>
        </div>
      </div>
      {topBanner}
      <FestiveLights/>
    </header>
    <main id="main" tabIndex={-1} key={location.pathname + (['/live','/my'].includes(location.pathname) ? '' : city)}
      className={'flex-1 w-full mx-auto animate-page-enter ' + (location.pathname === '/' ? 'home-main' : 'max-w-6xl px-3 sm:px-6 py-6')}>
      <Outlet/>
    </main>
    <footer className="mt-10 border-t border-midnight/10 bg-ivory-paper/80 py-5 px-3 text-center text-xs text-midnight-muted">
      <strong className="font-display">Kambal</strong> · Winter Hacks 2026 · Community shelter dispatch
    </footer>
  </div>;
}
