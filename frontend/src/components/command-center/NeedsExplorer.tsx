import { useCity } from '../../context/CityContext';
import { CATEGORIES, CATEGORY_LABELS, formatCategoryQty, type SurgeInfo } from '@blanket-run/shared';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { CommandData } from '../../hooks/useCommandCenter';
import { allNeeds, assessNeedFreshness, forecastFrames, mapStock, rankNeeds, temperature, type Filters, type Need } from '../../lib/commandCenter';
import { Building } from '../illustrations/Building';
import { CategoryIllustration, DonationBoxIllustration } from '../illustrations/WinterIcons';
import { MapPanel } from '../map/MapPanel';
import { RequestProgressBar } from '../RequestProgressBar';
import { EmptyState, formatRelativeAge, FreshnessBadge, HoldStalePill, SkeletonList, SurgeBadge, UrgencyChip } from '../ui';

const hiddenWeather = new Map<string, SurgeInfo>();
const dayLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', timeZone: 'Asia/Kolkata' });

function ShelterDetail({ need, data }: { need: Need; data: CommandData }) {
  const weather = need.surge;
  const place = data.places.get(need.id);
  const freshness = assessNeedFreshness(need, place);
  return <div className="px-4 pb-3 text-xs">
    {weather && (
      <div className="mb-3 flex flex-wrap items-center gap-2 text-midnight-muted">
        <span>Forecast low {temperature(weather)}°C · {weather.source}</span>
        <FreshnessBadge kind="FORECAST" timestamp={weather.fetchedAt} />
      </div>
    )}
    {freshness.holdStale && (
      <div role="note" className="mb-3 rounded-xl bg-cranberry-soft border border-cranberry/35 px-3 py-2 text-cranberry-dark font-semibold">
        HOLD — {freshness.holdReasons.join(' · ')}
      </div>
    )}
    {Array.from(need.goods, ([category, qty]) => {
      const sources = data.ledger.find(row => row.category === category)?.sources;
      const stockRep = place?.stockReports?.[category];
      return <div className="cc-match" key={category}>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <strong>{formatCategoryQty(category, qty)} needed</strong>
          {stockRep && <FreshnessBadge kind="STOCK" timestamp={stockRep.reportedAt} />}
        </div>
        {need.rows.filter(r => r.category === category).map(req =>
          <RequestProgressBar key={req.requestId} req={req} />)}
        <div>
          <p className="font-bold">{!sources ? 'Stock unavailable' : sources.length ? 'Available at collection points' : 'No matching stock reported'}</p>
          {sources?.slice(0,2).map(cp =>
            <Link className="cc-hub" key={cp.collectionPointId} to={'/collection-points/' + cp.collectionPointId}>
              <span>{cp.locationName} →</span><strong>{cp.qty} available</strong>
            </Link>)}
        </div>
        <Link className="cc-link" to={'/pickups?category=' + category}>See pickups →</Link>
      </div>;
    })}
  </div>;
}

function ShelterRow({ need, data, selected, select }: {
  need: Need; data: CommandData; selected: boolean; select: () => void;
}) {
  const place = data.places.get(need.id);
  const lead = need.rows[0];
  const freshness = assessNeedFreshness(need, place);
  return <div className="cc-need" data-selected={selected}>
    <button id={'need-' + need.id} className="cc-select" aria-expanded={selected} onClick={select}>
      <Building id={need.id} urgent={need.priority === 'HIGH'} />
      <span className="flex-1 min-w-0">
        <strong className="block font-display text-lg leading-tight">{place?.name ?? need.surge?.name ?? need.id}</strong>
        <span className="text-xs text-midnight-muted">{place?.area && place.area + ' · '}{formatRelativeAge(lead.createdAt)}</span>
        <span className="flex flex-wrap gap-1 mt-1">
          {freshness.holdStale && <HoldStalePill reasons={freshness.holdReasons} compact />}
          <UrgencyChip urgency={need.priority} escalatedFrom={lead.urgency} />
          {need.surge && <SurgeBadge level={need.surge.level} minC={temperature(need.surge)} />}
          <FreshnessBadge kind="NEED" timestamp={lead.updatedAt || lead.createdAt} />
        </span>
      </span>
      <span aria-hidden="true" className="text-xl">{selected ? '−' : '+'}</span>
    </button>
    <div className="flex items-center justify-between gap-2 px-4 text-xs font-bold">
      <span>{Array.from(need.goods, ([cat, n]) => formatCategoryQty(cat,n)).join(' · ')}</span>
      <Link className="cc-link shrink-0" to={'/shelters/' + need.id}>View shelter →</Link>
    </div>
    {selected && <ShelterDetail need={need} data={data} />}
  </div>;
}

