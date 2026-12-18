import { Pine, Snowbank, Snowfall } from './Winter';

export function Chalet({ x=0, y=0, scale=1, variant=0, sign, smoke=false }: {
  x?:number; y?:number; scale?:number; variant?:number; sign?:string; smoke?:boolean;
}) {
  const [wall, shade, roof] = [
    ['#bd5246','#793945','#653143'],['#398078','#205061','#283f58'],
    ['#e1a05d','#99584c','#844151'],['#8091b8','#545985','#483951']
  ][variant % 4]!;
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <ellipse rx="125" ry="10" fill="#5173a4" opacity=".26"/>
    {smoke && <g transform="translate(50 -169)" fill="#fff">
      {[0,1,2,3].map(i=><circle key={i} className="smoke" style={{animationDelay:-i*1.35+'s'}} r="8"/>)}
    </g>}
    <path fill={shade} d="M-96 0v-93l82-78h38l69 74V0Z"/>
    <path fill={roof} d="M-40-175H35L106-91H36Z"/>
    <path fill="#b9d7f1" d="M-43-181H36Q44-180 49-170L109-96Q113-84 97-88L42-93Z"/>
    <path fill={shade} d="M39-140v-30h22v56Z"/>
    <path stroke="#fff7eb" strokeWidth="8" strokeLinecap="round" d="M36-170h28"/>
    <path fill={wall} d="M-94 0v-110l72-68 76 70V0Z"/>
    {Array.from({length:9},(_,i)=><path key={i} stroke={shade} opacity=".4" strokeWidth="2" d={`M-94 ${-7-11*i}h148`}/>)}
    <path fill="none" stroke={roof} strokeWidth="15" strokeLinejoin="round" d="M-111-94L-21-181 70-94"/>
    <path fill="none" stroke="#e2ecfc" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" d="M-113-104L-22-189 72-104"/>
    <path fill="none" stroke="#fffbf3" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" d="M-114-109L-21-193 72-109M-79-137v10m112-52h-54m70 53v10"/>
    <path stroke="#ffd499" strokeWidth="3" d="M-88-6v-95M48-6v-95M-65-108h88M-21-112v-44"/>
    <circle cx="-21" cy="-133" r="17" fill={roof} stroke="#ffdead" strokeWidth="3"/>
    <circle cx="-21" cy="-133" r="12" fill="#ffd578" className="hearth"/>
    <path stroke={roof} strokeWidth="3" d="M-34-133h26m-13-13v26"/>
    {[-65,24,74].map((v,i)=><g key={v} transform={`translate(${v} -44) scale(${i===2?.75:1} 1)`}>
      <rect x="-17" y="-22" width="34" height="43" rx="4" fill={roof} stroke="#fad69c" strokeWidth="2"/>
      <rect x="-13" y="-18" width="26" height="35" fill="#ffcb6f" className="hearth" style={{animationDelay:-i*.8+'s'}}/>
      <path fill="#fff1ad" d="M-12-16h24v12H-12Z"/>
      <path stroke={roof} strokeWidth="3" d="M0-20v39M-14-3h28"/>
      <path stroke="#fff8e7" strokeLinecap="round" strokeWidth="5" d="M-19 21h38"/>
    </g>)}
    <path stroke="#ffe0ac" strokeWidth="3" fill="#253449" d="M-40 0v-49a19 19 0 0 1 38 0V0"/>
    <path fill="#eba557" d="M-36-48a15 15 0 0 1 30 0v5h-30Z"/>
    <circle cx="-21" cy="-30" r="9" stroke="#419074" strokeWidth="5" fill="none"/>
    <path fill="#ef483b" d="M-31-45l19 8v-8l-19 8Z"/>
    <circle cx="-10" cy="-16" fill="#ffda82" r="2"/>
    {sign && <g>
      <rect x="-95" y="-106" width="150" height="31" rx="4" fill={roof} stroke="#f7cd8b" strokeWidth="2"/>
      <text x="-20" y="-85" fill="#fff1c9" fontFamily="Georgia,serif" fontWeight="bold" letterSpacing=".4" textAnchor="middle" fontSize="12">{sign}</text>
    </g>}
    <path fill="none" stroke="#234447" strokeWidth="4" d="M-93-75q37 15 73 0 33 15 74 0"/>
    {Array.from({length:14},(_,i)=><circle key={i} cx={-92+11*i} cy={-74+7*Math.sin(i%6.5*.48)} r="2.4" fill={i%3?'#ffdf78':'#ff7055'}/>)}
    <path stroke="#fffaf4" strokeLinecap="round" strokeWidth="6" d="M-49 0H6m-62 6H12"/>
  </g>;
}

