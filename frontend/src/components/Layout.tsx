import { Saathi } from './Saathi';
import '../relief.css';
import { CitySelector, useCity } from '../context/CityContext';
import { ThemeToggle, useTheme } from './ThemeToggle';
import { WinterBackground, FestiveLights } from './illustrations/Winter';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { CognitoAuthModal } from './CognitoAuthModal';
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
    <img src="/kambal.svg" width="38" height="38" alt="" /><span>Kambal</span>
  </Link>;
}

const compact = window.matchMedia('(max-width: 959px)');
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Layout({ topBanner, isColdNightSurge }: {
  topBanner?: React.ReactNode;
  isColdNightSurge?: boolean;
}) {
  const theme = useTheme();
  const closeDrawer = () => drawer.current?.close();
  const [mobile, setMobile] = useState(compact.matches);
  const [collapsed, collapse] = useState(() => localStorage.getItem('kambal-rail') === 'compact');
  const drawer = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const prevStageLeft = useRef<number | null>(null);
  const location = useLocation();
  const { city } = useCity();
  const { user, authMode, isLoading, openAuthModal, isDemoAvailable, signInAsDemoUser } = useAuth();
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  const handleEnterDemo = async () => {
    setDemoError(null);
    setDemoLoading(true);
    try {
      await signInAsDemoUser();
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setDemoLoading(false);
    }
  };
  const visible = routes.filter(r => r.to !== '/command-center' || canViewCommandCenter(user?.role));
  const active = visible.find(r => r.end ? location.pathname === '/' : location.pathname.startsWith(r.to))?.label;
  const small = collapsed && !mobile;
  const isPublicRoute = location.pathname === '/impact';
  const requiresCognitoSignIn = authMode === 'cognito' && !user && !isPublicRoute;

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

  // Pure GPU-composited FLIP slide for main stage (1 layout pass total instead of per-frame reflow)
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const prevLeft = prevStageLeft.current;
    prevStageLeft.current = null;
    if (!stage || prevLeft === null || mobile || reducedMotion()) return;
    const dx = prevLeft - stage.getBoundingClientRect().left;
    if (Math.abs(dx) < 1) return;
    const anim = stage.animate(
      [
        { transform: `translate3d(${dx}px, 0, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    );
    anim.onfinish = () => window.dispatchEvent(new Event('resize'));
    return () => anim.cancel();
  }, [small, mobile]);

  function toggle() {
    if (mobile) return drawer.current?.close();
    if (stageRef.current) {
      prevStageLeft.current = stageRef.current.getBoundingClientRect().left;
    }
    localStorage.setItem('kambal-rail', collapsed ? 'expanded' : 'compact');
    collapse(!collapsed);
  }
  const buttonLabel = mobile ? 'Close navigation' : small ? 'Expand sidebar' : 'Collapse sidebar';
  const panel = <div className="rail-scroll">
    <div className="rail-head">
      <Brand/>
      {mobile && (
        <button onClick={toggle} aria-label={buttonLabel} title={buttonLabel} className="rail-button">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 5l14 14M19 5 5 19"/>
          </svg>
        </button>
      )}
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
      {!(authMode === 'cognito' && !user) && (
        <div className="account-stage">
          <button
            className="initial"
            tabIndex={small ? 0 : -1}
            aria-hidden={!small}
            onClick={toggle}
            aria-label="Expand profile controls"
            title={user?.name ?? 'Account'}
          >
            {user?.name.charAt(0) ?? '♙'}
          </button>
          <div className="profile" aria-hidden={small}>
            <small>{user?.role.replaceAll('_',' ').toLowerCase() ?? 'Account'}</small>
            <DevUserSwitcher/>
          </div>
        </div>
      )}
    </div>
  </div>;

  return <div className={'winter-shell min-h-screen flex flex-col text-midnight ' + (small ? 'compact' : '')}>
    <a href="#main" className="skip">Skip to content</a>
    <WinterBackground />
    {mobile ? <dialog ref={drawer} id="drawer" aria-label="Kambal navigation"
      onClick={e => { if (e.target === drawer.current) drawer.current.close(); }}>
      <div className="rail" onClick={e => { if ((e.target as Element).closest('a')) drawer.current?.close(); }}>{panel}</div>
    </dialog> : <aside className="rail">
      <button onClick={toggle} aria-label={buttonLabel} title={buttonLabel} className="rail-edge-toggle">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6"/>
        </svg>
      </button>
      {panel}
    </aside>}
    <div ref={stageRef} className="shell-stage flex-1 flex flex-col min-w-0">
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
            {authMode === 'cognito' && !user && !isLoading && (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="min-h-[44px] rounded-xl border border-midnight/15 bg-ivory-paper hover:bg-frost-light px-3 text-xs sm:text-sm font-semibold text-midnight"
                >
                  Sign up
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="min-h-[44px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 px-3.5 text-xs sm:text-sm font-bold text-midnight"
                >
                  Log in
                </button>
              </>
            )}
            <NotificationBell/>
          </div>
        </div>
        {topBanner}
        <FestiveLights/>
      </header>
      <main id="main" tabIndex={-1} key={location.pathname + (['/live','/my'].includes(location.pathname) ? '' : city)}
        className={'flex-1 w-full mx-auto animate-page-enter ' + (location.pathname === '/' && !requiresCognitoSignIn ? 'home-main' : 'max-w-6xl px-3 sm:px-6 py-6')}>
        {requiresCognitoSignIn ? (
          isLoading ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-midnight/10 bg-ivory-paper p-8 text-center shadow-sm">
              <p className="text-sm font-medium text-midnight-muted">Checking AWS Cognito session…</p>
            </div>
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl border border-midnight/10 bg-ivory-paper p-6 sm:p-8 text-center shadow-sm space-y-4">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-gold/20 text-pine">
                <SnowflakeIcon className="h-6 w-6" />
              </div>
              <h1 className="font-display text-2xl font-bold text-midnight">Sign in to Kambal Dispatch</h1>
              <p className="text-sm text-midnight-muted leading-relaxed">
                Authenticate with AWS Cognito as a Volunteer, Collection Point Admin, Shelter Coordinator, or System Admin to claim bundles, coordinate shelter needs, and dispatch winter relief.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  disabled={demoLoading}
                  className="min-h-[44px] rounded-xl bg-amber-gold hover:bg-amber-gold/90 disabled:opacity-60 px-5 text-sm font-bold text-midnight shadow-sm"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  disabled={demoLoading}
                  className="min-h-[44px] rounded-xl border border-midnight/15 bg-ivory-paper hover:bg-frost-light disabled:opacity-60 px-4 text-sm font-semibold text-midnight"
                >
                  Sign up
                </button>
              </div>
              {isDemoAvailable && (
                <div className="pt-4 mt-2 border-t border-midnight/10 space-y-2.5">
                  <p className="text-xs font-medium text-midnight-muted">
                    Just want to explore Kambal without creating an account?
                  </p>
                  {demoError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
                    >
                      {demoError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleEnterDemo()}
                    disabled={demoLoading}
                    className="w-full min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark disabled:opacity-60 px-5 text-sm font-bold text-ivory shadow-sm transition"
                  >
                    {demoLoading ? 'Entering Demo Mode…' : 'Try Live Demo (Instant Guest Access)'}
                  </button>
                  <p className="text-[11px] text-midnight-muted">
                    Full access to Delhi &amp; Hyderabad dispatch, Live Map, Command Center, and Kambal Saathi.
                  </p>
                </div>
              )}
              <div className="pt-1">
                <Link
                  to="/impact"
                  className="min-h-[40px] inline-flex items-center rounded-xl border border-midnight/15 bg-white px-4 text-xs font-semibold text-midnight hover:bg-frost-light"
                >
                  View Public Impact Wall
                </Link>
              </div>
            </div>
          )
        ) : (
          <Outlet/>
        )}
      </main>
      <footer className="mt-10 border-t border-midnight/10 bg-ivory-paper/80 py-5 px-3 text-center text-xs text-midnight-muted">
        <strong className="font-display">Kambal</strong> · Winter Hacks 2026 · Community shelter dispatch
      </footer>
    </div>
    <CognitoAuthModal />
  </div>;
}
