import type { Location } from '@blanket-run/shared';
import { DomUtil } from 'leaflet';
import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { sampleField, surfaceColor, type Surface } from '../../lib/mapSurface';

export function CommandLayer({ locations, readings, mode }: {
  locations: Location[]; readings: ReadonlyMap<string, number>; mode: Surface;
}) {
  const map = useMap();
  useEffect(() => {
    const canvas = DomUtil.create('canvas', 'leaflet-zoom-hide', map.getPanes().overlayPane);
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText = 'position:absolute;pointer-events:none';
    function draw() {
      const { x: width, y: height } = map.getSize();
      if (!width || !height) return;
      DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0,0]));
      const step = 3;
      canvas.width = Math.ceil(width / step);
      canvas.height = Math.ceil(height / step);
      canvas.style.width = canvas.width * step + 'px';
      canvas.style.height = canvas.height * step + 'px';
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const radius = Math.min(260, Math.max(45, (mode === 'forecast' ? 152 : 86) * 2 ** (map.getZoom()-11)));
      const samples = locations.flatMap(loc => {
        const value = readings.get(loc.locationId);
        if (value === undefined) return [];
        const { x,y } = map.latLngToContainerPoint([loc.lat, loc.lng]);
        if (x < -radius || x > width + radius || y < -radius || y > height + radius) return [];
        return [{ x,y,value }];
      });
      const pixels = ctx.createImageData(canvas.width,canvas.height);
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          const cell = sampleField(samples,x*step,y*step,radius,mode);
          if (!cell) continue;
          const offset = (y*canvas.width+x)*4;
          pixels.data.set(surfaceColor(cell.value,mode),offset);
          pixels.data[offset+3] = 255*cell.alpha;
        }
      }
      ctx.putImageData(pixels,0,0);
    }
    draw();
    map.on('moveend resize',draw);
    return () => {
      map.off('moveend resize',draw);
      canvas.remove();
    };
  },[locations,readings,mode,map]);
  return null;
}
