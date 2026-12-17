import type { Category } from '@blanket-run/shared';

interface IllustrationProps {
  className?: string;
}

/** Folded winter wool blankets tied with warm golden twine */
export function BlanketIllustration({ className = 'w-12 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Bottom blanket layer - Cranberry */}
      <rect
        x="8"
        y="38"
        width="48"
        height="14"
        rx="6"
        fill="#B83A46"
        stroke="#14283F"
        strokeWidth="2.2"
      />
      <path d="M16 38V52M48 38V52" stroke="#942A35" strokeWidth="2" />
      <path d="M10 45H54" stroke="#E8AE52" strokeWidth="1.8" strokeDasharray="4 4" />
      {/* Middle blanket layer - Pine */}
      <rect
        x="10"
        y="25"
        width="44"
        height="14"
        rx="6"
        fill="#285C4D"
        stroke="#14283F"
        strokeWidth="2.2"
      />
      <path d="M14 32H50" stroke="#DCECF5" strokeWidth="1.8" strokeDasharray="3 4" />
      {/* Top folded blanket - Warm Ivory with plaid stripes */}
      <rect
        x="12"
        y="13"
        width="40"
        height="13"
        rx="5.5"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="2.2"
      />
      <path d="M22 13V26M42 13V26" stroke="#B83A46" strokeWidth="1.8" opacity="0.65" />
      {/* Cozy twine ribbon & bow */}
      <rect x="29" y="12" width="6" height="41" rx="2" fill="#E8AE52" stroke="#14283F" strokeWidth="1.8" />
      <path
        d="M32 12C29 7 22 7 24 11C25 13 30 13 32 12ZM32 12C35 7 42 7 40 11C39 13 34 13 32 12Z"
        fill="#E8AE52"
        stroke="#14283F"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Fringe tassels */}
      <path d="M8 42H5M8 46H4M8 50H5" stroke="#14283F" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Quilted winter puffer jacket with fur-trimmed hood */
export function JacketIllustration({ className = 'w-12 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Hood */}
      <path
        d="M22 15C22 9.5 42 9.5 42 15L40 21H24L22 15Z"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Sleeves */}
      <path
        d="M21 20L10 34L15 41L22 33V20Z"
        fill="#1F3A57"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M43 20L54 34L49 41L42 33V20Z"
        fill="#1F3A57"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Main coat body */}
      <rect
        x="20"
        y="19"
        width="24"
        height="34"
        rx="5"
        fill="#285C4D"
        stroke="#14283F"
        strokeWidth="2.2"
      />
      {/* Quilted stitching */}
      <path d="M21 29H43M21 38H43M21 46H43" stroke="#1D463A" strokeWidth="1.8" />
      {/* Center zipper & collar */}
      <path d="M32 19V53" stroke="#E8AE52" strokeWidth="2.2" />
      <circle cx="32" cy="24" r="1.6" fill="#FFF8ED" />
      {/* Warm pockets */}
      <rect x="23" y="40" width="6" height="6" rx="1.5" fill="#E8AE52" stroke="#14283F" strokeWidth="1.5" />
      <rect x="35" y="40" width="6" height="6" rx="1.5" fill="#E8AE52" stroke="#14283F" strokeWidth="1.5" />
    </svg>
  );
}

/** Cozy knit winter sweater with Nordic chevron motif */
export function SweaterIllustration({ className = 'w-12 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Left & right sleeves */}
      <path
        d="M20 20L9 35L15 41L21 33"
        fill="#B83A46"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M44 20L55 35L49 41L43 33"
        fill="#B83A46"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Main knit body */}
      <rect
        x="19"
        y="18"
        width="26"
        height="35"
        rx="5"
        fill="#B83A46"
        stroke="#14283F"
        strokeWidth="2.2"
      />
      {/* Ribbed collar */}
      <path
        d="M25 18C27 23 37 23 39 18"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Nordic Fair-Isle stripe */}
      <rect x="20" y="27" width="24" height="8" fill="#FFF8ED" />
      <path
        d="M21 31L24.5 28L28 31L31.5 28L35 31L38.5 28L43 31"
        stroke="#14283F"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Ribbed bottom hem */}
      <rect x="19" y="47" width="26" height="6" rx="2" fill="#E8AE52" stroke="#14283F" strokeWidth="2" />
    </svg>
  );
}

