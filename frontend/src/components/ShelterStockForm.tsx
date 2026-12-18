import { CATEGORIES, CATEGORY_LABELS, type Category, type Location, type ReportStockBody } from '@blanket-run/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api';
import { useToast } from '../context/ToastContext';
import { formatRelativeAge } from './ui';

export function ShelterStockForm({ shelter, open }: { shelter: Location; open: boolean }) {
  const [category, setCategory] = useState<Category>('BLANKET');
  const [onHand, setOnHand] = useState('');
  const [issued, setIssued] = useState('');
  const previous = shelter.stockReports?.[category];
  const { showToast } = useToast();
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (body: ReportStockBody) => api.reportStock(shelter.locationId, body),
    onSuccess: updated => {
      client.setQueriesData({ queryKey: ['location', shelter.locationId] }, updated);
      void client.invalidateQueries({ queryKey: ['locations'] });
      setOnHand('');
      setIssued('');
      showToast('Stock count saved for ' + shelter.name + '.', 'success');
    },
  });
  const input = 'mt-1 w-full min-h-[44px] rounded-xl bg-ivory border border-midnight/20 px-3 text-sm';
  return <details className="rounded-3xl bg-ivory-paper shadow-storybook px-5 py-3" open={open}>
    <summary className="cursor-pointer font-display text-xl font-bold py-2">Report shelter stock</summary>
    <p className="text-sm">Count remaining items and enter how many you gave out over the past seven days.
      This updates the depletion estimate and leaves pickup stock and requests unchanged.</p>
    <form onSubmit={e => {
      e.preventDefault();
      save.mutate({ category, onHand: Number(onHand), issuedLast7Days: Number(issued),
        previousReport: previous?.reportedAt ?? null });
    }}>
      <fieldset disabled={save.isPending} className="grid sm:grid-cols-3 gap-3 items-end text-xs font-bold mt-4">
        <label>Item
          <select value={category} className={input} onChange={e => {
            setCategory(e.target.value as Category);
            setOnHand(''); setIssued(''); save.reset();
          }}>
            {CATEGORIES.map(cat => <option value={cat} key={cat}>{CATEGORY_LABELS[cat]}</option>)}
          </select>
        </label>
        <label>On hand now<input className={input} type="number" required min={0} max={1000000} step={1}
          value={onHand} onChange={e=>setOnHand(e.target.value)} /></label>
        <label>Issued in the last 7 days<input className={input} type="number" required min={0} max={1000000} step={1}
          value={issued} onChange={e=>setIssued(e.target.value)} /></label>
      </fieldset>
      {previous && <p className="mt-2 text-sm">Last report · {previous.onHand} on hand · {previous.issuedLast7Days} issued · {formatRelativeAge(previous.reportedAt)}</p>}
      {save.error && <p role="alert" className="text-cranberry-dark mt-2">{getErrorMessage(save.error)}</p>}
      <div className="flex items-center flex-wrap gap-x-5 mt-3">
        <button className="bg-pine rounded-xl min-h-[44px] px-4 font-bold text-ivory text-sm" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save count'}
        </button>
        <Link to="/command-center" className="py-3 text-pine font-bold text-sm">Return to Command Center →</Link>
      </div>
    </form>
  </details>;
}
