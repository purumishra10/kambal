import { formatCategoryQty } from '@blanket-run/shared';
import { Link } from 'react-router-dom';
import type { CommandData } from '../../hooks/useCommandCenter';
import { formatRelativeAge, SkeletonList } from '../ui';

export function DispatchActivity({ data }: { data: CommandData }) {
  const { dispatch, places, sources: { Activity, Impact, Claims, Transit } } = data;
  return <>
    <div className="grid gap-5 md:grid-cols-2">
      <section className="cc-paper p-5">
        <h2>Dispatch exceptions</h2>
        {Claims.isPending || Transit.isPending ? <SkeletonList count={2}/> : !dispatch ? <p>Dispatch details unavailable.</p> :
          <>
            <p className="mt-2 mb-5">Volunteers with active bundles <b>{dispatch.volunteers}</b></p>
            {([['Reroute needed', dispatch.reroutes], ['Awaiting destination', dispatch.waiting]] as const)
              .map(([title,bundles]) => <div key={title} className="mb-3">
                <h3 className="font-bold">{title} · {bundles.length} {bundles.length === 1 ? 'bundle' : 'bundles'}</h3>
                {bundles.map(b => <div key={b.bundleId} className="flex flex-wrap items-center gap-x-3 border-b border-midnight/10">
                  <span>{formatCategoryQty(b.category,b.qty)}</span>
                  <Link className="cc-link" to={'/collection-points/' + b.collectionPointId}>
                    {places.get(b.collectionPointId)?.name ?? b.collectionPointId} →
                  </Link>
                  {b.targetShelterId && <Link className="cc-link" to={'/shelters/' + b.targetShelterId}>
                    {places.get(b.targetShelterId)?.name ?? b.targetShelterId} →
                  </Link>}
                </div>)}
              </div>)}
          </>}
      </section>
      <section className="cc-paper p-5">
        <h2>Recent activity</h2>
        {Activity.isPending ? <SkeletonList/> : !Activity.data ? <p>Activity unavailable.</p> :
          !Activity.data.length ? <p>No dispatch activity logged yet.</p> :
          <ol className="mt-3 divide-y divide-midnight/10 max-h-64 overflow-auto text-xs">
            {Activity.data.map(a => <li className="flex justify-between gap-3 py-3" key={a.activityId ?? a.sk}>
              {a.summary}
              {a.createdAt && <time className="shrink-0 text-midnight-muted" dateTime={a.createdAt}>{formatRelativeAge(a.createdAt)}</time>}
            </li>)}
          </ol>}
      </section>
    </div>
    <div className="cc-paper flex items-center justify-between flex-wrap px-5 py-2">
      <p><b>{Impact.data?.totalItemsDelivered ?? '—'}</b> items delivered to date</p>
      <Link className="cc-link" to="/impact">Impact Wall →</Link>
    </div>
  </>;
}
