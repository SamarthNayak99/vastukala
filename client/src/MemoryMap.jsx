import React,{useEffect} from 'react';
import {MapContainer,CircleMarker,Tooltip,useMap} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import HeritageBasemap from './HeritageBasemap';
import {interviews} from './memory-sources.mjs';

function Focus({place}){
 const map=useMap();
 useEffect(()=>{
  if(place?.map_latitude!=null && place?.map_longitude!=null){
   map.setView([+place.map_latitude,+place.map_longitude],7,{animate:false});
  }else map.fitBounds([[7,68],[36,97]],{padding:[14,14],animate:false});
 },[map,place]);
 return null;
}

export default function MemoryMap({places,selected,choose}){
 const dots=places.filter(p=>p.map_latitude!=null && p.map_longitude!=null);
 return <div>
  <MapContainer className="memory-map" center={[22,79]} zoom={4} minZoom={3} maxZoom={8} scrollWheelZoom={false}
   maxBounds={[[0,50],[49,115]]}>
   <HeritageBasemap/>
   <Focus place={selected}/>
   {dots.map(place=>{
    const active=place.slug===selected?.slug;
    const featured=interviews.some(item=>item.site===place.slug);
    const color=active?'#181714':place.count?'#145b45':featured?'#963713':'#7e7464';
    return <CircleMarker key={place.slug} center={[+place.map_latitude,+place.map_longitude]}
     radius={active?11:place.count||featured?8:4} pathOptions={{fillColor:color,fillOpacity:1,color:'#fff8ed',weight:1.4}}
     eventHandlers={{click:()=>choose(place.slug)}}>
     <Tooltip>{place.name} · {place.state}</Tooltip>
    </CircleMarker>;
   })}
  </MapContainer>
  <div className="memory-legend"><span>Archive site</span><span>Linked interview</span><span>Community story</span></div>
 </div>;
}
