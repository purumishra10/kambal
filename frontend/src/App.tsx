import { useCity } from './context/CityContext';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Route, Routes } from 'react-router-dom';
import { api } from './api';
import { Layout } from './components/Layout';
import { ShelterReceiptsSection } from './components/ShelterReceiptsSection';
import { SnapAndSortButton } from './components/SnapAndSortModal';
import {
  AdminSurgeQuickToggle,
  PickupSurgeNeedsStrip,
  SurgeBanner,
} from './components/SurgeBanner';
import { CollectionPointDetailPage } from './pages/CollectionPointDetailPage';
import { CollectionPointsPage } from './pages/CollectionPointsPage';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { HomePage } from './pages/HomePage';
import { ImpactPage } from './pages/ImpactPage';
import { LiveDeliveryPage } from './pages/LiveDeliveryPage';
import { MapPage } from './pages/MapPage';
import { MyDeliveriesPage } from './pages/MyDeliveriesPage';
import { PickupsPage } from './pages/PickupsPage';
import { ShelterDetailPage } from './pages/ShelterDetailPage';
import { SheltersPage } from './pages/SheltersPage';

export function App() {
  const { city } = useCity();
  const surgeQuery = useQuery({
    queryKey: ['surge', city],
    queryFn: () => api.getSurge(city),
    refetchInterval: 15_000,
  });

  const surgeList = surgeQuery.data ?? [];
  const surgeByShelter = useMemo(
    () => new Map(surgeList.map((item) => [item.locationId, item])),
    [surgeList],
  );
  const isColdNightSurge = surgeList.some((s) => s.level === 'COLD_NIGHT');

  return (
    <Routes>
      <Route
        element={
          <Layout
            topBanner={<SurgeBanner surgeList={surgeList} />}
            isColdNightSurge={isColdNightSurge}
          />
        }
      >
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
        <Route path="/live" element={<LiveDeliveryPage />} />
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
        <Route path="/map" element={<MapPage surgeByShelter={surgeByShelter} />} />
        <Route path="/command-center" element={
          <CommandCenterPage surgeByShelter={surgeByShelter} surgeQuery={surgeQuery} />
        } />
        <Route path="/impact" element={<ImpactPage />} />
      </Route>
    </Routes>
  );
}
