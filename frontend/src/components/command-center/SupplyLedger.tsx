import { useCity } from '../../context/CityContext';
import { CATEGORY_LABELS, type Category } from '@blanket-run/shared';
import type { Ledger } from '../../lib/commandCenter';
import { CategoryIllustration } from '../illustrations/WinterIcons';

export function SupplyLedger({ ledger, explore }: { ledger: Ledger; explore: (category: Category) => void }) {
  const { city } = useCity();
  const max = Math.max(1, ...ledger.flatMap(row => [row.open ?? 0, row.available ?? 0]));
  return <section className="cc-paper p-4 sm:p-5">
    <h2>Supply and demand across {city}</h2>
    <p className="mt-1 mb-4 text-xs">All quantities are items. Reserved stock can include items in transit.</p>
    <div className="space-y-3">
      {ledger.map(row => <div className="cc-stock" key={row.category} data-kind={row.category}>
        <h3><CategoryIllustration category={row.category}/>{CATEGORY_LABELS[row.category]}</h3>
        <div className="cc-bars">
          {(['available','open'] as const).map(key =>
            <div key={key}>
              <span>{key === 'available' ? 'Available' : 'Open need'}</span>
              <span className="cc-track"><i style={{ width: ((row[key] ?? 0) / max * 100) + '%' }} /></span>
              <strong>{row[key] ?? '—'}</strong>
            </div>)}
        </div>
        <strong className={row.gap ? 'text-cranberry-dark' : 'text-pine-dark'}>
          {row.gap === undefined ? 'Gap unavailable' : row.gap ? 'Short by ' + row.gap : 'No citywide gap'}
        </strong>
        <span>Reserved <b>{row.reserved ?? '—'}</b></span>
        <span>In transit <b>{row.transit ?? '—'}</b></span>
        <button className="cc-link" onClick={() => explore(row.category)}
          aria-label={'Explore ' + CATEGORY_LABELS[row.category]}>Explore ↑</button>
      </div>)}
    </div>
  </section>;
}
