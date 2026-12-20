import { lazy, Suspense, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Briefing } from '../components/command-center/Briefing';
import { DispatchActivity } from '../components/command-center/DispatchActivity';
import { NeedsExplorer } from '../components/command-center/NeedsExplorer';
import { OperationalAlerts } from '../components/command-center/OperationalAlerts';
import { SupplyLedger } from '../components/command-center/SupplyLedger';
import { ErrorAlert, SkeletonList } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCommandCenter, type WeatherProps } from '../hooks/useCommandCenter';
import { allNeeds, canViewCommandCenter, type Filters } from '../lib/commandCenter';

const Planner=lazy(()=>import('../components/Planner').then(m=>({default:m.Planner})));

export function CommandCenterPage(props: WeatherProps) {
  const { authMode, devUserId, user, isLoading, signIn } = useAuth();
  if (isLoading) return <SkeletonList />;
  if (!user && authMode === 'cognito') return <button className="min-h-[44px]" onClick={() => void signIn()}>Sign in to Kambal</button>;
  if (!user || !canViewCommandCenter(user.role)) return <Navigate to="/" replace />;
  const scope = authMode === 'dev' ? devUserId : 'cognito:' + user.userId;
  return <Dashboard key={scope} scope={scope} {...props} />;
}

function Dashboard({ scope, ...weather }: WeatherProps & { scope: string }) {
  const data = useCommandCenter(scope, weather);
  const [filters, setFilters] = useState(allNeeds);
  const [selected, select] = useState<string | null>(null);
  const [message, announce] = useState('');

  function change(next: Filters, target?: string) {
    setFilters(next);
    select(target ?? null);
    if (target) requestAnimationFrame(() => document.getElementById('need-' + target)?.focus());
  }
  async function refresh() {
    announce('Refreshing reports.');
    announce(await data.refresh() ? 'Reports updated.' : 'Some reports could not be refreshed.');
  }

  return <div className="command-center space-y-5">
    <div role="status" className="sr-only">{message}</div>
    <Briefing data={data} review={() => change(allNeeds, data.needs?.[0]?.id)} refresh={refresh} />
    {data.failures.map(([label, query]) => <div key={label}>
      <p className="font-bold mb-1">{label} {query.data ? '· showing last known data' : 'unavailable'}</p>
      <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
    </div>)}
    <Suspense fallback={<p>Loading planning tools…</p>}><Planner data={data} scope={scope}/></Suspense>
    <NeedsExplorer data={data} filters={filters} change={change} selected={selected} select={select} announce={announce}/>
    <OperationalAlerts data={data} />
    <SupplyLedger ledger={data.ledger} explore={category => {
      change({ ...allNeeds, category });
      document.getElementById('cc-results')?.focus();
    }} />
    <DispatchActivity data={data} />
  </div>;
}
