import type { Category } from '@blanket-run/shared';

interface IllustrationProps {
  className?: string;
}

function FairIsle({count=5}:{count?:number}){
  return <g fill="#fff4da">{Array.from({length:count},(_,i)=><path key={i} transform={`translate(${i*16})`} d="M0-7l3 4 4 3-4 3-3 4-3-4-4-3 4-3Zm0 4-3 3 3 3 3-3Z" fillRule="evenodd"/>)}</g>;
}

export function Bow(){
  return <g className="bow">
    <path fill="#b82c44" d="M0 0l-25 22 11-2 2 9L1 3l17 23 1-9 12 2Z"/>
    <path d="M0 0C-38-45-44 13 0 0C45 11 34-43 0 0Z" stroke="#eb4d4a" strokeWidth="7" fill="none"/>
    <circle r="7" fill="#a02e3f"/>
  </g>;
}

function Goods({category}:{category:Category}){
  switch(category){
    case 'BLANKET': return <g transform="rotate(-5 80 70)">
      {['#156764','#d86b4e','#ffd391'].map((c,i)=><g key={c} transform={`translate(${20+3*i} ${82-23*i})`}>
        <rect width={119-6*i} height="26" rx="11" fill={c}/>
        <path stroke="#432346" strokeWidth="4" opacity=".27" strokeLinecap="round" fill="none" d={`M${107-6*i} 14H15Q6 14 10 20`}/>
        <path stroke="#fff3d3" strokeWidth="2" strokeDasharray="4 3" d={`M7 6H${110-6*i}`}/>
        {i===2&&<path fill="#b34c48" d="M11 0h17v24H11ZM77 0h16v24H77Z" opacity=".72"/>}
        {i===0&&<g transform="translate(18 14)"><FairIsle count={6}/></g>}
      </g>)}
      <path fill="#ac2a3d" d="M73 35h14v73H73Z"/><path fill="#fc6455" d="M73 35h5v73h-5Z"/>
      <g transform="translate(80 33)"><Bow/></g>
    </g>;
    case 'JACKET': return <>
      <path stroke="#805141" strokeLinecap="round" strokeWidth="7" d="M12 13h136"/>
      {[['#dc8442','#904538'],['#327972','#1a454b']].map(([c,d],i)=><g key={i} transform={`translate(${48+61*i} 40) rotate(${i?6:-6})`}>
        <path fill="none" stroke="#563f43" strokeWidth="3" d="M0-7v-11a6 6 0 1 0-6-7"/>
        <path fill={d} d="M-16-5Q-35-1-40 48l15 4 7-27v41h38V26l6 26 15-5Q34 0 16-5Z"/>
        <path fill={c} d="M-18-4L-26 55Q-25 65 0 62Q27 65 25 56L18-4Z"/>
        <path stroke={d} strokeWidth="2" fill="none" d="M-20 15q20 6 40 0M-22 29q22 6 44 0M-22 44q22 6 44 0"/>
        <path stroke="#ffd394" strokeWidth="3" d="M0 6v56m-18-11 8-10m28 10-8-10"/>
        <path stroke="#ffeace" strokeWidth="10" strokeLinecap="round" fill={d} d="M-17-5Q-14-22 0-14Q18-21 17-4L0 7Z"/>
      </g>)}
    </>;
    case 'SWEATER':return <g transform="rotate(5 80 70)">
      <rect x="22" y="83" width="120" height="24" rx="10" fill="#2a6666"/>
      <path stroke="#8bb8a8" strokeWidth="10" strokeDasharray="2 4" d="M32 97h100"/>
      <rect x="26" y="66" width="110" height="23" rx="10" fill="#ffbb66"/>
      <path fill="#bd3d4c" d="M30 72V33q0-10 27-11h46q25 1 26 13v37q-42 8-99 0"/>
      <path fill="#852f45" d="M55 18h49Q79 54 55 18"/>
      <path stroke="#f27561" strokeWidth="10" fill="none" d="M55 18q24 34 49 0"/>
      <path stroke="#ffdda4" strokeWidth="3" d="M31 46h97M31 66h97" strokeDasharray="4 3"/>
      <g transform="translate(40 56)"><FairIsle count={6}/></g>
      <path fill="#9b3044" d="M31 33l23 40-28-2Zm97 0-20 40h24Z"/>
    </g>;
    case 'SOCKS':return <>{['#256762','#c83f4b'].map((c,i)=><g key={c} transform={`translate(${48+i*51} ${19-i*5}) rotate(${i?-12:8})`}>
      <path d="M0 0h37v59L11 85Q-5 104-18 89Q-30 76 0 55Z" fill={c}/>
      <path fill="#ffbe61" d="M37 46q-19 4-13 27l13-14ZM-10 65q20 5 14 27-27 9-26-10Z"/>
      <path fill="none" stroke="#fff2d8" strokeWidth="4" d="M0 18h37M0 42h37M-3 57l16 18"/>
      <g transform="translate(10 30)"><FairIsle count={2}/></g>
      <rect x="-5" y="-5" width="47" height="17" rx="5" fill="#ffedcc"/>
      <path stroke="#deb489" strokeDasharray="2 3" strokeWidth="11" d="M0 3h38"/>
    </g>)}</>;
    case 'WOOLLEN_CAP':return <g transform="rotate(-9 80 70)">
      <path fill="#b5364d" d="M30 92Q28 28 80 25Q130 28 130 92Z"/>
      <path fill="#e35659" d="M50 89Q46 31 80 25Q112 32 110 89Z"/>
      <path fill="none" stroke="#f9b975" strokeWidth="4" d="M39 56h82M33 78h94"/>
      <g transform="translate(48 67)"><FairIsle/></g>
      <rect x="23" y="82" width="114" height="26" rx="10" fill="#266960"/>
      <path stroke="#78aa90" strokeWidth="17" strokeDasharray="3 4" d="M30 95h102"/>
      <g className="pom"><circle cx="80" cy="22" r="17" stroke="#efb05d" strokeWidth="6" strokeDasharray="4 2" fill="#ffcc70"/>
      <path stroke="#fff0b8" strokeWidth="3" d="M67 22l6-9m0 13 8-13m1 12 5-9"/></g>
    </g>;
  }
}

export function CategoryIllustration({category,className='w-11 h-11'}:IllustrationProps & {category:Category}){
  return <svg viewBox="0 0 160 124" aria-hidden="true" className={'goods '+className}>
    <ellipse cx="80" cy="110" rx="58" ry="6" fill="#543449" opacity=".13"/>
    <Goods category={category}/>
  </svg>;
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
