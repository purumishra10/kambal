import { useCity } from '../context/CityContext';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import type { SurgeInfo } from '@blanket-run/shared';
import { api } from '../api';
import {
  assessNeedFreshness,
  briefing,
  criticalQueue,
  depletion,
  detectDiscrepancies,
  dispatchSummary,
  rankNeeds,
  supplyLedger,
} from '../lib/commandCenter';

export type WeatherProps = {
  surgeByShelter: Map<string, SurgeInfo>;
  surgeQuery: UseQueryResult<SurgeInfo[]>;
};

export function useCommandCenter(scope: string, { surgeByShelter, surgeQuery }: WeatherProps) {
  const { city } = useCity();
  const locations = useQuery({
    queryKey: ['locations', 'ALL', scope, city], queryFn: () => api.getLocations(city),
    refetchInterval: 30_000,
  });
  const requests = useQuery({
    queryKey: ['requests', 'OPEN', scope, city], queryFn: () => api.getRequests({ status: 'OPEN' }, city),
    refetchInterval: 15_000,
  });
  const inventory = useQuery({
    queryKey: ['inventory-summary', scope, city], queryFn: () => api.getInventorySummary(city),
    refetchInterval: 15_000,
  });
  const claimed = useQuery({
    queryKey: ['bundles', 'CLAIMED', scope, city], queryFn: () => api.getBundles({ status: 'CLAIMED' }, city),
    refetchInterval: 15_000,
  });
  const transit = useQuery({
    queryKey: ['bundles', 'IN_TRANSIT', scope, city], queryFn: () => api.getBundles({ status: 'IN_TRANSIT' }, city),
    refetchInterval: 15_000,
  });
  const delivered = useQuery({
    queryKey: ['bundles', 'DELIVERED', scope, city], queryFn: () => api.getBundles({ status: 'DELIVERED' }, city),
    refetchInterval: 15_000,
  });
  const activity = useQuery({
    queryKey: ['activity', scope, city], queryFn: () => api.getActivity(8, city),
    refetchInterval: 15_000,
  });
  const impact = useQuery({
    queryKey: ['impact', scope, city], queryFn: () => api.getImpact(city),
    refetchInterval: 10_000,
  });

  const places = useMemo(() => new Map(locations.data?.map(l => [l.locationId, l])), [locations.data]);
  const needs = useMemo(() => requests.data && rankNeeds(requests.data, surgeByShelter),
    [requests.data, surgeByShelter]);
  const dispatch = useMemo(() => claimed.data && transit.data && dispatchSummary(claimed.data, transit.data),
    [claimed.data, transit.data]);
  const ledger = useMemo(() => supplyLedger(requests.data, inventory.data, dispatch?.moving ?? transit.data),
    [requests.data, inventory.data, transit.data, dispatch]);

  const unassigned = needs && dispatch ? criticalQueue(needs, dispatch.assigned) : undefined;
  const forecasts = locations.data && depletion(locations.data, Date.now());
  const atRisk = forecasts && new Set(forecasts.filter(r => r.atRisk).map(r => r.place.locationId)).size;
  const leadFreshness = useMemo(
    () => (needs?.[0] ? assessNeedFreshness(needs[0], places.get(needs[0].id)) : undefined),
    [needs, places],
  );
  const discrepancies = useMemo(
    () =>
      locations.data && requests.data && delivered.data
        ? detectDiscrepancies({
            locations: locations.data,
            openRequests: requests.data,
            deliveredBundles: delivered.data,
          })
        : undefined,
    [locations.data, requests.data, delivered.data],
  );
  const sources = {
    Requests: requests, Inventory: inventory, Claims: claimed, Transit: transit, Delivered: delivered,
    Weather: surgeQuery, Locations: locations, Activity: activity, Impact: impact,
  };
  const operational = [requests, inventory, claimed, transit, surgeQuery];
  const dates = operational.map(q => q.dataUpdatedAt).filter(Boolean);
  const updated = dates.length ? Math.min(...dates) : undefined;
  const failures = Object.entries(sources).filter(([,q]) => q.isError);
  const stale = operational.some(q => q.isPaused || (q.dataUpdatedAt && Date.now() - q.dataUpdatedAt > 45_000));
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const results = await Promise.all(Object.values(sources).map(q => q.refetch({ cancelRefetch: false })));
      return results.every(r => r.isSuccess);
    } finally {
      setRefreshing(false);
    }
  }
  return {
    sources, surgeByShelter, places, needs, dispatch, ledger, unassigned, forecasts, atRisk,
    leadFreshness, discrepancies,
    summary: requests.isError && !requests.data ? 'Shelter reports are unavailable.' : briefing(needs, ledger, places, city),
    updated, failures, stale, refreshing, refresh,
  };
}

export type CommandData = ReturnType<typeof useCommandCenter>;
