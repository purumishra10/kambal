import { FestiveLightsGarland } from './WinterIcons';

export function WinterNeighborhoodScene({ surgeActive = false }: { surgeActive?: boolean }) {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-frost/20 bg-midnight-deep">
      <svg
        viewBox="0 0 680 260"
        fill="none"
        className="w-full h-auto block"
        role="img"
        aria-label="Handcrafted winter neighborhood showing snow-covered shelters, a community collection point, pine trees, and glowing street lamps"
      >
        <defs>
          <linearGradient id="winterSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={surgeActive ? '#0B1E33' : '#102338'} />
            <stop offset="65%" stopColor={surgeActive ? '#173A5C' : '#193552'} />
            <stop offset="100%" stopColor={surgeActive ? '#265075' : '#244666'} />
          </linearGradient>
          <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF8ED" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFF8ED" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lampHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E8AE52" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#E8AE52" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="windowGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF8ED" />
            <stop offset="100%" stopColor="#E8AE52" />
          </radialGradient>
        </defs>

        {/* Night sky */}
        <rect width="680" height="260" fill="url(#winterSky)" />

        {/* Winter crescent moon & soft halo */}
        <circle cx="578" cy="52" r="42" fill="url(#moonGlow)" />
        <path
          d="M584 34C573.5 34.5 565 43.2 565 54C565 65 574 74 585 74C590.5 74 595.4 71.8 599 68.2C595.8 69.2 592.3 69.2 588.8 68C580.6 65.2 576 56.4 578.4 48C579.9 42.7 583.5 38.4 588 36C586.7 34.7 585.4 34 584 34Z"
          fill="#FFF8ED"
        />

        {/* Subtle twinkling stars */}
        {[
          [56, 36, 1.8],
          [118, 24, 1.4],
          [192, 48, 1.9],
          [268, 28, 1.4],
          [344, 42, 2.1],
          [428, 25, 1.6],
          [495, 44, 1.8],
          [636, 30, 1.5],
          [88, 72, 1.2],
          [312, 74, 1.3],
        ].map(([cx, cy, r], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={r}
            fill="#FFF8ED"
            opacity="0.72"
            className="animate-lantern"
            style={{ animationDelay: `${idx * 0.35}s` }}
          />
        ))}

        {/* Distant snow hills */}
        <path
          d="M0 198 Q120 144 250 176 T510 168 T680 184 V260 H0 Z"
          fill={surgeActive ? '#224565' : '#1E3C5A'}
        />
        <path
          d="M0 212 Q180 178 350 202 T680 196 V260 H0 Z"
          fill="#DCECF5"
          opacity="0.92"
        />
        <path
          d="M0 226 Q220 208 420 224 T680 216 V260 H0 Z"
          fill="#FFF8ED"
        />

        {/* Background evergreen pines */}
        {[
          { x: 34, y: 148, s: 0.9 },
          { x: 64, y: 156, s: 0.72 },
          { x: 244, y: 150, s: 0.85 },
          { x: 438, y: 146, s: 0.92 },
          { x: 618, y: 148, s: 0.95 },
          { x: 646, y: 162, s: 0.72 },
        ].map((t, i) => (
          <g key={i} transform={`translate(${t.x}, ${t.y}) scale(${t.s})`}>
            <rect x="13" y="42" width="6" height="12" fill="#14283F" />
            <path d="M16 0L31 24H1L16 0Z" fill="#285C4D" stroke="#14283F" strokeWidth="1.5" />
            <path d="M16 14L33 38H-1L16 14Z" fill="#1D463A" stroke="#14283F" strokeWidth="1.5" />
            <path d="M16 0L22 10C19 11.5 16 10 16 10C16 10 13 11.5 10 10L16 0Z" fill="#DCECF5" />
          </g>
        ))}

        {/* LEFT BUILDING: Community Collection Point (Pine Green Hub) */}
        <g transform="translate(96, 120)">
          {/* Building body */}
          <rect x="12" y="28" width="108" height="68" rx="4" fill="#FFF8ED" stroke="#14283F" strokeWidth="2.4" />
          {/* Awning stripe */}
          <path d="M8 28L66 2L124 28H8Z" fill="#285C4D" stroke="#14283F" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Snow eaves */}
          <path
            d="M12 26L66 2L120 26C114 31 106 30 98 27C90 31 82 31 74 27C66 31 58 31 50 27C42 31 34 31 26 27C20 30 15 30 12 26Z"
            fill="#DCECF5"
            stroke="#14283F"
            strokeWidth="1.6"
          />
          {/* Hub signpost */}
          <rect x="34" y="34" width="64" height="14" rx="4" fill="#285C4D" />
          <text x="66" y="44" textAnchor="middle" fill="#FFF8ED" fontSize="8" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            DONATION HUB
          </text>
          {/* Warm glowing shopfront windows */}
          <rect x="22" y="55" width="24" height="24" rx="3" fill="url(#windowGlow)" stroke="#14283F" strokeWidth="2" />
          <path d="M34 55V79M22 67H46" stroke="#14283F" strokeWidth="1.4" />
          {/* Open doorway with stacked bundles */}
          <rect x="55" y="54" width="24" height="42" rx="3" fill="#14283F" />
          <rect x="59" y="76" width="16" height="8" rx="2" fill="#B83A46" />
          <rect x="60" y="68" width="14" height="7" rx="2" fill="#E8AE52" />
          {/* Right window */}
          <rect x="86" y="55" width="24" height="24" rx="3" fill="url(#windowGlow)" stroke="#14283F" strokeWidth="2" />
          <path d="M98 55V79M86 67H110" stroke="#14283F" strokeWidth="1.4" />
        </g>

        {/* CENTER STREET LAMP */}
        <g transform="translate(274, 134)">
          <circle cx="16" cy="18" r="26" fill="url(#lampHalo)" className="animate-lantern" />
          <path d="M16 24V86M10 86H22" stroke="#14283F" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M10 12H22L20 23H12L10 12Z" fill="#E8AE52" stroke="#14283F" strokeWidth="1.8" />
          <path d="M8 12L16 6L24 12H8Z" fill="#14283F" />
        </g>

        {/* CENTER-RIGHT BUILDING: Warm Night Shelter */}
        <g transform="translate(308, 106)">
          {/* Chimney + cozy smoke */}
          <rect x="104" y="10" width="14" height="26" rx="2" fill="#B83A46" stroke="#14283F" strokeWidth="2" />
          <path
            d="M111 6C111 0 118 -1 120 -6"
            stroke="#DCECF5"
            strokeOpacity="0.6"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Main shelter walls */}
          <rect x="14" y="38" width="122" height="72" rx="4" fill="#FFF8ED" stroke="#14283F" strokeWidth="2.4" />
          {/* Roof */}
          <path d="M6 40L75 4L144 40H6Z" fill="#B83A46" stroke="#14283F" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Thick winter snow roof */}
          <path
            d="M10 38L75 5L140 38C132 44 122 42 114 38C105 43 96 42 88 38C80 43 70 43 62 38C54 43 44 43 36 38C28 43 18 43 10 38Z"
            fill="#DCECF5"
            stroke="#14283F"
            strokeWidth="1.6"
          />
          {/* Attic round lantern window */}
          <circle cx="75" cy="28" r="7" fill="url(#windowGlow)" stroke="#14283F" strokeWidth="1.8" />
          {/* Shelter banner */}
          <rect x="40" y="45" width="70" height="14" rx="4" fill="#B83A46" />
          <text x="75" y="55" textAnchor="middle" fill="#FFF8ED" fontSize="8" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
            NIGHT SHELTER
          </text>
          {/* Glowing windows row */}
          <rect x="24" y="66" width="22" height="24" rx="3" fill="url(#windowGlow)" stroke="#14283F" strokeWidth="2" />
          <path d="M35 66V90M24 78H46" stroke="#14283F" strokeWidth="1.4" />
          {/* Arched warm entrance */}
          <path
            d="M61 110V76C61 68.3 67.3 62 75 62C82.7 62 89 68.3 89 76V110H61Z"
            fill="#285C4D"
            stroke="#14283F"
            strokeWidth="2.2"
          />
          <circle cx="83" cy="88" r="2" fill="#E8AE52" />
          <rect x="104" y="66" width="22" height="24" rx="3" fill="url(#windowGlow)" stroke="#14283F" strokeWidth="2" />
          <path d="M115 66V90M104 78H126" stroke="#14283F" strokeWidth="1.4" />
        </g>

        {/* RIGHT COZY COTTAGE SHELTER */}
        <g transform="translate(494, 134)">
          <rect x="12" y="26" width="84" height="56" rx="4" fill="#FFF8ED" stroke="#14283F" strokeWidth="2.2" />
          <path d="M6 28L54 4L102 28H6Z" fill="#1F3A57" stroke="#14283F" strokeWidth="2.2" strokeLinejoin="round" />
          <path
            d="M9 26.5L54 5L99 26.5C92 31 84 30 76 26.5C68 30.5 60 30.5 54 26.5C47 30.5 39 30.5 32 26.5C24 30 16 30.5 9 26.5Z"
            fill="#DCECF5"
            stroke="#14283F"
            strokeWidth="1.5"
          />
          <rect x="24" y="42" width="18" height="20" rx="2.5" fill="url(#windowGlow)" stroke="#14283F" strokeWidth="1.8" />
          <rect x="66" y="42" width="18" height="20" rx="2.5" fill="url(#windowGlow)" stroke="#14283F" strokeWidth="1.8" />
          <rect x="47" y="52" width="14" height="30" rx="2" fill="#B83A46" stroke="#14283F" strokeWidth="1.8" />
        </g>

        {/* Winding snowy delivery path + little winter delivery van */}
        <path
          d="M162 218 C220 226 264 242 368 232 C456 224 510 236 568 222"
          stroke="#DCECF5"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M162 218 C220 226 264 242 368 232 C456 224 510 236 568 222"
          stroke="#E8AE52"
          strokeWidth="2"
          strokeDasharray="6 7"
          strokeLinecap="round"
        />

        {/* Mini delivery van on the snowy road */}
        <g transform="translate(226, 198)">
          {/* Headlight beam */}
          <path d="M48 22L72 16V28L48 24Z" fill="#E8AE52" opacity="0.32" />
          {/* Bundles on roof */}
          <rect x="8" y="3" width="18" height="6" rx="2.5" fill="#B83A46" stroke="#14283F" strokeWidth="1.6" />
          {/* Van body */}
          <rect x="4" y="9" width="28" height="17" rx="3" fill="#285C4D" stroke="#14283F" strokeWidth="1.8" />
          <path d="M32 12H42L47 19V26H32V12Z" fill="#FFF8ED" stroke="#14283F" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M34.5 14H41L44 18.5H34.5V14Z" fill="#DCECF5" />
          <circle cx="13" cy="27" r="4" fill="#14283F" stroke="#FFF8ED" strokeWidth="1.5" />
          <circle cx="39" cy="27" r="4" fill="#14283F" stroke="#FFF8ED" strokeWidth="1.5" />
        </g>
      </svg>

      {/* Subtle warm fairy lights draped across top edge */}
      <div className="pointer-events-none absolute top-0 inset-x-0">
        <FestiveLightsGarland className="w-full h-6 opacity-90" />
      </div>
    </div>
  );
}