export function NeedsExplorer({ data, filters, change, selected, select, announce }: {
  data: CommandData; filters: Filters; change: (f: Filters) => void;
  selected: string | null; select: (id: string | null) => void; announce: (text: string) => void;
}) {
  const { city } = useCity();
  const [weatherVisible, setWeatherVisible] = useState(true);
  const [mode, setMode] = useState<'shortage'|'forecast'|'pins'>('shortage');
  const [date, setDate] = useState('');
  const frames = useMemo(() => forecastFrames(data.surgeByShelter), [data.surgeByShelter]);
  const forecast = mode === 'forecast' ? frames.find(f => f.date === date) ?? frames[0] : undefined;
  useEffect(() => {
    setMode(current => current === 'forecast' ? 'shortage' : current);
  }, [filters, selected]);
  const [all, setAll] = useState(false);
  const { Requests, Inventory, Locations, Weather } = data.sources;
  const hasWeather = [...data.surgeByShelter.values()].some(s => s.source !== 'default');
  const rows = useMemo(() => rankNeeds(Requests.data ?? [], data.surgeByShelter,
    { ...filters, cold: filters.cold && hasWeather }),
    [Requests.data, data.surgeByShelter, filters, hasWeather]);
  const stock = useMemo(() => mapStock(Inventory.data ?? [], filters.category), [Inventory.data, filters.category]);
  const mapRows = useMemo(() => new Map(rows.map(n => [n.id, n.rows])), [rows]);
  const totals = useMemo(() => new Map(rows.map(n => [n.id, n.total])), [rows]);
  const pins = useMemo(() => (Locations.data ?? []).filter(l => totals.has(l.locationId) || stock.has(l.locationId)),
    [Locations.data, stock, totals]);
  const weatherPins = useMemo(() => (Locations.data ?? []).filter(l => forecast?.readings.has(l.locationId)),
    [Locations.data, forecast]);

  useEffect(() => {
    if (!selected) return;
    if (!totals.has(selected) && !stock.has(selected)) {
      select(null);
      announce('The selected location is no longer in these results.');
    }
  }, [selected, stock, totals, select, announce]);

  function fromPin(id: string) {
    select(id);
    if (totals.has(id)) requestAnimationFrame(() => {
      const row = document.getElementById('need-' + id);
      row?.scrollIntoView({ block: 'nearest' });
      row?.focus({ preventScroll: true });
    });
  }

  const toggle = (label: string, active: boolean, click: () => void, disabled = false) =>
    <button className="cc-toggle" onClick={click} disabled={disabled} aria-pressed={active}>
      <span aria-hidden="true">{active ? '✓' : ''}</span>{label}
    </button>;

  return <section aria-labelledby="cc-results">
    <div className="cc-paper p-3 sm:p-4 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 mb-2">
        <h2 id="cc-results" tabIndex={-1}>Explore needs</h2>
        <div className="flex flex-wrap items-center gap-x-3">
          {toggle('Urgent only', filters.urgent, () => change({ ...filters, urgent: !filters.urgent }))}
          {toggle('Cold Night only', filters.cold && hasWeather, () => change({ ...filters, cold: !filters.cold }), !hasWeather)}
          {toggle('Weather badges', weatherVisible && hasWeather, () => setWeatherVisible(v => !v), !hasWeather)}
          <button className="cc-link" onClick={() => { change(allNeeds); setWeatherVisible(true); }}>Clear filters</button>
        </div>
      </div>
      {!hasWeather && !Weather.isPending && <p className="text-xs mb-2">Weather unavailable. Showing needs across all conditions.</p>}
      <div className="selector" role="group" aria-label="Filter needs by category">
        <i aria-hidden="true" style={{ '--choice': filters.category === 'ALL' ? 0 : CATEGORIES.indexOf(filters.category)+1 } as CSSProperties} />
        {(['ALL', ...CATEGORIES] as const).map(category =>
          <button key={category} aria-pressed={category === filters.category} onClick={() => change({ ...filters, category })}>
            {category === 'ALL' ? <DonationBoxIllustration className="w-10 h-10"/> : <CategoryIllustration category={category} className="w-11 h-10"/>}
            {category === 'ALL' ? 'All' : CATEGORY_LABELS[category]}
          </button>)}
      </div>
    </div>
    <div className="grid gap-5 lg:grid-cols-12 items-start">
      <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1 min-w-0">
        <h2>Priority shelters {Requests.data && <span>({rows.length})</span>}</h2>
        <p className="text-xs mb-3 mt-1">By urgency, weather, items needed, then oldest request</p>
        {Requests.isPending ? <SkeletonList /> : !Requests.data ? <p>Shelter requests unavailable.</p> :
          !rows.length ? <EmptyState title={data.needs?.length ? 'No matches for these filters' : 'No outstanding needs reported'}
            description={data.needs?.length ? 'Try another category or clear the filters.' : 'New requests will appear here.'}
            action={data.needs?.length ? <button className="cc-link" onClick={() => change(allNeeds)}>Clear filters</button> : undefined} /> :
          <ol className="cc-list">
            {rows.map((need,i) =>
              <li key={need.id} className={!all && i >= 3 && selected !== need.id ? 'hidden lg:block' : ''}>
                <ShelterRow data={data} need={need} selected={need.id === selected}
                  select={() => select(selected === need.id ? null : need.id)} />
              </li>)}
          </ol>}
        {rows.length > 3 && <div className="lg:hidden">
          <button className="cc-link" onClick={() => setAll(v=>!v)}>{all ? 'Show fewer' : 'Show all shelters'}</button>
        </div>}
      </div>
      <div className="lg:col-span-7 lg:row-start-1 min-w-0">
        <h2 id="cc-weather">{forecast ? city + ' temperature forecast' : mode === 'pins' ? city + ' needs map' : city + ' shortage heatmap'}</h2>
        <div className="cc-modes" role="group" aria-label="Map layer">
          <button aria-pressed={!forecast && mode !== 'pins'} onClick={() => setMode('shortage')}>Shortages</button>
          <button aria-pressed={mode === 'pins'} onClick={() => setMode('pins')}>Pins only</button>
          <button aria-pressed={!!forecast} disabled={!frames.length} onClick={() => setMode('forecast')}>Temperature</button>
        </div>
        {frames.length ? <div className="cc-timeline" role="group" aria-label="Forecast timeline">
          {frames.map(f => <button key={f.date} aria-pressed={forecast?.date === f.date}
            onClick={() => { setDate(f.date); setMode('forecast'); }}>
            <strong>{dayLabel.format(new Date(f.date))}</strong>
            <span>{Math.round(f.low)}–{Math.round(f.high)}°</span>
          </button>)}
        </div> : <p className="text-xs">No dated forecasts available.</p>}
        <p className="text-xs my-2">{forecast ?
          forecast.sources + ' · Daily lows at all reporting shelters. Priorities still reflect today.' :
          (frames.length ? frames[0].sources + ' · Choose a day to see lows. ' : '') + 'Green parcels show matching stock.'}</p>
        {Locations.isPending ? <SkeletonList /> : !Locations.data ? <p>Map locations unavailable.</p> :
          <MapPanel locations={forecast ? weatherPins : pins} summaryByCp={stock} requestsByShelter={mapRows} needByShelter={totals}
            forecast={forecast} heat={mode === 'shortage' || (mode === 'forecast' && !forecast)}
            weatherBadges={weatherVisible} surgeByShelter={weatherVisible ? data.surgeByShelter : hiddenWeather}
            selectedLocationId={forecast ? null : selected} onSelectLocation={fromPin} heightClass="h-[380px] sm:h-[420px]" />}
        {Locations.data && <div className="cc-legend">
          {forecast ? <>
            <b>Estimated lows</b><span>3°C <em className="cc-gradient cold" /> 15°C</span>
            <span>Interpolated between shelter forecasts</span>
          </> : <>
            {mode !== 'pins' && <><b>Open items nearby</b><span>0 <em className="cc-gradient" /> 45+</span></>}
            {weatherVisible && hasWeather && <span>W Watch · ❄ Cold Night</span>}
          </>}
        </div>}
        {forecast && <details className="cc-paper px-4 text-xs mb-2">
          <summary className="cursor-pointer py-4 font-bold">Forecast by shelter · {forecast.date}</summary>
          {Array.from(forecast.details, ([id,day]) =>
            <Link className="cc-hub" key={id} to={'/shelters/' + id}>
              {data.surgeByShelter.get(id)?.name} · {day.level === 'COLD_NIGHT' ? 'Cold Night' : day.level === 'WATCH' ? 'Watch' : 'Low'} {day.minC}°C
            </Link>)}
        </details>}
        {stock.size > 0 && <details className="cc-paper px-4 text-xs">
          <summary className="cursor-pointer font-bold py-4">Collection points with stock ({stock.size})</summary>
          {Array.from(stock.values(), cp =>
            <Link key={cp.collectionPointId} className="cc-hub" to={'/collection-points/' + cp.collectionPointId}>
              <span>{cp.locationName} →</span>
              <strong>{cp.totalAvailableQty} available</strong>
            </Link>)}
        </details>}
      </div>
    </div>
  </section>;
}