export function BlanketVan(){
  return <g>
    <ellipse rx="64" ry="6" fill="#42638e" opacity=".35"/>
    <path fill="#a02e41" d="M-60-9v-39q0-7 7-7h70q13 0 25 24l13 5q6 2 6 17Z"/>
    <path fill="#df4c42" d="M-59-19v-30q0-5 8-5h64v35Z"/>
    <path fill="#c1e4ee" d="M20-49h7l12 18H20Z"/>
    <path stroke="#ffe89c" strokeWidth="4" d="M-60-18h120"/>
    <path fill="#fff3cf" d="M-25-24q-22-14-11-20 6-3 11 3 5-6 11-3 11 6-11 20"/>
    <path stroke="#3c3748" strokeWidth="4" d="M-55-56H7"/>
    {['#efac45','#408678','#f3d6a5'].map((c,i)=><rect key={c} x={-50+i*3} y={-63-i*6} rx="3" width={52-i*5} height="6" fill={c}/>)}
    <path stroke="#a23c3c" strokeWidth="4" d="M-37-76v19m23-19v19"/>
    {[-36,35].map(v=><g key={v}><circle cx={v} cy="-10" r="12" fill="#23324c"/><circle cx={v} cy="-10" r="6" fill="#e7d7ba"/></g>)}
    <circle fill="#fff4b8" className="hearth" cx="58" cy="-21" r="5"/>
  </g>;
}

function Lamp({x,y}:{x:number;y:number}){
  return <g transform={`translate(${x} ${y})`}>
    <path stroke="#152f43" strokeWidth="6" d="M0 0v-104m-11 103h22"/>
    <circle cy="-93" r="70" fill="url(#lamplight)" className="lamp-halo"/>
    <path fill="#fff9b0" stroke="#392d40" strokeWidth="4" d="M-9-79l-4-28h26l-4 28Z"/>
    <path fill="#182d43" d="M-19-106L0-124l19 18Z"/>
    <path stroke="white" strokeWidth="4" d="M-16-109l16-15 16 15"/>
    <path fill="#c94540" d="M-14-75l28 11v-11l-28 11Z"/>
  </g>;
}

export function WinterNeighborhoodScene({surgeActive=false}:{surgeActive?:boolean}) {
  return <div aria-hidden="true" className="night">
    <svg className="sky" viewBox="0 0 1440 450" preserveAspectRatio="none">
      <path className="moon" fill="#ffedb4" d="M1160 60a42 42 0 1 0 42 62 38 38 0 0 1-42-62"/>
      {Array.from({length:84},(_,i)=><g key={i} transform={`translate(${i*549%1440} ${40+i*71%296}) scale(${.4+i%5*.24})`}>
        <path className="spark" style={{animationDelay:-i*.61+'s'}} fill="#ffecbc" d="M0-6Q0 0 5 0Q0 0 0 6Q0 0-5 0Q0 0 0-6"/>
      </g>)}
    </svg>
    <Snowfall count={120}/>
    <svg className="village" viewBox="0 0 1440 440" preserveAspectRatio="none">
      <defs><radialGradient id="lamplight"><stop stopColor="#fff6ab"/><stop offset="1" stopColor="#ffad49" stopOpacity="0"/></radialGradient></defs>
      <g className="distant">
        <path fill="#7688ae" d="M-30 112L92 78 240 179 347 145 555 282 842 294 1100 129 1170 165 1350 72 1470 120V440H-30Z"/>
        <path fill="#b9c6e4" d="M-30 112L92 78 240 179 113 123 101 139 78 105ZM997 193l103-64 70 36-67-16-16 17-8-5ZM1207 149l143-77 117 46-113-16-30 25 2-15Z"/>
        <path fill="#426487" d="M-30 204Q213 86 445 242T1050 223T1480 105V440H-30Z"/>
        {Array.from({length:72},(_,i)=><path key={i} fill={i%3?'#254e69':'#35607b'} d={`M${i*21-40} 320l22 -${58+Math.abs(i-36)*3+i*71%49}L${i*21+4} 320Z`}/>)}
        <path fill="#c3d3ed" d="M-30 272Q217 239 508 290T990 273T1480 236V440H-30Z"/>
        {[68,362,498,580,864,945,1080,1387].map((x,i)=><Chalet key={x} x={x} y={306+i%3*7} scale={[.83,.65,.38,.27,.31,.46,.7,.94][i]} variant={i+1}/>)}
      </g>
      <path fill="#edf2ff" d="M0 289Q188 280 438 312T1000 306T1440 279V440H0Z"/>
      <path fill="#aec7e0" d="M0 404C322 294 527 355 781 342S1150 312 1440 398V440H0Z"/>
      <path fill="#d7e5f5" d="M0 403Q349 338 682 357T1440 352V440H0Z"/>
      <Pine x={100} y={308} scale={2.05}/><Pine x={1314} y={326} scale={2.13}/>
      <Chalet x={246} y={333} scale={1.2} sign="Collection Lodge" smoke/>
      <Chalet x={1187} y={333} scale={1.19} variant={1} sign="Community Shelter" smoke/>
      <Pine x={379} y={346} scale={1.29} lit/><Pine x={1032} y={348} scale={1.26} lit/>
      <Lamp x={456} y={359}/><Lamp x={979} y={355}/>
      <g className="van-trip"><BlanketVan/></g>
      <path d="M0 330Q152 321 291 376T850 403T1440 319V440H0Z" fill="#eff5ff"/>
      <Pine x={19} y={376} scale={2.77} lit/><Pine x={110} y={363} scale={1.45}/>
      <Pine x={1424} y={389} scale={2.95}/><Pine x={1337} y={360} scale={1.65} lit/>
      <Lamp x={148} y={394}/><Lamp x={1290} y={388}/>
    </svg>
    <Snowfall count={surgeActive?90:58}/><Snowbank/>
  </div>;
}
