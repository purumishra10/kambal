import { CITY_CENTERS } from '@blanket-run/shared';
import { useCity } from '../../context/CityContext';
import { Building } from '../illustrations/Building';
import {
  CATEGORY_LABELS,
  type InventorySummaryItem,
  type Location,
  type ShelterRequest,
  type SurgeInfo,
} from '@blanket-run/shared';
import { useEffect, useMemo } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { divIcon } from 'leaflet';
import type { ForecastFrame } from '../../lib/commandCenter';
import { CommandLayer } from './CommandLayer';
import { Link } from 'react-router-dom';
import { createCollectionPointIcon, createShelterIcon } from './MapMarkers';


function MapViewportController({
  selectedLocation,
  resetOnClear,
}: {
  selectedLocation: Location | null;
  resetOnClear: boolean;
}) {
  const map = useMap();
  const { city } = useCity();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (selectedLocation) {
      // Leave room above a selected pin for the details popup at the target zoom.
      const zoom = 13;
      const point = map.project([selectedLocation.lat, selectedLocation.lng], zoom);
      const center = map.unproject(point.subtract([0, Math.min(134, map.getSize().y * .32)]), zoom);
      map.flyTo(center, zoom, {
        duration: 0.65,
        animate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
    } else if (resetOnClear) {
      map.setView(CITY_CENTERS[city], 11, { animate: false });
    }
  }, [selectedLocation, map, resetOnClear, city]);

  return null;
}