/** Pair of striped thermal woollen winter socks */
export function SocksIllustration({ className = 'w-12 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Back sock */}
      <path
        d="M34 12H47V34L54 41C56.5 43.5 55.5 48 52 50C48.5 52 44.5 51 42 48.5L34 40V12Z"
        fill="#DCECF5"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M35 18H46M35 23H46" stroke="#285C4D" strokeWidth="2.2" />
      {/* Front sock */}
      <path
        d="M17 15H30V37L23 44C20.5 46.5 21.5 51 25 53C28.5 55 32.5 54 35 51.5L43 43.5"
        fill="#FFF8ED"
      />
      <path
        d="M16 15H29V37L21 44C18 46.5 18.5 51 22 53C25.5 55 29.5 54 32.5 51L41 42.5C42.5 41 42 38 40 36.5L29 31V15Z"
        fill="#E8AE52"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <rect x="16" y="15" width="13" height="6" rx="2" fill="#FFF8ED" stroke="#14283F" strokeWidth="2" />
      <path d="M17 26H28" stroke="#B83A46" strokeWidth="2.4" />
      {/* Heel & toe patches */}
      <path d="M21 44C24 45 26 48 25 52" stroke="#B83A46" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** Knitted woollen cap with pom-pom and scarf accent */
export function WoollenCapIllustration({ className = 'w-12 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Scarf tail behind */}
      <path
        d="M14 44H50C52 44 53 46 53 48V52C53 54 51 55 49 55H40V49H14C11.8 49 10 47.2 10 45V44H14Z"
        fill="#285C4D"
        stroke="#14283F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M44 55V58M48 55V58" stroke="#14283F" strokeWidth="1.8" strokeLinecap="round" />
      {/* Pom-pom */}
      <circle cx="32" cy="13" r="6" fill="#E8AE52" stroke="#14283F" strokeWidth="2.2" />
      {/* Beanie dome */}
      <path
        d="M14 37C14 24.5 22 18 32 18C42 18 50 24.5 50 37H14Z"
        fill="#B83A46"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Knit pattern */}
      <path
        d="M18 31L22.5 27L27 31L32 27L37 31L41.5 27L46 31"
        stroke="#FFF8ED"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Folded ribbed cuff */}
      <rect
        x="12"
        y="35"
        width="40"
        height="10"
        rx="4.5"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="2.2"
      />
      <path d="M20 35V45M28 35V45M36 35V45M44 35V45" stroke="#14283F" strokeWidth="1.6" opacity="0.45" />
    </svg>
  );
}

export function CategoryIllustration({
  category,
  className = 'w-11 h-11',
}: {
  category: Category;
  className?: string;
}) {
  switch (category) {
    case 'BLANKET':
      return <BlanketIllustration className={className} />;
    case 'JACKET':
      return <JacketIllustration className={className} />;
    case 'SWEATER':
      return <SweaterIllustration className={className} />;
    case 'SOCKS':
      return <SocksIllustration className={className} />;
    case 'WOOLLEN_CAP':
      return <WoollenCapIllustration className={className} />;
  }
}

