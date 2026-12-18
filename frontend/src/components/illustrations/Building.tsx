import { Chalet } from './WinterNeighborhoodScene';
import { Pine } from './Winter';

export function Building({ id, urgent=false }: {id:string; urgent?:boolean}) {
  const seed = Array.from(id).reduce((sum,c)=> (sum*31+c.charCodeAt(0))%997,0);
  return <svg aria-hidden="true" className="building" viewBox="0 0 300 219">
    <circle cx="151" cy="115" r="104" fill={urgent?'#ffd2a1':'#bad7e4'}/>
    <path fill="#f0f6ff" d="M5 170Q95 121 292 159Q272 212 120 215Z"/>
    <Pine x={seed%2?72:238} y={178} scale={1.47}/>
    {seed%3!==0 && <Chalet x={seed%2?214:70} y={189} scale={.64} variant={seed+1}/>}
    <Chalet x={153} y={201} variant={seed} scale={seed%3===0?1:.86}/>
    <Pine x={seed%2?249:45} y={213} scale={.83} lit={urgent}/>
    {urgent && <g className="signal">
      <path stroke="#513348" strokeWidth="6" d="M96 207v-68"/>
      <path fill="#ffbe54" stroke="#9f2730" strokeWidth="5" d="M82 146h28l-4 27H86Z"/>
      <path fill="#9f2730" d="M77 146l19-18 19 18Z"/>
    </g>}
  </svg>;
}
