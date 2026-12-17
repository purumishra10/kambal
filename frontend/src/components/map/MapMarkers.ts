import L from 'leaflet';

/** Pine-green donation box marker for Collection Points */
export function createCollectionPointIcon(selected = false): L.DivIcon {
  const size = selected ? 44 : 38;
  return L.divIcon({
    className: 'br-custom-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 4],
    popupAnchor: [0, -size + 6],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 6px rgba(20,40,63,0.32));">
        <svg viewBox="0 0 40 44" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 42C20 42 35 29.6 35 17.8C35 9.6 28.3 3 20 3C11.7 3 5 9.6 5 17.8C5 29.6 20 42 20 42Z" fill="#285C4D" stroke="#FFF8ED" stroke-width="${selected ? 3 : 2.2}"/>
          <rect x="12" y="13" width="16" height="11" rx="2.5" fill="#FFF8ED" stroke="#14283F" stroke-width="1.6"/>
          <path d="M12 16.5H28M20 13V24" stroke="#E8AE52" stroke-width="2"/>
          <path d="M14.5 13L12.5 10.5H18.5L20 13M25.5 13L27.5 10.5H21.5L20 13" stroke="#14283F" stroke-width="1.3" stroke-linejoin="round"/>
        </svg>
      </div>
    `,
  });
}

/** Golden-amber shelter marker, or animated cranberry-red urgent/cold-night marker */
export function createShelterIcon(opts: {
  isHighUrgency: boolean;
  isColdNight?: boolean;
  selected?: boolean;
}): L.DivIcon {
  const { isHighUrgency, isColdNight = false, selected = false } = opts;
  const size = selected ? 46 : 40;
  const fill = isHighUrgency || isColdNight ? '#B83A46' : '#E8AE52';
  const roofFill = isHighUrgency || isColdNight ? '#14283F' : '#14283F';
  const windowFill = '#E8AE52';

  const pulseRing =
    isHighUrgency || isColdNight
      ? `<span class="animate-urgent-ring" style="position:absolute;inset:3px;border-radius:9999px;background:rgba(184,58,70,0.45);pointer-events:none;"></span>`
      : '';

  return L.divIcon({
    className: 'br-custom-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 4],
    popupAnchor: [0, -size + 6],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 6px rgba(20,40,63,0.34));">
        ${pulseRing}
        <svg viewBox="0 0 40 44" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:relative;z-index:1;">
          <path d="M20 42C20 42 35 29.6 35 17.8C35 9.6 28.3 3 20 3C11.7 3 5 9.6 5 17.8C5 29.6 20 42 20 42Z" fill="${fill}" stroke="#FFF8ED" stroke-width="${selected ? 3 : 2.2}"/>
          <path d="M11 18L20 10.5L29 18H11Z" fill="${roofFill}"/>
          <rect x="13" y="17.5" width="14" height="9" rx="1.5" fill="#FFF8ED" stroke="#14283F" stroke-width="1.4"/>
          <rect x="18" y="20.5" width="4" height="6" rx="1" fill="${windowFill}" stroke="#14283F" stroke-width="1.2"/>
        </svg>
      </div>
    `,
  });
}
