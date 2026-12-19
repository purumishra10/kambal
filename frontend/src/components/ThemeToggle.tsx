import { useState } from 'react';

export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  function toggle() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('kambal-theme', theme);
    setDark(!dark);
  }
  return { dark, toggle };
}

export function ThemeToggle({dark, toggle}: ReturnType<typeof useTheme>) {
  const label = dark ? 'Light mode' : 'Dark mode';
  return <button className="theme-switch" aria-label={'Switch to ' + label} title={label} onClick={toggle}>
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d={dark ? 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1' : 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z'}/>
    </svg><span>{label}</span>
  </button>;
}
