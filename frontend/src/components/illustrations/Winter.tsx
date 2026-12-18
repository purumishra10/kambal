import { memo } from 'react';

export const Snowfall = memo(function Snowfall({ count = 52 }: { count?: number }) {
  // Move six layers instead of compositing an animation for every flake.
  return <div className="flurry" aria-hidden="true">
    {[2,3,2,4,5,6].map((size, layer) => (
      <div key={layer} className="snow-layer" style={{
        animationDuration:(17 - size * 1.65 + layer % 3) + 's',
        animationDelay:-(layer * 2.79 + count * .73) + 's',
        opacity:.32 + size * .08,
      }}>
        {[0,1].map(copy=><div key={copy}>
          {Array.from({length:Math.ceil(count / 6)},(_,i)=>
            <i key={i} style={{left:(i*38.197+layer*17.32)%100+'%',
              top:(i*71.981+layer*19.3)%100+'%',width:size,height:size}}/>
          )}
        </div>)}
      </div>
    ))}
  </div>;
});

export function AmbientGlow() {
  return <span className="ambient" aria-hidden="true" />;
}
export function KnittedPattern() {
  return <span className="knitting" aria-hidden="true" />;
}

export function Pine({ x, y, scale = 1, lit = false }: {x:number; y:number; scale?:number; lit?:boolean}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <g className="fir" style={{ animationDelay: -(x % 7) + 's' }}>
      <path stroke="#51374b" strokeWidth="7" d="M0 0v-40"/>
      {[1,.82,.64,.47].map((s,i) => <g key={i} transform={`translate(0 ${-i*23}) scale(${s})`}>
        <path fill="#154259" d="M0-84Q-18-37-44-14Q-36-10-25-14L-30-8Q-13-5 1-11Q19-6 30-9L25-14Q35-10 44-14Q21-32 0-84"/>
        <path fill="#236070" d="M0-82L-3-14L-14-20L-27-15L-24-23L-40-15Z"/>
        <path fill="#aecee0" d="M0-86Q-11-57-42-24Q-30-19-20-26Q-17-15-3-23Q1-16 11-24Q28-18 30-25L42-24Q17-51 0-86"/>
        <path fill="#fff9ef" d="M0-86Q-12-50-41-26Q-32-24-19-32Q-13-26-3-33Q8-24 17-31L37-28Q12-55 0-86"/>
        {lit && <g fill="#ffe795" className="bulb"><circle cx="-20" cy="-16" r="2.6"/><circle cx="3" cy="-16" r="3"/><circle cx="21" cy="-19" r="2.5"/></g>}
      </g>)}
      {lit && <path fill="#ffd470" className="bulb" d="M0-124l3 8 9 1-7 6 2 9-7-5-8 5 3-9-7-6 9-1Z"/>}
    </g>
  </g>;
}

export function Snowbank() {
  return <svg aria-hidden="true" className="bank" viewBox="0 0 1440 90" preserveAspectRatio="none">
    <path fill="#faf8f1" d="M0 19Q130 54 280 44T610 59T980 47T1440 16V90H0Z"/>
  </svg>;
}
export function WinterLandscape() {
  return <svg aria-hidden="true" viewBox="0 0 1440 350" preserveAspectRatio="none" className="landscape">
    <path fill="#cedeeb" d="M0 35Q400 365 900 239T1440 40V350H0Z"/>
    <path fill="#afccd8" d="M0 120Q500 375 960 272T1440 114V350H0Z"/>
    {[0,1].map(side=><g key={side} transform={side?'translate(1440) scale(-1 1)':''}>
      <Pine x={134} y={289} scale={.84}/><Pine x={75} y={281} scale={1.44}/><Pine x={-6} y={305} scale={2.25}/>
    </g>)}
    <path fill="#fffaf2" d="M0 260Q158 300 460 310T1020 319T1440 258V350H0Z"/>
  </svg>;
}
export function FestiveLights() {
  return <div aria-hidden="true" className="lights">
    {Array.from({length:6},(_,i)=><svg key={i} viewBox="0 0 240 41" preserveAspectRatio="none">
      <path d="M0 0Q120 48 240 0" stroke="#182d37" strokeWidth="2" fill="none"/>
      {Array.from({length:8},(_,j)=>{
        const t=(j+.5)/8;
        return <g key={j} transform={`translate(${240*t} ${96*t*(1-t)}) rotate(${22-44*t})`}>
          <path stroke="#193541" strokeWidth="4" d="M0 0v6"/>
          <ellipse cy="9" rx="3.8" ry="5.4" className="bulb" fill="currentColor" style={{
            color:['#ffe388','#ff8676','#ffdf93','#80efd2'][(i+j)%4], animationDelay:-((i*3+j)*1.73%4)+'s'
          }}/>
        </g>;
      })}
    </svg>)}
  </div>;
}
export function WinterBackground() {
  return <div aria-hidden="true" className="winter-world">
    <WinterLandscape/><Snowfall count={100}/>
  </div>;
}
