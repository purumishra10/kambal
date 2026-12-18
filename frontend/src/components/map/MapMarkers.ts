import L from 'leaflet';

/** Pine-green donation box marker for Collection Points */
export function createCollectionPointIcon(selected = false): L.DivIcon {
  const size = selected ? 54 : 46;
  return L.divIcon({
    className: selected ? 'br-custom-marker selected-pin' : 'br-custom-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 4],
    popupAnchor: [0, -size + 6],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 6px rgba(20,40,63,0.32));">
        <svg viewBox="0 0 40 44" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 42C20 42 35 29.6 35 17.8C35 9.6 28.3 3 20 3C11.7 3 5 9.6 5 17.8C5 29.6 20 42 20 42Z" fill="#285C4D" stroke="#FFF8ED" stroke-width="${selected ? 3 : 2.2}"/>
          <rect x="10" y="15" width="20" height="12" rx="2" fill="#ffe6b5"/>
          <path fill="#d74a44" d="M10 15h20v4H10zM18 15h4v12h-4z"/>
          <path stroke="#ffca64" stroke-width="2.5" d="M20 15C8 3 8 19 20 15S29 3 20 15Z"/>
        </svg>
      </div>
    `,
  });
}

/** Golden-amber shelter marker, or animated cranberry-red urgent/cold-night marker */
export function createShelterIcon(opts: {
  isHighUrgency: boolean;
  isColdNight?: boolean;
  weather?: 'WATCH' | 'COLD_NIGHT';
  selected?: boolean;
}): L.DivIcon {
  const { isHighUrgency, isColdNight = false, selected = false } = opts;
  const size = selected ? 54 : 46;
  const fill = isHighUrgency || isColdNight ? '#B83A46' : '#E8AE52';

  const weatherBadge = opts.weather
    ? `<span aria-hidden="true" style="position:absolute;right:-6px;top:0;z-index:2;background:#14283f;color:#fff8ed;border-radius:50%;border:1px solid white;width:22px;line-height:20px;text-align:center;font-size:14px;font-weight:bold">${opts.weather === 'WATCH' ? 'W' : '❄'}</span>`
    : '';
  const pulseRing =
    isHighUrgency || isColdNight
      ? `<span class="animate-urgent-ring" style="position:absolute;inset:3px;border-radius:9999px;background:rgba(184,58,70,0.45);pointer-events:none;"></span>`
      : '';

  return L.divIcon({
    className: selected ? 'br-custom-marker selected-pin' : 'br-custom-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 4],
    popupAnchor: [0, -size + 6],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 6px rgba(20,40,63,0.34));">
        ${pulseRing}${weatherBadge}
        <svg viewBox="0 0 40 44" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:relative;z-index:1;">
          <path d="M20 42C20 42 35 29.6 35 17.8C35 9.6 28.3 3 20 3C11.7 3 5 9.6 5 17.8C5 29.6 20 42 20 42Z" fill="${fill}" stroke="#FFF8ED" stroke-width="${selected ? 3 : 2.2}"/>
          <path fill="#fff9e6" stroke="#20384d" stroke-width="1.2" d="M10 26V17L20 8l10 9v9Z"/>
          <path d="M8 18L20 7l12 11M26 12V8" stroke="#223349" stroke-width="3" stroke-linejoin="round"/>
          <path stroke="#fffcf4" stroke-width="2" d="M8 16L20 5l12 11"/>
          <path fill="#285c4d" d="M17 26v-7h6v7Z"/>
          <path stroke="#ff9e3c" stroke-width="3" d="M14 19v4m12-4v4M20 12v4"/>
        </svg>
      </div>
    `,
  });
}