export function DelhiMapCanvas({
  locations,
  summaryByCp,
  requestsByShelter,
  surgeByShelter,
  selectedLocationId,
  onSelectLocation,
  needByShelter,
  weatherBadges = false,
  forecast,
  heat = false,
  heightClass = 'h-[420px]',
  interactive = true,
}: {
  locations: Location[];
  summaryByCp: Map<string, InventorySummaryItem>;
  requestsByShelter: Map<string, ShelterRequest[]>;
  surgeByShelter: Map<string, SurgeInfo>;
  selectedLocationId?: string | null;
  onSelectLocation?: (locationId: string) => void;
  needByShelter?: ReadonlyMap<string, number>;
  weatherBadges?: boolean;
  forecast?: ForecastFrame;
  heat?: boolean;
  heightClass?: string;
  interactive?: boolean;
}) {
  const { city } = useCity();
  const selectedLocation = useMemo(
    () => locations.find((l) => l.locationId === selectedLocationId) ?? null,
    [locations, selectedLocationId],
  );

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-midnight/15 shadow-storybook z-0`}
    >
      <MapContainer
        center={CITY_CENTERS[city]}
        zoom={11}
        scrollWheelZoom={interactive}
        className="w-full h-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapViewportController selectedLocation={selectedLocation} resetOnClear={!!needByShelter} />
        {forecast ? <CommandLayer locations={locations} readings={forecast.readings} mode="forecast" /> :
          heat && needByShelter && <CommandLayer locations={locations} readings={needByShelter} mode="shortage" />}

        {locations.map((loc) => {
          const isSelected = loc.locationId === selectedLocationId;
          if (forecast) {
            const day = forecast.details.get(loc.locationId);
            if (!day) return null;
            const label = loc.name + ' · ' + day.minC + '°C';
            return <Marker key={'forecast-' + loc.locationId} title={label} alt={label} position={[loc.lat,loc.lng]}
              icon={divIcon({ className: 'cc-temperature', iconSize: [48,28], html: String(day.minC) + '°' })}>
              <Popup>
                <div className="p-3 space-y-1 text-xs">
                  <strong className="font-display text-base">{loc.name}</strong>
                  <div>{day.date} · Low {day.minC}°C</div>
                  <div>{day.source === 'fixture' ? 'Demo weather' : day.source}
                    {day.level === 'COLD_NIGHT' ? ' · Cold Night' : day.level === 'WATCH' ? ' · Watch' : ''}</div>
                  <Link className="cc-link" to={'/shelters/' + loc.locationId}>View shelter →</Link>
                </div>
              </Popup>
            </Marker>;
          }

          if (loc.type === 'COLLECTION_POINT') {
            const summary = summaryByCp.get(loc.locationId);
            const icon = createCollectionPointIcon(isSelected);

            return (
              <Marker
                key={loc.locationId}
                title={loc.name} alt={loc.name} position={[loc.lat, loc.lng]}
                icon={icon}
                eventHandlers={{
                  click: () => onSelectLocation?.(loc.locationId),
                }}
              >
                <Popup maxHeight={245} maxWidth={260}>
                  <div className="p-3.5 space-y-2 min-w-[210px]">
                  <Building id={loc.locationId}/>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-pine-soft text-pine-dark text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 mb-1">
                          Collection Point
                        </span>
                        <h3 className="font-display text-sm font-bold text-midnight leading-tight">
                          {loc.name}
                        </h3>
                        <p className="text-[11px] text-midnight-muted">{loc.area}</p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-ivory border border-midnight/10 p-2 text-xs text-midnight">
                      {summary && summary.totalAvailableBundles > 0 ? (
                        <div className="space-y-1">
                          <p className="font-bold text-pine-dark">
                            {summary.totalAvailableQty} items in {summary.totalAvailableBundles}{' '}
                            {summary.totalAvailableBundles === 1 ? 'bundle' : 'bundles'}
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(summary.byCategory)
                              .filter(([, s]) => s.qty > 0)
                              .map(([cat, s]) => (
                                <span
                                  key={cat}
                                  className="rounded-md bg-ivory-paper border border-midnight/10 px-1.5 py-0.5 text-[10px] font-semibold"
                                >
                                  {CATEGORY_LABELS[cat as keyof typeof CATEGORY_LABELS]}: {s.qty}
                                </span>
                              ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-midnight-muted italic">No unclaimed bundles right now</p>
                      )}
                    </div>

                    <p className="text-[11px] text-midnight-muted">Hours: {loc.openHours}</p>

                    <Link
                      to={`/collection-points/${loc.locationId}`}
                      className="min-h-[38px] w-full inline-flex items-center justify-center rounded-xl bg-pine hover:bg-pine-dark text-ivory text-xs font-bold px-3 transition-colors"
                      style={{ color: '#FFF8ED' }}
                    >
                      View Hub &amp; Bundles →
                    </Link>
                  </div>
                </Popup>
              </Marker>
            );
          }

          const openNeeds = requestsByShelter.get(loc.locationId) ?? [];
          const surge = surgeByShelter.get(loc.locationId);
          const isColdNight = surge?.level === 'COLD_NIGHT';
          const isHighUrgency = openNeeds.some(
            (r) => (r.effectiveUrgency ?? r.urgency) === 'HIGH' && r.qtyOpen > 0,
          );
          const totalOpenQty = openNeeds.reduce((sum, r) => sum + Math.max(0, r.qtyOpen), 0);
          const icon = createShelterIcon({
            isHighUrgency,
            isColdNight,
            weather: weatherBadges && surge?.level !== 'NONE' ? surge?.level : undefined,
            selected: isSelected,
          });

          return (
            <Marker
              key={loc.locationId}
              title={loc.name} alt={loc.name} position={[loc.lat, loc.lng]}
              icon={icon}
              eventHandlers={{
                click: () => onSelectLocation?.(loc.locationId),
              }}
            >
              <Popup maxHeight={245} maxWidth={270}>
                <div className="p-3.5 space-y-2 min-w-[220px]">
                  <Building id={loc.locationId}/>
                  <div>
                    <div className="flex flex-wrap items-center gap-1 mb-1">
                      <span
                        className={`inline-block rounded-full text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 ${
                          isHighUrgency || isColdNight
                            ? 'bg-cranberry-soft text-cranberry-dark'
                            : 'bg-amber-gold-soft text-midnight'
                        }`}
                      >
                        {isColdNight
                          ? `Cold Night · ${Math.round(surge!.overrideMinC ?? surge!.forecastMinC)}°C`
                          : isHighUrgency
                            ? 'Urgent Shelter'
                            : 'Night Shelter'}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-midnight leading-tight">
                      {loc.name}
                    </h3>
                    <p className="text-[11px] text-midnight-muted">{loc.area}</p>
                  </div>

                  <div className="rounded-xl bg-ivory border border-midnight/10 p-2 text-xs text-midnight space-y-1">
                    {openNeeds.length === 0 ? (
                      <p className="font-semibold text-pine-dark">All posted needs covered</p>
                    ) : (
                      <>
                        <p className="font-bold text-midnight">
                          {totalOpenQty} items still needed ({openNeeds.length}{' '}
                          {openNeeds.length === 1 ? 'request' : 'requests'})
                        </p>
                        <ul className="space-y-0.5">
                          {openNeeds.slice(0, 3).map((r) => (
                            <li key={r.requestId} className="flex justify-between gap-2 text-[11px]">
                              <span>{CATEGORY_LABELS[r.category]}</span>
                              <strong
                                className={
                                  (r.effectiveUrgency ?? r.urgency) === 'HIGH'
                                    ? 'text-cranberry-dark'
                                    : 'text-midnight'
                                }
                              >
                                {Math.max(0, r.qtyOpen)} open · {r.effectiveUrgency ?? r.urgency}
                              </strong>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>

                  <Link
                    to={`/shelters/${loc.locationId}`}
                    className="min-h-[38px] w-full inline-flex items-center justify-center rounded-xl bg-midnight hover:bg-midnight-soft text-ivory text-xs font-bold px-3 transition-colors"
                    style={{ color: '#FFF8ED' }}
                  >
                    Open Shelter Details →
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
