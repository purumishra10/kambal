import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { api } from './api';
import { Layout } from './components/Layout';
import { ShelterReceiptsSection } from './components/ShelterReceiptsSection';
import { SnapAndSortButton } from './components/SnapAndSortModal';
import {
  AdminSurgeQuickToggle,
  PickupSurgeNeedsStrip,
  SurgeBanner,
} from './components/SurgeBanner';
import { EmptyState } from './components/ui';
import { CollectionPointDetailPage } from './pages/CollectionPointDetailPage';
import { CollectionPointsPage } from './pages/CollectionPointsPage';
import { HomePage } from './pages/HomePage';
import { MyDeliveriesPage } from './pages/MyDeliveriesPage';
import { PickupsPage } from './pages/PickupsPage';
import { ShelterDetailPage } from './pages/ShelterDetailPage';
import { SheltersPage } from './pages/SheltersPage';

function RoutePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={
        <Link
          to="/pickups"
          className="min-h-[44px] inline-flex items-center rounded-xl bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800"
        >
          Go to Pickup Board
        </Link>
      }
    />
  );
}

export function App() {
  const surgeQuery = useQuery({
    queryKey: ['surge'],
    queryFn: () => api.getSurge(),
    refetchInterval: 15_000,
  });

  const surgeList = surgeQuery.data ?? [];
  const surgeByShelter = useMemo(
    () => new Map(surgeList.map((item) => [item.locationId, item])),
    [surgeList],
  );

  return (
    <Routes>
      <Route element={<Layout topBanner={<SurgeBanner surgeList={surgeList} />} />}>
        <Route
          path="/"
          element={
            <HomePage
              surgeList={surgeList}
              adminExtraControls={<AdminSurgeQuickToggle surgeList={surgeList} />}
            />
          }
        />
        <Route
          path="/pickups"
          element={<PickupsPage topSlot={<PickupSurgeNeedsStrip surgeList={surgeList} />} />}
        />
        <Route path="/my" element={<MyDeliveriesPage />} />
        <Route path="/collection-points" element={<CollectionPointsPage />} />
        <Route
          path="/collection-points/:id"
          element={
            <CollectionPointDetailPage
              renderPhotoIntake={(cpId) => <SnapAndSortButton collectionPointId={cpId} />}
            />
          }
        />
        <Route path="/shelters" element={<SheltersPage surgeByShelter={surgeByShelter} />} />
        <Route
          path="/shelters/:id"
          element={
            <ShelterDetailPage
              surgeByShelter={surgeByShelter}
              renderReceiptsSection={(shelterId, canManage) => (
                <ShelterReceiptsSection shelterId={shelterId} canManage={canManage} />
              )}
            />
          }
        />
        <Route
          path="/map"
          element={
            <RoutePlaceholder
              title="Live Dispatch Map"
              description="Interactive map view (1B.7) connects collection points and shelters."
            />
          }
        />
        <Route
          path="/impact"
          element={
            <RoutePlaceholder
              title="Community Impact Wall"
              description="Verified winter deliveries across shelters (1C.4)."
            />
          }
        />
      </Route>
    </Routes>
  );
}
