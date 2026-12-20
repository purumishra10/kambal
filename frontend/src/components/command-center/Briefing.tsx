import { useCity } from '../../context/CityContext';
import type { CommandData } from '../../hooks/useCommandCenter';
import { HoldStalePill } from '../ui';
import { AmbientGlow, Pine, Snowfall } from '../illustrations/Winter';
import { Chalet } from '../illustrations/WinterNeighborhoodScene';
import { DeliveryVanIllustration, DonationBoxIllustration, ShelterHouseIllustration,
  SnowflakeIcon, CategoryIllustration } from '../illustrations/WinterIcons';

const time = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata',
});

function NightScene() {
  return <div className="cc-scene" aria-hidden="true">
    <AmbientGlow />
    <svg viewBox="0 0 360 184">
      <circle cx="238" cy="61" r="40" fill="#ffeeaf" />
      <path fill="#9ebbd4" d="M0 184Q60 152 195 123T360 84V184Z"/>
      <Pine x={296} y={135} scale={.81} /><Pine x={342} y={154} scale={1.14} lit />
      <Pine x={142} y={149} scale={.83} />
      <path fill="#e5eff9" d="M0 184Q62 138 185 142T360 125V184Z"/>
      <Chalet x={209} y={158} scale={.59} variant={0} smoke />
      <Pine x={124} y={168} scale={.68} lit /><Pine x={309} y={171} scale={.56} />
      <path fill="#fff8ed" d="M0 184Q94 169 179 173T360 149V184Z"/>
    </svg>
    <Snowfall count={22} />
  </div>;
}

export function Briefing({ data, review, refresh }: {
  data: CommandData; review: () => void; refresh: () => void;
}) {
  const { city } = useCity();
  const { needs, ledger, updated, stale, failures, refreshing } = data;
  const total = (key: 'open' | 'available' | 'transit') =>
    ledger.every(row => row[key] !== undefined) ? ledger.reduce((n,row) => n + row[key]!, 0) : undefined;
  const stats = [
    { name: 'Urgent shelters', value: needs?.filter(n => n.priority === 'HIGH').length,
      icon: <ShelterHouseIllustration /> },
    { name: 'Items needed', value: total('open'), icon: <CategoryIllustration category="BLANKET" /> },
    { name: 'Available items', value: total('available'), icon: <DonationBoxIllustration /> },
    { name: 'Items in transit', value: total('transit'), icon: <DeliveryVanIllustration /> },
  ];
  return <section className="cc-paper overflow-hidden" aria-label={city + ' citywide overview'}>
    <div className="cc-sky">
      <NightScene />
      <div className="relative">
        <div className="village-label"><SnowflakeIcon />{city} Night Shelter Network</div>
        <h1>Winter Crisis Command Center</h1>
        <p className="text-sm">{data.summary}{!!data.atRisk && ' ' + data.atRisk +
          (data.atRisk === 1 ? ' shelter may' : ' shelters may') + ' run out within 48 hours.'}</p>
        {(data.leadFreshness?.holdStale || stale) && (
          <div role="status" className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-frost">
            <HoldStalePill reasons={data.leadFreshness?.holdReasons} />
            <span>
              {data.leadFreshness?.holdStale
                ? data.leadFreshness.holdReasons.join(' · ')
                : 'Live polling delayed (>45s) — refresh before dispatching.'}
            </span>
          </div>
        )}
        <div className="cc-actions flex flex-wrap items-center gap-x-4 gap-y-1 mt-3">
          {!!needs?.length && <button className="cc-action" onClick={review}>Review top need →</button>}
          <span className="text-xs text-frost">
            {stale || failures.length > 0 ? 'Partial or stale data · ' : ''}
            {updated ? 'Updated ' + time.format(updated) + ' IST' : 'Awaiting reports'}
          </span>
          <button className="cc-refresh" disabled={refreshing} onClick={refresh}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 11a8 8 0 1 0-2 7M20 4v7h-7"/>
            </svg>{refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>
    </div>
    <dl className="cc-totals">
      {stats.map(s => <div key={s.name}>
        <dt><span aria-hidden="true">{s.icon}</span>{s.name}</dt>
        <dd>{s.value ?? '—'}</dd>
      </div>)}
    </dl>
    <nav className="cc-jump" aria-label="Command Center sections">
      <a href="#cc-weather">Heatmap &amp; forecast</a>
      <a href="#cc-critical">Unassigned critical requests <b>{data.unassigned?.length ?? '—'}</b></a>
      <a href="#cc-risk">Shelters at risk <b>{data.forecasts?.some(r => !r.stale) ? data.atRisk : '—'}</b></a>
      <a href="#cc-discrepancies">Discrepancies <b>{data.discrepancies?.length ?? '—'}</b></a>
    </nav>
  </section>;
}
