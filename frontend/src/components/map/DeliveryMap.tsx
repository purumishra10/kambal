import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { divIcon, latLngBounds } from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import type { Location } from '@blanket-run/shared';
import type { Point } from '../../lib/route';
import { BlanketVan } from '../illustrations/WinterNeighborhoodScene';
import { createCollectionPointIcon, createShelterIcon } from './MapMarkers';

const hubPin = createCollectionPointIcon();
const shelterPin = createShelterIcon({isHighUrgency:false});

function Camera({ path, position, following }: {path: Point[]; position: Point; following: boolean}) {
  const map = useMap();
  useEffect(() => {
    const fit = (animate: boolean) => {
      map.invalidateSize({pan:false});
      const bounds = latLngBounds(path);
      const options = {padding: [58,64] as Point, maxZoom:14, duration:.85};
      if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        map.flyToBounds(bounds, options);
      else map.fitBounds(bounds, {...options,animate:false});
    };
    fit(true);
    let lastWidth = map.getSize().x;
    const observer = new ResizeObserver(([entry]) => {
      if (Math.abs(entry.contentRect.width - lastWidth) < 1) return;
      lastWidth = entry.contentRect.width;
      fit(false);
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map,path]);

  useEffect(() => {
    if (!following || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const p = map.latLngToContainerPoint(position);
    const size = map.getSize();
    if (p.x < 44 || p.x > size.x - 44 || p.y < 50 || p.y > size.y - 34) {
      map.panTo(position,{animate:true,duration:.65});
    }
  }, [map, position, following]);
  return null;
}

export default function DeliveryMap({ hub, target, path, position, passed, following }: {
  hub: Location; target?: Location; path: Point[]; position: Point; passed: Point[]; following: boolean;
}) {
  const reverse = target && target.lng < hub.lng;
  const mount = useMemo(() => document.createElement('div'), []);
  const van = useMemo(() => divIcon({
    className: 'route-van', iconSize:[56,42], iconAnchor:[28,12],
    html:mount,
  }),[mount]);
  return <MapContainer className="delivery-map" center={[hub.lat,hub.lng]} zoom={12} scrollWheelZoom={false}>
    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
    <Camera path={path} position={position} following={following}/>
    <Polyline positions={path} pathOptions={{color:'#fff8df',weight:9,opacity:.95}}/>
    <Polyline positions={path} pathOptions={{color:'#335385',weight:5,dashArray:'7 9'}}/>
    <Polyline positions={passed} pathOptions={{color:'#008363',weight:6}}/>
    <Marker position={[hub.lat,hub.lng]} icon={hubPin} title={hub.name} alt={hub.name}>
      <Tooltip direction="top" offset={[0,-40]}>{hub.name}</Tooltip>
    </Marker>
    {target && <Marker position={[target.lat,target.lng]} icon={shelterPin} title={target.name} alt={target.name}>
      <Tooltip direction="top" offset={[0,-40]}>{target.name}</Tooltip>
    </Marker>}
    {createPortal(<svg viewBox="-76 -90 152 106" width="56" height="42" aria-hidden="true">
      <g transform={reverse ? 'scale(-1 1)' : undefined}><BlanketVan/></g>
    </svg>, mount)}
    <Marker position={position} icon={van} zIndexOffset={900} title="Simulated delivery van" alt="Simulated delivery van"/>
  </MapContainer>;
}
