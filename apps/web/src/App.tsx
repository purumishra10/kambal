import { Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { EmptyState } from './components/ui';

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
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route
          path="/"
          element={
            <RoutePlaceholder
              title="Blanket Run Dashboard"
              description="Role-aware home dashboard loading."
            />
          }
        />
        <Route
          path="/pickups"
          element={
            <RoutePlaceholder
              title="Pickup Board"
              description="Available bundles ready to claim."
            />
          }
        />
        <Route
          path="/my"
          element={
            <RoutePlaceholder
              title="My Deliveries"
              description="Track your claimed and in-transit deliveries."
            />
          }
        />
        <Route
          path="/collection-points"
          element={
            <RoutePlaceholder
              title="Collection Points"
              description="Donation drop-off points and bundle inventory."
            />
          }
        />
        <Route
          path="/collection-points/:id"
          element={
            <RoutePlaceholder
              title="Collection Point Detail"
              description="Bundles and intake for this collection point."
            />
          }
        />
        <Route
          path="/shelters"
          element={
            <RoutePlaceholder
              title="Shelters"
              description="Night shelters and open winter needs."
            />
          }
        />
        <Route
          path="/shelters/:id"
          element={
            <RoutePlaceholder
              title="Shelter Detail"
              description="Shelter needs and coordinator controls."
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
