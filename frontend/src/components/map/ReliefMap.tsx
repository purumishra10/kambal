import { useEffect, useMemo, useRef } from 'react';
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { latLngBounds, divIcon, type Marker as LeafletMarker } from 'leaflet';
import { createPortal } from 'react-dom';
import { BlanketVan } from '../illustrations/WinterNeighborhoodScene';
import { CITY_CENTERS, type Location } from '@blanket-run/shared';
import { useCity } from '../../context/CityContext';
import { createCollectionPointIcon, createShelterIcon } from './MapMarkers';

export type Line={from:string;to:string;diverted?:boolean;highlight?:boolean};
const point=(p:Location):[number,number]=>[p.lat,p.lng];
const hub=createCollectionPointIcon(), normal=createShelterIcon({isHighUrgency:false}),
  urgent=createShelterIcon({isHighUrgency:true});

function Frame({places}:{places:Location[]}) {
  const map=useMap();
  useEffect(()=>{
    function fit(){
      map.invalidateSize();
      if(places.length)map.fitBounds(latLngBounds(places.map(point)),{padding:[42,52],maxZoom:13,animate:false});
    }
    fit();
    const observer=new ResizeObserver(fit);
    observer.observe(map.getContainer());
    return ()=>observer.disconnect();
  },[map,places]);
  return null;
}

function ReplayVan({a,b,running,speed}:{a:Location;b:Location;running:boolean;speed:number}) {
  const marker=useRef<LeafletMarker>(null);
  const mount=useMemo(()=>document.createElement('div'),[]);
  const icon=useMemo(()=>divIcon({className:'route-van',iconSize:[50,36],iconAnchor:[25,13],html:mount}),[mount]);
  const progress=useRef(0);
  const start=useMemo(()=>point(a),[a]);
  useEffect(()=>{
    if(!running||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    let time=performance.now(),frame=0;
    function tick(now:number) {
      const t=progress.current=Math.min(1,progress.current+(now-time)*speed/1750);
      marker.current?.setLatLng([a.lat+(b.lat-a.lat)*t,a.lng+(b.lng-a.lng)*t]);
      time=now;
      if(t<1)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[a,b,running,speed]);
  return <>
    {createPortal(<svg width="50" height="36" viewBox="-76 -90 152 106"><g transform={a.lng>b.lng?'scale(-1 1)':undefined}><BlanketVan/></g></svg>,mount)}
    <Marker ref={marker} position={start} icon={icon} zIndexOffset={1000} title="Reconstructed pickup"/>
  </>;
}

export default function ReliefMap({places,lines,risks,lit=new Set(),cold=false,motion,pickup}:{
  motion?:{line:Line;running:boolean;speed:number};pickup?:string;
  places:Location[];lines:Line[];risks?:Map<string,number>;lit?:Set<string>;cold?:boolean;
}) {
  const {city}=useCity();
  const lookup=new Map(places.map(p=>[p.locationId,p]));
  const a=motion&&lookup.get(motion.line.from), b=motion&&lookup.get(motion.line.to);
  return <div className={'relief-map'+(cold?' frigid':'')}>
    <MapContainer center={CITY_CENTERS[city]} zoom={11} scrollWheelZoom={false}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/>
      <Frame places={places}/>
      {lines.map((line,i)=>{
        const a=lookup.get(line.from),b=lookup.get(line.to);
        if(!a||!b)return null;
        const positions=[point(a),point(b)];
        return <Polyline key={i+line.from+line.to} positions={positions}
          pathOptions={{color:line.diverted?'#dc4b59':line.highlight?'#ffc642':'#247e99',weight:line.highlight?6:4,opacity:line.diverted?.55:.95,
            dashArray:line.diverted?'4 9':'12 6',className:line.highlight?'gold-path':''}}>
          <Tooltip>{a.name} → {b.name}</Tooltip>
        </Polyline>;
      })}
      {places.map(p=>{
        const risk=risks?.get(p.locationId)??0;
        const on=lit.has(p.locationId)||pickup===p.locationId;
        return (on||risk>0)&&<CircleMarker center={point(p)} key={p.locationId}
          radius={on?29:Math.min(45,14+Math.sqrt(risk)*4)} interactive={false}
          pathOptions={{color:on?'#ffb71a':'#d5434c',weight:2,fillOpacity:on?.5:.3}}/>;
      })}
      {places.map(p=><Marker key={p.locationId} title={p.name} alt={p.name} position={point(p)}
        icon={p.type==='COLLECTION_POINT'?hub:risks?.has(p.locationId)?urgent:normal}>
        <Tooltip direction="top" offset={[0,-34]}>{p.name}{risks?.has(p.locationId)?' · '+risks.get(p.locationId)+' high-priority items':''}</Tooltip>
      </Marker>)}
      {a&&b&&motion&&<ReplayVan a={a} b={b} speed={motion.speed} running={motion.running}/>}
    </MapContainer>
  </div>;
}
