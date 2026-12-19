import { CITIES, CitySchema, type City } from '@blanket-run/shared';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const CityContext = createContext<{ city: City; change: (city: City) => void } | null>(null);
export function useCity() {
  const ctx = useContext(CityContext);
  if (!ctx) throw new Error('CityProvider is missing');
  return ctx;
}

export function CityProvider({ children }: { children: ReactNode }) {
  const [city, setCity] = useState<City>(() => CitySchema.safeParse(localStorage.getItem('kambal-city')).data
    ?? CitySchema.safeParse(import.meta.env.VITE_DEFAULT_CITY).data ?? 'Delhi');
  function change(next: City) {
    localStorage.setItem('kambal-city', next);
    setCity(next);
  }
  return <CityContext.Provider value={{city, change}}>{children}</CityContext.Provider>;
}

export function CitySelector({ compact = false, onSelect }: { compact?: boolean; onSelect?: () => void }) {
  const { city, change } = useCity();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return <label className={'city-picker' + (compact ? ' mini' : '')} title={'City · ' + city}>
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="3"/>
    </svg>
    <select aria-label="City" value={city} onChange={e => {
      const next = CitySchema.parse(e.target.value);
      if (/^\/(shelters|collection-points)\//.test(pathname)) navigate('/' + pathname.split('/')[1]);
      if (pathname === '/pickups') {
        const params = new URLSearchParams(search);
        params.delete('hub');
        navigate({ pathname, search: params.toString() }, { replace: true });
      }
      change(next);
      onSelect?.();
    }}>
      {CITIES.map(name => <option key={name}>{name}</option>)}
    </select>
  </label>;
}

export function OtherCity({city}: {city: City}) {
  const {change} = useCity();
  return <section className="bg-ivory-paper p-6 rounded-2xl">
    <h1 className="font-display text-xl mb-4">This location is in {city}</h1>
    <button className="bg-pine text-ivory rounded-xl py-3 px-4" onClick={() => change(city)}>Switch to {city}</button>
  </section>;
}