/** Community donation box with folded winter goods peeking out */
export function DonationBoxIllustration({ className = 'w-12 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Folded garments peeking out of box */}
      <rect x="17" y="13" width="16" height="14" rx="4" fill="#B83A46" stroke="#14283F" strokeWidth="2" />
      <rect x="30" y="15" width="17" height="13" rx="4" fill="#E8AE52" stroke="#14283F" strokeWidth="2" />
      {/* Box body */}
      <rect
        x="11"
        y="25"
        width="42"
        height="29"
        rx="5"
        fill="#285C4D"
        stroke="#14283F"
        strokeWidth="2.2"
      />
      {/* Open top flaps */}
      <path
        d="M11 26L6 19L19 21L21 26H11Z"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M53 26L58 19L45 21L43 26H53Z"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Heart warmth emblem on crate */}
      <path
        d="M32 45C32 45 23 39.8 23 34.8C23 32.3 25 30.5 27.3 30.5C29.1 30.5 30.7 31.5 32 33C33.3 31.5 34.9 30.5 36.7 30.5C39 30.5 41 32.3 41 34.8C41 39.8 32 45 32 45Z"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Snow-covered winter night shelter with glowing golden windows */
export function ShelterHouseIllustration({ className = 'w-12 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Chimney & gentle smoke */}
      <rect x="42" y="13" width="7" height="13" rx="1.5" fill="#B83A46" stroke="#14283F" strokeWidth="2" />
      <path
        d="M45.5 10C45.5 7.5 48.5 7 49 4.5"
        stroke="#DCECF5"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* House walls */}
      <rect
        x="14"
        y="28"
        width="36"
        height="26"
        rx="3"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="2.2"
      />
      {/* Snow-covered pitched roof */}
      <path
        d="M8 31L32 13L56 31H8Z"
        fill="#14283F"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M11 29.5L32 13.5L53 29.5C50 32.5 45 31 42 29C38.5 32 34.5 31 32 29C29 31.5 25 31.5 22 29C19 31.5 14 32 11 29.5Z"
        fill="#DCECF5"
        stroke="#14283F"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Warm doorway */}
      <path
        d="M27 54V41C27 38.8 28.8 37 31 37H33C35.2 37 37 38.8 37 41V54H27Z"
        fill="#285C4D"
        stroke="#14283F"
        strokeWidth="2"
      />
      {/* Glowing windows */}
      <rect x="18" y="36" width="6" height="7" rx="1.5" fill="#E8AE52" stroke="#14283F" strokeWidth="1.6" />
      <rect x="40" y="36" width="6" height="7" rx="1.5" fill="#E8AE52" stroke="#14283F" strokeWidth="1.6" />
      {/* Snow ground */}
      <path d="M8 54H56" stroke="#14283F" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** Snow-dusted winter pine tree */
export function PineTreeIllustration({ className = 'w-10 h-10' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 48 56" fill="none" className={className} aria-hidden="true">
      <rect x="20.5" y="42" width="7" height="10" rx="1.5" fill="#5A3E2B" stroke="#14283F" strokeWidth="2" />
      <path d="M9 43L24 24L39 43H9Z" fill="#285C4D" stroke="#14283F" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 32L24 15L36 32H12Z" fill="#285C4D" stroke="#14283F" strokeWidth="2" strokeLinejoin="round" />
      <path d="M16 21L24 7L32 21H16Z" fill="#285C4D" stroke="#14283F" strokeWidth="2" strokeLinejoin="round" />
      {/* Snow cap */}
      <path d="M19.5 15L24 7L28.5 15C26.5 16.5 24 15.2 24 15.2C24 15.2 21.5 16.5 19.5 15Z" fill="#DCECF5" />
    </svg>
  );
}

/** Handcrafted winter delivery van carrying bundled warmth */
export function DeliveryVanIllustration({ className = 'w-12 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Roof rack with folded blankets */}
      <rect x="13" y="16" width="21" height="7" rx="3" fill="#B83A46" stroke="#14283F" strokeWidth="2" />
      <path d="M19 16V23M28 16V23" stroke="#E8AE52" strokeWidth="2" />
      {/* Van cargo body */}
      <path
        d="M8 25C8 23.3 9.3 22 11 22H39V44H8V25Z"
        fill="#285C4D"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Cab */}
      <path
        d="M39 26H49.5L56 35V44H39V26Z"
        fill="#FFF8ED"
        stroke="#14283F"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Cab window */}
      <path d="M42 29H48.5L52.5 34.5H42V29Z" fill="#DCECF5" stroke="#14283F" strokeWidth="1.8" />
      {/* Warm headlight glow */}
      <circle cx="55.5" cy="39.5" r="2.2" fill="#E8AE52" stroke="#14283F" strokeWidth="1.4" />
      {/* Emblem stripe */}
      <path d="M12 33H35" stroke="#E8AE52" strokeWidth="2.5" strokeLinecap="round" />
      {/* Wheels */}
      <circle cx="19" cy="45" r="5.5" fill="#14283F" stroke="#FFF8ED" strokeWidth="2" />
      <circle cx="47" cy="45" r="5.5" fill="#14283F" stroke="#FFF8ED" strokeWidth="2" />
      <circle cx="19" cy="45" r="1.8" fill="#E8AE52" />
      <circle cx="47" cy="45" r="1.8" fill="#E8AE52" />
    </svg>
  );
}

/** Vintage winter street lamp casting warm amber glow */
export function StreetLampIllustration({ className = 'w-8 h-12' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 36 56" fill="none" className={className} aria-hidden="true">
      <circle cx="18" cy="14" r="11" fill="#E8AE52" opacity="0.28" className="animate-lantern" />
      <path d="M18 22V52M12 52H24" stroke="#14283F" strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M12 10H24L22 21H14L12 10Z"
        fill="#E8AE52"
        stroke="#14283F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M10 10L18 4L26 10H10Z" fill="#14283F" />
    </svg>
  );
}

/** Crisp 6-point winter snowflake */
export function SnowflakeIcon({ className = 'w-4 h-4' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17M9.5 4.5L12 7L14.5 4.5M9.5 19.5L12 17L14.5 19.5M4.5 10.5L7.5 9.5L6.5 6.5M19.5 13.5L16.5 14.5L17.5 17.5M17.5 6.5L16.5 9.5L19.5 10.5M6.5 17.5L7.5 14.5L4.5 13.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Decorative warm fairy lights garland */
export function FestiveLightsGarland({ className = 'w-full h-7' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 400 32" preserveAspectRatio="none" fill="none" className={className} aria-hidden="true">
      <path
        d="M0 4 Q50 22 100 6 Q150 22 200 6 Q250 22 300 6 Q350 22 400 4"
        stroke="#DCECF5"
        strokeOpacity="0.45"
        strokeWidth="1.5"
        fill="none"
      />
      {[
        { cx: 34, cy: 14, c: '#E8AE52' },
        { cx: 68, cy: 14, c: '#FFF8ED' },
        { cx: 134, cy: 15, c: '#E8AE52' },
        { cx: 168, cy: 14, c: '#B83A46' },
        { cx: 234, cy: 15, c: '#E8AE52' },
        { cx: 268, cy: 14, c: '#FFF8ED' },
        { cx: 334, cy: 15, c: '#E8AE52' },
        { cx: 368, cy: 13, c: '#B83A46' },
      ].map((bulb, i) => (
        <g key={i} className="animate-lantern" style={{ animationDelay: `${i * 0.4}s` }}>
          <circle cx={bulb.cx} cy={bulb.cy} r="6.5" fill={bulb.c} opacity="0.22" />
          <circle cx={bulb.cx} cy={bulb.cy} r="3" fill={bulb.c} />
        </g>
      ))}
    </svg>
  );
}

/* Crisp handcrafted UI micro-icons (no emojis) */
export function BellSvg({ className = 'w-5 h-5' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M15 17H20L18.6 15.6C18.2 15.2 18 14.7 18 14.2V11C18 7.7 15.3 5 12 5C8.7 5 6 7.7 6 11V14.2C6 14.7 5.8 15.2 5.4 15.6L4 17H9M15 17V18C15 19.7 13.7 21 12 21C10.3 21 9 19.7 9 18V17M15 17H9"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MapPinSvg({ className = 'w-4 h-4' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 21C12 21 18.5 15.4 18.5 10.2C18.5 6.5 15.6 3.5 12 3.5C8.4 3.5 5.5 6.5 5.5 10.2C5.5 15.4 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

export function ClockSvg({ className = 'w-4 h-4' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <path d="M12 7.5V12L15 14" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function CameraSvg({ className = 'w-4 h-4' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 8.5C4 7.4 4.9 6.5 6 6.5H8.2L9.7 4.5H14.3L15.8 6.5H18C19.1 6.5 20 7.4 20 8.5V17.5C20 18.6 19.1 19.5 18 19.5H6C4.9 19.5 4 18.6 4 17.5V8.5Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="3.2" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

export function AlertBeaconSvg({ className = 'w-5 h-5' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3.5L21 19.5H3L12 3.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 9.5V13.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="16.7" r="1.1" fill="currentColor" />
    </svg>
  );
}

export function CheckRibbonSvg({ className = 'w-5 h-5' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path
        d="M8.5 12.3L10.8 14.6L15.8 9.6"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RouteCompassSvg({ className = 'w-5 h-5' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M15.6 8.4L13.6 13.6L8.4 15.6L10.4 10.4L15.6 8.4Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
